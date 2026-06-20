from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
import re
from threading import Lock
from typing import Any

import torch
from torch import nn

from .engine import ACTION_VERBS, clean_text, detect_tools, proof_strength, score_skills
from .schemas import (
    DatasetStudioResponse,
    MLBatchScoreResponse,
    MLCardScore,
    MLFeature,
    MLScoreResponse,
    MLTrainingMetrics,
    ProofCard,
    ProofLabel,
    TrainModelResponse,
)


MODEL_VERSION = "proof-signal-net-v0.2-feedback"
MODEL_DIR = Path(__file__).resolve().parents[1] / "data" / "models"
MODEL_PATH = MODEL_DIR / "proof_signal_net.pt"
CATEGORIES = ("Thin", "Needs detail", "Usable", "Strong")
FEEDBACK_LABELS = ("Strong", "Usable", "Needs detail", "Vague", "Wrong extraction")
LABEL_TO_CATEGORY = {
    "Strong": "Strong",
    "Usable": "Usable",
    "Needs detail": "Needs detail",
    "Vague": "Thin",
    "Wrong extraction": "Thin",
}
CATEGORY_TARGET_SCORE = torch.tensor([0.24, 0.46, 0.68, 0.88], dtype=torch.float32)
FEATURES: tuple[tuple[str, str], ...] = (
    ("detail_depth", "Enough specific words to explain what actually happened."),
    ("skill_coverage", "How many recognizable skill signals appear in the text."),
    ("tool_coverage", "How much concrete tool or stack evidence is present."),
    ("context_signal", "Whether the text explains the situation or constraint."),
    ("impact_signal", "Whether the text describes what changed after the work."),
    ("metric_signal", "Whether the text includes scale, count, frequency, or numbers."),
    ("specificity_signal", "Whether the text avoids being too short or generic."),
    ("action_signal", "How strongly the text uses concrete work verbs."),
    ("collaboration_signal", "Whether the text shows team, handoff, review, or stakeholder work."),
    ("technical_signal", "Whether the text shows technical implementation or learning evidence."),
)


class ProofSignalNet(nn.Module):
    def __init__(self, input_features: int) -> None:
        super().__init__()
        self.trunk = nn.Sequential(
            nn.Linear(input_features, 20),
            nn.ReLU(),
            nn.Linear(20, 14),
            nn.ReLU(),
        )
        self.score_head = nn.Linear(14, 1)
        self.category_head = nn.Linear(14, len(CATEGORIES))

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        hidden = self.trunk(x)
        score = torch.sigmoid(self.score_head(hidden)).squeeze(dim=-1)
        logits = self.category_head(hidden)
        return score, logits


@dataclass(frozen=True)
class ModelBundle:
    model: ProofSignalNet
    metrics: MLTrainingMetrics
    source: str
    trained_at: str | None = None
    sample_count: int = 0


_MODEL_BUNDLE: ModelBundle | None = None
_MODEL_LOCK = Lock()


def _has_any(text: str, words: tuple[str, ...]) -> bool:
    lowered = text.lower()
    return any(word in lowered for word in words)


def _feature_values(text: str) -> tuple[list[float], float, str]:
    cleaned = clean_text(text)
    words = re.findall(r"[a-zA-Z0-9+-]+", cleaned)
    skills = score_skills(cleaned)
    tools = detect_tools(cleaned)
    rule_score, missing, rule_level = proof_strength(cleaned, skills, tools)

    action_hits = sum(1 for verb in ACTION_VERBS if verb in cleaned.lower())
    collaboration_hits = sum(
        1
        for word in ("team", "teammate", "stakeholder", "handoff", "review", "guided", "helped", "documented")
        if word in cleaned.lower()
    )
    technical_hits = sum(
        1
        for word in ("api", "model", "database", "backend", "frontend", "pytorch", "react", "python", "training", "endpoint")
        if word in cleaned.lower()
    )

    values = [
        min(len(words) / 42, 1.0),
        min(len(skills) / 5, 1.0),
        min(len(tools) / 5, 1.0),
        0.0 if "context" in missing else 1.0,
        0.0 if "result or impact" in missing else 1.0,
        0.0 if "metric or scale" in missing else 1.0,
        0.0 if "specific detail" in missing else 1.0,
        min(action_hits / 4, 1.0),
        min(collaboration_hits / 3, 1.0),
        min((technical_hits + len(tools)) / 5, 1.0),
    ]
    return values, rule_score, rule_level


def describe_features(text: str) -> tuple[list[MLFeature], float, str]:
    values, rule_score, rule_level = _feature_values(text)
    return (
        [
            MLFeature(name=name, value=round(float(value), 3), description=description)
            for (name, description), value in zip(FEATURES, values, strict=True)
        ],
        rule_score,
        rule_level,
    )


