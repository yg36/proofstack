from __future__ import annotations

from app.engine import audit_claim_against_cards, coach, import_logs, job_fit_gap, proof_health
from app.ml_engine import dataset_studio, score_cards, score_text, train_from_labels
from app.schemas import ProofLabel


def test_import_logs_extracts_proof_cards() -> None:
    raw = """
    Date: 10-06-2026
    Implemented a new dashboard flow using React and Tailwind, fixed responsiveness issues, and improved handoff clarity for the team.
    Guided a teammate through a frontend state bug and documented the issue so the same mistake would not repeat.
    """
    cards, themes, notes = import_logs(raw)
    assert cards
    assert themes
    assert notes
    assert cards[0].resume_bullet
    assert cards[0].evidence_questions
    assert cards[0].improvement_actions


def test_claim_audit_uses_cards() -> None:
    raw = "Fixed a filter bug in React, isolated the state issue, and documented the solution for the team."
    cards, _, _ = import_logs(raw)
    audit = audit_claim_against_cards("I am good at problem solving and collaboration.", cards)
    assert audit["verdict"] in {"Supported", "Needs one stronger proof", "Weak", "Unsupported"}
    assert audit["follow_up_questions"]


def test_coach_generates_portfolio_guidance() -> None:
    raw = """
    Built a FastAPI endpoint using Python and SQLite, documented the workflow, and improved handoff clarity for the frontend team.
    Fixed a React state bug across 3 screens, isolated the root cause, and verified the dashboard flow with teammates.
    """
    cards, _, _ = import_logs(raw)
    guidance = coach(cards, "full-stack developer")
    assert proof_health(cards) > 0
    assert guidance["health_score"] > 0
    assert guidance["readiness_level"]
    assert guidance["next_actions"]
    assert guidance["claim_suggestions"]
    assert guidance["role_fit"]


def test_ml_engine_scores_text_and_cards() -> None:
    raw = """
    Built a FastAPI endpoint using Python and SQLite, fixed 3 workflow issues, and documented the handoff for the frontend team.
    """
    cards, _, _ = import_logs(raw)
    text_score = score_text(raw)
    batch_score = score_cards(cards)

    assert text_score.ml_score > 0
    assert text_score.confidence > 0
    assert text_score.training_metrics.test_accuracy >= 70
    assert set(text_score.probabilities) == {"Thin", "Needs detail", "Usable", "Strong"}
    assert batch_score.cards
    assert batch_score.cards[0].strongest_signals


def test_feedback_labels_can_train_model_without_artifact() -> None:
    labels = [
        ProofLabel(raw_text="Built a FastAPI endpoint, fixed 3 bugs, documented handoff, and reduced review time.", label="Strong"),
        ProofLabel(raw_text="Created a React dashboard using charts and verified the workflow with teammates.", label="Usable"),
        ProofLabel(raw_text="Worked on frontend and learned things.", label="Vague"),
        ProofLabel(raw_text="Added Python tests and improved API error handling after reviewing failures.", label="Needs detail"),
    ]

    status = dataset_studio(labels)
    result = train_from_labels(labels, epochs=30, save_artifact=False, activate_model=False)

    assert status.training_ready is True
    assert result.label_count == 4
    assert result.saved_path is None
    assert result.training_metrics.epochs == 30


def test_job_fit_gap_maps_job_description_to_saved_proof() -> None:
    raw = """
    Built a FastAPI endpoint using Python and SQLite, fixed 3 workflow issues, and documented the handoff for the frontend team.
    Created a React dashboard, improved responsiveness across 4 screens, and verified the flow with teammates.
    """
    cards, _, _ = import_logs(raw)
    job_description = """
    Full-stack developer internship. Responsibilities include building React interfaces, Python APIs, SQL-backed workflows,
    debugging production issues, documenting handoffs, and collaborating with teammates.
    """

    result = job_fit_gap(job_description, cards)

    assert result["fit_score"] > 0
    assert result["detected_role"] == "Full-Stack Developer"
    assert "Python" in result["required_tools"]
    assert result["matched_evidence"]
    assert result["tailored_resume_bullets"]
    assert result["seven_day_sprint"]