def _synthetic_training_data() -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    torch.manual_seed(42)
    rows = 768
    features = torch.rand(rows, len(FEATURES))
    weights = torch.tensor([0.10, 0.11, 0.09, 0.13, 0.18, 0.16, 0.10, 0.08, 0.06, 0.09])
    scores = torch.clamp((features * weights).sum(dim=1) + 0.025 * torch.randn(rows), 0, 1)
    categories = torch.bucketize(scores, torch.tensor([0.36, 0.56, 0.78]))
    return features, scores, categories


def normalize_feedback_label(label: str) -> str | None:
    normalized = label.strip().replace("_", " ").lower()
    for option in FEEDBACK_LABELS:
        if normalized == option.lower():
            return option
    if normalized == "thin":
        return "Vague"
    return None


def _valid_feedback_labels(labels: list[ProofLabel]) -> list[ProofLabel]:
    valid: list[ProofLabel] = []
    for label in labels:
        normalized = normalize_feedback_label(label.label)
        if normalized and label.raw_text.strip():
            valid.append(label.model_copy(update={"label": normalized}))
    return valid


def _label_distribution(labels: list[ProofLabel]) -> list[dict[str, str | int | float]]:
    counts = Counter(label.label for label in _valid_feedback_labels(labels))
    total = max(sum(counts.values()), 1)
    return [
        {
            "label": label,
            "count": int(counts.get(label, 0)),
            "share": round(counts.get(label, 0) / total * 100, 1),
        }
        for label in FEEDBACK_LABELS
    ]


def _feedback_training_data(labels: list[ProofLabel]) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    feature_rows: list[list[float]] = []
    score_rows: list[float] = []
    category_rows: list[int] = []

    for label in _valid_feedback_labels(labels):
        category = LABEL_TO_CATEGORY[label.label]
        category_index = CATEGORIES.index(category)
        values, rule_score, _ = _feature_values(label.raw_text)
        category_center = float(CATEGORY_TARGET_SCORE[category_index].item())
        target_score = category_center * 0.78 + (rule_score / 100) * 0.22
        feature_rows.append(values)
        score_rows.append(target_score)
        category_rows.append(category_index)

    if not feature_rows:
        return (
            torch.empty((0, len(FEATURES)), dtype=torch.float32),
            torch.empty((0,), dtype=torch.float32),
            torch.empty((0,), dtype=torch.long),
        )

    return (
        torch.tensor(feature_rows, dtype=torch.float32),
        torch.tensor(score_rows, dtype=torch.float32),
        torch.tensor(category_rows, dtype=torch.long),
    )


def _train_model_from_tensors(
    x: torch.Tensor,
    score_target: torch.Tensor,
    category_target: torch.Tensor,
    *,
    epochs: int,
    source: str,
) -> ModelBundle:
    if len(x) == 0:
        raise ValueError("No training rows available.")

    torch.manual_seed(42)
    torch.set_num_threads(1)
    indices = torch.randperm(len(x))
    x = x[indices]
    score_target = score_target[indices]
    category_target = category_target[indices]

    if len(x) == 1:
        x_train = x_test = x
        score_train = score_test = score_target
        category_train = category_test = category_target
    else:
        train_size = max(1, min(len(x) - 1, int(0.82 * len(x))))
        x_train, x_test = x[:train_size], x[train_size:]
        score_train, score_test = score_target[:train_size], score_target[train_size:]
        category_train, category_test = category_target[:train_size], category_target[train_size:]

    model = ProofSignalNet(input_features=len(FEATURES))
    optimizer = torch.optim.Adam(model.parameters(), lr=0.025)
    score_loss_fn = nn.MSELoss()
    category_loss_fn = nn.CrossEntropyLoss()

    for _ in range(epochs):
        model.train()
        pred_score, pred_logits = model(x_train)
        score_loss = score_loss_fn(pred_score, score_train)
        category_loss = category_loss_fn(pred_logits, category_train)
        loss = score_loss + category_loss * 0.65
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

    model.eval()
    with torch.inference_mode():
        train_score, train_logits = model(x_train)
        test_score, test_logits = model(x_test)
        train_loss = score_loss_fn(train_score, score_train) + category_loss_fn(train_logits, category_train) * 0.65
        test_loss = score_loss_fn(test_score, score_test) + category_loss_fn(test_logits, category_test) * 0.65
        test_pred = test_logits.argmax(dim=1)
        test_accuracy = (test_pred == category_test).float().mean().item() * 100

    return ModelBundle(
        model=model,
        metrics=MLTrainingMetrics(
            epochs=epochs,
            train_loss=round(float(train_loss.item()), 4),
            test_loss=round(float(test_loss.item()), 4),
            test_accuracy=round(float(test_accuracy), 2),
        ),
        source=source,
        trained_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        sample_count=int(len(x)),
    )


def _train_model_bundle() -> ModelBundle:
    x, score_target, category_target = _synthetic_training_data()
    return _train_model_from_tensors(x, score_target, category_target, epochs=220, source="synthetic")


def _load_checkpoint() -> dict[str, Any] | None:
    if not MODEL_PATH.exists():
        return None
    try:
        try:
            checkpoint = torch.load(MODEL_PATH, map_location="cpu", weights_only=True)
        except TypeError:
            checkpoint = torch.load(MODEL_PATH, map_location="cpu")
    except Exception:
        return None
    return checkpoint if isinstance(checkpoint, dict) else None


def _load_model_bundle() -> ModelBundle | None:
    checkpoint = _load_checkpoint()
    if not checkpoint:
        return None
    if checkpoint.get("model_version") != MODEL_VERSION:
        return None
    if checkpoint.get("features") != [name for name, _ in FEATURES]:
        return None
    if checkpoint.get("categories") != list(CATEGORIES):
        return None
    state_dict = checkpoint.get("state_dict")
    metrics = checkpoint.get("metrics")
    if not isinstance(state_dict, dict) or not isinstance(metrics, dict):
        return None

    model = ProofSignalNet(input_features=len(FEATURES))
    try:
        model.load_state_dict(state_dict)
    except RuntimeError:
        return None
    return ModelBundle(
        model=model,
        metrics=MLTrainingMetrics.model_validate(metrics),
        source=str(checkpoint.get("source", "feedback")),
        trained_at=str(checkpoint.get("trained_at")) if checkpoint.get("trained_at") else None,
        sample_count=int(checkpoint.get("sample_count", 0)),
    )


def _save_model_bundle(
    bundle: ModelBundle,
    *,
    label_count: int,
    class_distribution: list[dict[str, str | int | float]],
) -> None:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "model_version": MODEL_VERSION,
            "features": [name for name, _ in FEATURES],
            "categories": list(CATEGORIES),
            "state_dict": bundle.model.state_dict(),
            "metrics": bundle.metrics.model_dump(mode="json"),
            "source": bundle.source,
            "trained_at": bundle.trained_at,
            "sample_count": bundle.sample_count,
            "label_count": label_count,
            "class_distribution": class_distribution,
        },
        MODEL_PATH,
    )


def get_model_bundle() -> ModelBundle:
    global _MODEL_BUNDLE
    if _MODEL_BUNDLE is not None:
        return _MODEL_BUNDLE
    with _MODEL_LOCK:
        if _MODEL_BUNDLE is None:
            _MODEL_BUNDLE = _load_model_bundle() or _train_model_bundle()
    return _MODEL_BUNDLE


def dataset_studio(labels: list[ProofLabel]) -> DatasetStudioResponse:
    valid_labels = _valid_feedback_labels(labels)
    category_count = len({LABEL_TO_CATEGORY[label.label] for label in valid_labels})
    training_ready = len(valid_labels) >= 4 and category_count >= 2
    checkpoint = _load_checkpoint()
    artifact_exists = checkpoint is not None and checkpoint.get("model_version") == MODEL_VERSION
    metrics = MLTrainingMetrics.model_validate(checkpoint["metrics"]) if artifact_exists and isinstance(checkpoint.get("metrics"), dict) else None
    trained_label_count = int(checkpoint.get("label_count", 0)) if artifact_exists else 0

    recommendations: list[str] = []
    if len(valid_labels) < 4:
        recommendations.append("Label at least four cards before retraining so feedback can beat noise.")
    if category_count < 2:
        recommendations.append("Add labels across at least two quality levels, for example Strong and Needs detail.")
    if training_ready and not artifact_exists:
        recommendations.append("Train the feedback model to replace the synthetic baseline with your proof judgment.")
    if artifact_exists and len(valid_labels) > trained_label_count:
        recommendations.append("New labels exist after the last training run. Retrain to include them.")
    if not recommendations:
        recommendations.append("Dataset is healthy. Keep labeling edge cases where rule score and ML score disagree.")

    return DatasetStudioResponse(
        total_labels=len(valid_labels),
        class_distribution=_label_distribution(valid_labels),
        training_ready=training_ready,
        labels=valid_labels[:40],
        model_artifact_exists=artifact_exists,
        model_artifact_path=str(MODEL_PATH) if artifact_exists else None,
        last_trained_at=str(checkpoint.get("trained_at")) if artifact_exists and checkpoint.get("trained_at") else None,
        training_metrics=metrics,
        recommendations=recommendations,
    )


def train_from_labels(
    labels: list[ProofLabel],
    *,
    epochs: int = 160,
    include_synthetic: bool = True,
    save_artifact: bool = True,
    activate_model: bool = True,
) -> TrainModelResponse:
    global _MODEL_BUNDLE
    valid_labels = _valid_feedback_labels(labels)
    category_count = len({LABEL_TO_CATEGORY[label.label] for label in valid_labels})
    if len(valid_labels) < 4 or category_count < 2:
        raise ValueError("Need at least four labels across two quality levels before training.")

    parts_x: list[torch.Tensor] = []
    parts_score: list[torch.Tensor] = []
    parts_category: list[torch.Tensor] = []
    if include_synthetic:
        synthetic_x, synthetic_score, synthetic_category = _synthetic_training_data()
        parts_x.append(synthetic_x)
        parts_score.append(synthetic_score)
        parts_category.append(synthetic_category)

    feedback_x, feedback_score, feedback_category = _feedback_training_data(valid_labels)
    repeat_factor = 18 if include_synthetic else 1
    parts_x.append(feedback_x.repeat((repeat_factor, 1)))
    parts_score.append(feedback_score.repeat(repeat_factor))
    parts_category.append(feedback_category.repeat(repeat_factor))

    x = torch.cat(parts_x)
    score_target = torch.cat(parts_score)
    category_target = torch.cat(parts_category)
    bundle = _train_model_from_tensors(x, score_target, category_target, epochs=epochs, source="feedback")
    class_distribution = _label_distribution(valid_labels)

    if save_artifact:
        _save_model_bundle(bundle, label_count=len(valid_labels), class_distribution=class_distribution)

    if activate_model:
        with _MODEL_LOCK:
            _MODEL_BUNDLE = bundle

    return TrainModelResponse(
        model_version=MODEL_VERSION,
        saved_path=str(MODEL_PATH) if save_artifact else None,
        sample_count=bundle.sample_count,
        label_count=len(valid_labels),
        class_distribution=class_distribution,
        training_metrics=bundle.metrics,
    )


def _suggestions(features: list[MLFeature]) -> list[str]:
    by_name = {feature.name: feature.value for feature in features}
    suggestions: list[str] = []
    if by_name["metric_signal"] < 0.5:
        suggestions.append("Add a measurable signal: count, percentage, users helped, screens shipped, time saved, or repetitions.")
    if by_name["impact_signal"] < 0.5:
        suggestions.append("Add a result sentence explaining what changed after your work.")
    if by_name["context_signal"] < 0.5:
        suggestions.append("Add context: what problem, user need, project goal, or constraint created this work?")
    if by_name["tool_coverage"] < 0.35:
        suggestions.append("Name the concrete tools, libraries, model, endpoint, dataset, or workflow used.")
    if by_name["detail_depth"] < 0.45:
        suggestions.append("Expand the proof with the exact action, decision, and handoff instead of a short generic claim.")
    return suggestions[:4]


def score_text(text: str) -> MLScoreResponse:
    features, rule_score, rule_level = describe_features(text)
    feature_tensor = torch.tensor([[feature.value for feature in features]], dtype=torch.float32)
    bundle = get_model_bundle()

    bundle.model.eval()
    with torch.inference_mode():
        ml_score_tensor, logits = bundle.model(feature_tensor)
        probabilities_tensor = torch.softmax(logits, dim=1).squeeze()
        category_index = int(probabilities_tensor.argmax().item())
        confidence = float(probabilities_tensor[category_index].item())
        ml_score = float(ml_score_tensor.item() * 100)

    return MLScoreResponse(
        model_version=MODEL_VERSION,
        text=text,
        rule_score=round(float(rule_score), 1),
        rule_level=rule_level,
        ml_score=round(ml_score, 1),
        ml_category=CATEGORIES[category_index],
        confidence=round(confidence, 3),
        probabilities={category: round(float(probabilities_tensor[index].item()), 3) for index, category in enumerate(CATEGORIES)},
        features=features,
        suggestions=_suggestions(features),
        training_metrics=bundle.metrics,
    )


def score_cards(cards: list[ProofCard]) -> MLBatchScoreResponse:
    bundle = get_model_bundle()
    scored_cards: list[MLCardScore] = []
    for card in cards:
        result = score_text(card.raw_text)
        ordered = sorted(result.features, key=lambda feature: feature.value, reverse=True)
        scored_cards.append(
            MLCardScore(
                card_id=card.id,
                title=card.title,
                rule_score=round(card.proof_strength, 1),
                ml_score=result.ml_score,
                ml_category=result.ml_category,
                confidence=result.confidence,
                strongest_signals=[feature.name for feature in ordered[:3]],
                weakest_signals=[feature.name for feature in ordered[-3:]],
            )
        )
    return MLBatchScoreResponse(model_version=MODEL_VERSION, cards=scored_cards, training_metrics=bundle.metrics)
