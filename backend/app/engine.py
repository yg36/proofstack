from __future__ import annotations

from collections import Counter
from datetime import datetime
import re

from .schemas import JobFitEvidence, JobFitGap, ProofCard, SkillScore, StarStory


SKILLS: dict[str, dict[str, object]] = {
    "problem_solving": {
        "label": "Problem Solving",
        "keywords": ("fixed", "resolved", "debugged", "solved", "issue", "bug", "root cause", "unblocked", "error"),
    },
    "technical_learning": {
        "label": "Technical Learning",
        "keywords": ("learned", "studied", "explored", "implemented", "python", "react", "api", "pytorch", "model", "database", "frontend", "backend"),
    },
    "ownership": {
        "label": "Ownership",
        "keywords": ("owned", "handled", "managed", "completed", "delivered", "responsible", "end-to-end", "took"),
    },
    "collaboration": {
        "label": "Collaboration",
        "keywords": ("team", "teammate", "guided", "helped", "discussed", "collaborated", "reviewed", "handoff", "stakeholder"),
    },
    "communication": {
        "label": "Communication",
        "keywords": ("presented", "documented", "explained", "shared", "meeting", "discussion", "feedback", "communicated"),
    },
    "leadership": {
        "label": "Leadership",
        "keywords": ("led", "guided", "coordinated", "mentored", "planned", "organized", "owned", "initiated"),
    },
    "execution": {
        "label": "Execution",
        "keywords": ("built", "developed", "created", "added", "integrated", "launched", "shipped", "implemented"),
    },
    "creativity": {
        "label": "Creativity",
        "keywords": ("designed", "redesigned", "creative", "content", "ui", "experience", "prototype", "concept"),
    },
    "analytical_thinking": {
        "label": "Analytical Thinking",
        "keywords": ("analyzed", "metrics", "eda", "dataset", "ranking", "evaluation", "insights", "comparison", "scoring"),
    },
    "consistency": {
        "label": "Consistency",
        "keywords": ("continued", "daily", "routine", "revisited", "refined", "iterated", "tested", "validated"),
    },
}

ACTION_VERBS = (
    "built",
    "developed",
    "implemented",
    "created",
    "designed",
    "improved",
    "fixed",
    "resolved",
    "integrated",
    "analyzed",
    "trained",
    "guided",
    "documented",
    "tested",
    "refined",
    "optimized",
    "planned",
    "coordinated",
)

TOOLS = (
    "React",
    "Next.js",
    "TypeScript",
    "JavaScript",
    "Tailwind",
    "Python",
    "PyTorch",
    "TensorFlow",
    "FastAPI",
    "Django",
    "Firebase",
    "PostgreSQL",
    "SQLite",
    "FAISS",
    "Sentence Transformers",
    "spaCy",
    "Playwright",
    "OpenAI API",
    "Gemini API",
    "REST API",
    "Pandas",
    "NumPy",
)

CORE_SKILLS = (
    "Problem Solving",
    "Ownership",
    "Collaboration",
    "Communication",
    "Technical Learning",
    "Execution",
)

ROLE_PROFILES: dict[str, dict[str, tuple[str, ...]]] = {
    "frontend product builder": {
        "skills": ("Execution", "Creativity", "Problem Solving", "Communication", "Technical Learning"),
        "tools": ("React", "TypeScript", "Tailwind", "JavaScript", "Playwright"),
    },
    "python ai/ml builder": {
        "skills": ("Technical Learning", "Analytical Thinking", "Problem Solving", "Execution", "Consistency"),
        "tools": ("Python", "PyTorch", "Pandas", "NumPy", "FastAPI"),
    },
    "full-stack developer": {
        "skills": ("Execution", "Problem Solving", "Ownership", "Communication", "Technical Learning"),
        "tools": ("React", "TypeScript", "Python", "FastAPI", "SQLite", "PostgreSQL"),
    },
    "early-career product builder": {
        "skills": ("Problem Solving", "Ownership", "Collaboration", "Communication", "Execution", "Technical Learning"),
        "tools": ("React", "Python", "FastAPI", "SQLite", "TypeScript"),
    },
}

EXTRA_JOB_TOOLS: dict[str, tuple[str, ...]] = {
    "SQL": ("sql", "mysql", "postgres", "postgresql", "database query"),
    "Git": ("git", "github", "version control", "pull request", "merge request"),
    "Docker": ("docker", "container", "containerized"),
    "AWS": ("aws", "s3", "lambda", "ec2", "cloudwatch"),
    "Node.js": ("node", "node.js", "express"),
    "LLM": ("llm", "large language model", "chatgpt", "openai", "gemini"),
    "RAG": ("rag", "retrieval augmented", "retrieval-augmented", "vector database"),
    "scikit-learn": ("scikit", "sklearn", "scikit-learn"),
}

JOB_STOPWORDS = {
    "about",
    "above",
    "across",
    "after",
    "also",
    "and",
    "are",
    "based",
    "but",
    "can",
    "candidate",
    "company",
    "day",
    "description",
    "experience",
    "for",
    "from",
    "have",
    "including",
    "into",
    "job",
    "looking",
    "must",
    "our",
    "requirements",
    "responsibilities",
    "role",
    "should",
    "skill",
    "skills",
    "team",
    "that",
    "the",
    "their",
    "this",
    "with",
    "work",
    "working",
    "will",
    "you",
    "your",
}

NOISE_PREFIXES = (
    "date:",
    "name:",
    "team:",
    "department:",
    "department/team:",
    "tasks completed:",
    "work updates:",
    "pending actions:",
    "plan for tomorrow:",
    "eod",
    "end of day",
    "end of the day",
)


def clean_text(raw_text: str) -> str:
    text = raw_text.replace("\ufeff", "")
    text = text.replace("â€“", "-").replace("â€™", "'").replace("â€œ", '"').replace("â€", '"')
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _is_noise(line: str) -> bool:
    normalized = line.strip().lower().strip(" :-")
    if not normalized:
        return True
    if normalized.startswith(NOISE_PREFIXES):
        return True
    if re.fullmatch(r"(day\s*)?\d{1,2}[-/:]\d{1,2}[-/:]\d{2,4}", normalized):
        return True
    return False


def _has_work_signal(text: str) -> bool:
    lowered = text.lower()
    return any(verb in lowered for verb in ACTION_VERBS) or any(
        keyword in lowered for skill in SKILLS.values() for keyword in skill["keywords"]  # type: ignore[index]
    )


def extract_moments(raw_text: str) -> list[str]:
    text = clean_text(raw_text)
    lines = [line.strip(" -•\t") for line in text.splitlines()]
    candidates: list[str] = []
    buffer: list[str] = []

    def flush() -> None:
        nonlocal buffer
        if not buffer:
            return
        joined = " ".join(buffer).strip()
        if len(joined.split()) >= 7 and _has_work_signal(joined):
            candidates.append(joined)
        buffer = []

    for line in lines:
        if _is_noise(line):
            flush()
            continue
        if len(line.split()) < 4:
            flush()
            continue
        if _has_work_signal(line):
            flush()
            candidates.append(line)
        else:
            buffer.append(line)
            if len(" ".join(buffer).split()) >= 42:
                flush()
    flush()

    paragraphs = [
        paragraph.strip()
        for paragraph in re.split(r"\n\s*\n", text)
        if len(paragraph.split()) >= 18 and _has_work_signal(paragraph)
    ]
    candidates.extend(paragraphs)

    deduped: list[str] = []
    seen: set[str] = set()
    for candidate in candidates:
        key = re.sub(r"\W+", "", candidate.lower())[:180]
        if key and key not in seen:
            seen.add(key)
            deduped.append(candidate)
    return deduped


def detect_tools(text: str) -> list[str]:
    found: list[str] = []
    lowered = text.lower()
    for tool in TOOLS:
        if tool.lower() in lowered:
            found.append(tool)
    return found[:6]


def score_skills(text: str) -> list[SkillScore]:
    lowered = text.lower()
    scores: list[SkillScore] = []
    for key, meta in SKILLS.items():
        keywords = meta["keywords"]  # type: ignore[index]
        hits = sum(1 for keyword in keywords if str(keyword).lower() in lowered)
        if hits:
            scores.append(
                SkillScore(
                    key=key,
                    label=str(meta["label"]),
                    score=min(1.0, 0.34 + hits * 0.18),
                )
            )
    if not scores:
        scores.append(SkillScore(key="execution", label="Execution", score=0.26))
    return sorted(scores, key=lambda item: item.score, reverse=True)[:5]


def _has_metric(text: str) -> bool:
    return bool(re.search(r"\b\d+[%x]?\b|\b(first|second|third|multiple|several|daily|weekly)\b", text.lower()))


def _has_result(text: str) -> bool:
    lowered = text.lower()
    result_words = ("improved", "reduced", "increased", "completed", "delivered", "fixed", "resolved", "enabled", "stabilized", "verified", "launched", "saved")
    return any(word in lowered for word in result_words)


def _has_context(text: str) -> bool:
    lowered = text.lower()
    return any(word in lowered for word in ("during", "while", "for", "on", "in", "within", "across"))


def proof_strength(text: str, skills: list[SkillScore], tools: list[str]) -> tuple[float, list[str], str]:
    score = 18.0
    missing: list[str] = []
    score += min(len(skills) * 8.0, 28.0)
    score += min(len(tools) * 4.0, 16.0)
    if _has_context(text):
        score += 10
    else:
        missing.append("context")
    if _has_result(text):
        score += 16
    else:
        missing.append("result or impact")
    if _has_metric(text):
        score += 12
    else:
        missing.append("metric or scale")
    if len(text.split()) >= 18:
        score += 8
    else:
        missing.append("specific detail")
    score = max(0.0, min(100.0, round(score, 1)))
    if score >= 78:
        level = "Strong proof"
    elif score >= 56:
        level = "Usable proof"
    elif score >= 36:
        level = "Needs detail"
    else:
        level = "Too vague"
    return score, missing, level


def evidence_questions(missing: list[str], skills: list[SkillScore]) -> list[str]:
    questions: list[str] = []
    if "context" in missing:
        questions.append("What was the situation, user need, bug, project goal, or constraint behind this work?")
    if "result or impact" in missing:
        questions.append("What changed after this work was done?")
    if "metric or scale" in missing:
        questions.append("Can you add a number, frequency, user count, time saved, error reduction, or before-after comparison?")
    if "specific detail" in missing:
        questions.append("Which exact decision, implementation detail, or tradeoff proves your role?")

    skill_labels = {skill.label for skill in skills}
    if "Problem Solving" in skill_labels:
        questions.append("What was the root cause and how did you isolate it?")
    if "Collaboration" in skill_labels:
        questions.append("Who depended on this work and how did you coordinate with them?")
    if "Technical Learning" in skill_labels:
        questions.append("How did you apply the learning in a real output?")
    return questions[:5]


def improvement_actions(missing: list[str], skills: list[SkillScore]) -> list[str]:
    actions: list[str] = []
    if "context" in missing:
        actions.append("Add one sentence explaining the problem, audience, or constraint.")
    if "result or impact" in missing:
        actions.append("Add the outcome: what became faster, clearer, safer, shipped, fixed, or easier.")
    if "metric or scale" in missing:
        actions.append("Attach a measurable signal: count, percentage, time, users, attempts, screens, files, or examples.")
    if "specific detail" in missing:
        actions.append("Name the exact tool, method, decision, bug, model, endpoint, component, or workflow.")
    if any(skill.label == "Communication" for skill in skills):
        actions.append("Preserve the handoff: note who consumed the explanation or documentation.")
    return actions[:4]


def proof_tags(text: str, skills: list[SkillScore], tools: list[str], role: str) -> list[str]:
    tags = [role.replace("-", " ")]
    tags.extend(skill.label for skill in skills[:2])
    tags.extend(tools[:2])
    if _has_metric(text):
        tags.append("metric-backed")
    if _has_result(text):
        tags.append("impact-backed")
    return list(dict.fromkeys(tags))[:7]


def _title_from_text(text: str) -> str:
    words = re.sub(r"[^a-zA-Z0-9 .+-]", "", text).split()
    title = " ".join(words[:9]).strip()
    return title[:72] or "Work proof"


def _role_from_text(text: str) -> str:
    lowered = text.lower()
    if any(word in lowered for word in ("guided", "coordinated", "led", "planned")):
        return "driver"
    if any(word in lowered for word in ("helped", "collaborated", "discussed", "reviewed")):
        return "collaborator"
    if any(word in lowered for word in ("learned", "studied", "explored")):
        return "learner-builder"
    return "builder"


def generate_resume_bullet(text: str, skills: list[SkillScore], tools: list[str], missing: list[str]) -> str:
    action = next((verb.capitalize() for verb in ACTION_VERBS if verb in text.lower()), "Delivered")
    skill_phrase = ", ".join(skill.label.lower() for skill in skills[:2])
    tool_phrase = f" using {', '.join(tools[:3])}" if tools else ""
    if "result or impact" in missing:
        impact = "with clearer execution, documentation, and handoff for future reuse"
    else:
        impact = "improving reliability, usability, or team execution"
    return f"{action} {skill_phrase} work{tool_phrase}, {impact}."


def generate_star_story(text: str) -> StarStory:
    return StarStory(
        situation=f"Situation: {text}",
        task="Task: Clarify the problem, own the useful part of the work, and produce a concrete outcome.",
        action="Action: Break the work into practical steps, use the relevant tools, collaborate where needed, and document the decision path.",
        result="Result: Convert the work into a reusable proof point. Add metrics or before/after evidence if available.",
        learning="Learning: Note what became easier, what changed in the workflow, and what you would improve next time.",
    )


def generate_portfolio_angle(text: str, tools: list[str], skills: list[SkillScore]) -> str:
    stack = ", ".join(tools[:4]) if tools else "the selected tools"
    focus = ", ".join(skill.label for skill in skills[:3])
    return f"Case study angle: show the problem, your role, the workflow, the solution built with {stack}, and how it demonstrates {focus}."


def generate_linkedin_hook(text: str, skills: list[SkillScore]) -> str:
    top_skill = skills[0].label if skills else "execution"
    return f"Today I turned a regular work update into proof of {top_skill.lower()}: {text[:150].rstrip()}..."


def analyze_moment(text: str, card_id: int | None = None) -> ProofCard:
    skills = score_skills(text)
    tools = detect_tools(text)
    strength, missing, level = proof_strength(text, skills, tools)
    title = _title_from_text(text)
    summary = text if len(text) <= 220 else text[:217].rstrip() + "..."
    role = _role_from_text(text)
    return ProofCard(
        id=card_id,
        title=title,
        raw_text=text,
        summary=summary,
        role=role,
        tools=tools,
        skills=skills,
        proof_strength=strength,
        proof_level=level,
        missing_evidence=missing,
        evidence_questions=evidence_questions(missing, skills),
        improvement_actions=improvement_actions(missing, skills),
        proof_tags=proof_tags(text, skills, tools, role),
        resume_bullet=generate_resume_bullet(text, skills, tools, missing),
        star_story=generate_star_story(text),
        portfolio_angle=generate_portfolio_angle(text, tools, skills),
        linkedin_hook=generate_linkedin_hook(text, skills),
        created_at=datetime.now().isoformat(timespec="seconds"),
    )


def import_logs(raw_text: str, max_cards: int = 18) -> tuple[list[ProofCard], list[dict[str, str | int | float]], list[str]]:
    moments = extract_moments(raw_text)
    cards = [analyze_moment(moment) for moment in moments]
    cards.sort(key=lambda card: card.proof_strength, reverse=True)
    selected = cards[:max_cards]
    themes = summarize_themes(selected)
    notes = [
        f"Scanned {len(moments)} candidate moment(s).",
        f"Returned top {len(selected)} proof card(s).",
        "Outputs are grounded in the imported text; missing impact is flagged instead of invented.",
    ]
    return selected, themes, notes


def summarize_themes(cards: list[ProofCard]) -> list[dict[str, str | int | float]]:
    counts: Counter[str] = Counter()
    scores: dict[str, list[float]] = {}
    for card in cards:
        for skill in card.skills:
            counts[skill.label] += 1
            scores.setdefault(skill.label, []).append(card.proof_strength)
    rows = []
    for label, count in counts.most_common():
        values = scores[label]
        rows.append(
            {
                "skill": label,
                "cards": count,
                "average_strength": round(sum(values) / len(values), 1),
            }
        )
    return rows


def skill_map(cards: list[ProofCard]) -> list[dict[str, str | int | float]]:
    rows = summarize_themes(cards)
    for row in rows:
        avg = float(row["average_strength"])
        row["status"] = "Strong" if avg >= 72 else "Developing" if avg >= 50 else "Thin"
    return rows


def top_tools(cards: list[ProofCard]) -> list[dict[str, str | int]]:
    counts: Counter[str] = Counter(tool for card in cards for tool in card.tools)
    return [{"tool": tool, "cards": count} for tool, count in counts.most_common(8)]


def role_mix(cards: list[ProofCard]) -> list[dict[str, str | int]]:
    counts: Counter[str] = Counter(card.role for card in cards)
    return [{"role": role, "cards": count} for role, count in counts.most_common()]


def proof_health(cards: list[ProofCard]) -> float:
    if not cards:
        return 0.0
    average_strength = sum(card.proof_strength for card in cards) / len(cards)
    strong_ratio = sum(1 for card in cards if card.proof_strength >= 72) / len(cards)
    skill_labels = {skill.label for card in cards for skill in card.skills}
    tool_count = len({tool for card in cards for tool in card.tools})
    coverage = len(skill_labels.intersection(CORE_SKILLS)) / len(CORE_SKILLS)
    role_variety = min(len({card.role for card in cards}) / 3, 1.0)
    score = average_strength * 0.45 + strong_ratio * 20 + coverage * 22 + min(tool_count / 6, 1.0) * 8 + role_variety * 5
    return round(min(score, 100), 1)


def readiness_level(score: float) -> str:
    if score >= 82:
        return "Interview-ready"
    if score >= 66:
        return "Strong, needs sharpening"
    if score >= 42:
        return "Developing proof base"
    if score > 0:
        return "Thin evidence"
    return "No evidence yet"


def portfolio_gaps(cards: list[ProofCard]) -> list[str]:
    rows = skill_map(cards)
    present = {str(row["skill"]) for row in rows}
    gaps = [label for label in CORE_SKILLS if label not in present]
    thin = [str(row["skill"]) for row in rows if float(row["average_strength"]) < 56]
    missing_impact = sum(1 for card in cards if "result or impact" in card.missing_evidence)
    missing_metrics = sum(1 for card in cards if "metric or scale" in card.missing_evidence)
    if missing_impact >= 2:
        gaps.append("Impact clarity")
    if missing_metrics >= 2:
        gaps.append("Metric-backed proof")
    gaps.extend(f"{skill} depth" for skill in thin[:3])
    return list(dict.fromkeys(gaps))[:7]


def next_actions(cards: list[ProofCard]) -> list[str]:
    if not cards:
        return [
            "Import 5-10 real EODs or project notes before writing resume claims.",
            "Capture one example each for problem solving, collaboration, ownership, and technical learning.",
            "For every log, include context, action, result, and one measurable signal.",
        ]
    gaps = portfolio_gaps(cards)
    actions: list[str] = []
    if "Metric-backed proof" in gaps:
        actions.append("Add numbers to your strongest cards: screens shipped, bugs fixed, users helped, time saved, or iterations completed.")
    if "Impact clarity" in gaps:
        actions.append("Rewrite weak cards with a clear before-after outcome.")
    for gap in gaps:
        if gap in CORE_SKILLS:
            actions.append(f"Capture one fresh work log that demonstrates {gap.lower()} with context, action, and result.")
    if sum(1 for card in cards if card.proof_strength >= 72) < 3:
        actions.append("Upgrade at least three cards above 72 by adding metric, result, and role-specific detail.")
    actions.append("Prepare two interview stories from different contexts so you are not dependent on one example.")
    return list(dict.fromkeys(actions))[:6]


def claim_suggestions(cards: list[ProofCard]) -> list[str]:
    if not cards:
        return [
            "I can learn technical concepts and apply them in practical work.",
            "I can solve problems by breaking them into concrete steps.",
        ]
    labels = Counter(skill.label for card in cards for skill in card.skills)
    suggestions: list[str] = []
    if labels["Problem Solving"]:
        suggestions.append("I can debug practical problems by isolating root causes and shipping fixes.")
    if labels["Technical Learning"]:
        suggestions.append("I learn technical tools by applying them in working prototypes and projects.")
    if labels["Collaboration"]:
        suggestions.append("I can work with teammates by clarifying handoffs and documenting decisions.")
    if labels["Ownership"]:
        suggestions.append("I take ownership by converting ambiguous tasks into concrete deliverables.")
    if labels["Communication"]:
        suggestions.append("I communicate technical work clearly through documentation, reviews, and explanations.")
    if not suggestions:
        suggestions.append("I can convert regular work into concrete execution outcomes.")
    return suggestions[:5]


def practice_questions(cards: list[ProofCard]) -> list[str]:
    questions = [
        "Which card best proves your strongest claim, and what exactly did you do?",
        "Which card has the weakest impact evidence, and how would you strengthen it?",
        "What follow-up question would an interviewer ask if they doubted this proof?",
    ]
    top_labels = [row["skill"] for row in skill_map(cards)[:3]]
    questions.extend(f"Tell me one story that proves {label} without sounding generic." for label in top_labels)
    return questions[:7]


def role_fit(cards: list[ProofCard], target_role: str = "early-career product builder") -> list[dict[str, str | int | float]]:
    normalized_target = target_role.lower().strip()
    profiles = ROLE_PROFILES.copy()
    if normalized_target and normalized_target not in profiles:
        profiles[normalized_target] = ROLE_PROFILES["early-career product builder"]

    card_skills = {skill.label for card in cards for skill in card.skills}
    card_tools = {tool for card in cards for tool in card.tools}
    rows: list[dict[str, str | int | float]] = []
    for role, profile in profiles.items():
        required_skills = set(profile["skills"])
        required_tools = set(profile["tools"])
        skill_match = len(card_skills.intersection(required_skills)) / max(len(required_skills), 1)
        tool_match = len(card_tools.intersection(required_tools)) / max(len(required_tools), 1)
        score = round(skill_match * 68 + tool_match * 32, 1)
        missing_skills = ", ".join(sorted(required_skills - card_skills)[:3])
        missing_tools = ", ".join(sorted(required_tools - card_tools)[:3])
        rows.append(
            {
                "role": role.title(),
                "fit_score": score,
                "matched_skills": len(card_skills.intersection(required_skills)),
                "matched_tools": len(card_tools.intersection(required_tools)),
                "missing": missing_skills or missing_tools or "No major gap",
            }
        )
    return sorted(rows, key=lambda row: float(row["fit_score"]), reverse=True)[:4]


def job_keywords(text: str, limit: int = 12) -> list[str]:
    words = re.findall(r"[a-zA-Z][a-zA-Z+#.-]{2,}", clean_text(text).lower())
    counts = Counter(word for word in words if word not in JOB_STOPWORDS and len(word) >= 3)
    return [word for word, _ in counts.most_common(limit)]


def job_tools(text: str) -> list[str]:
    lowered = clean_text(text).lower()
    tools = detect_tools(text)
    for tool, keywords in EXTRA_JOB_TOOLS.items():
        if tool not in tools and any(keyword in lowered for keyword in keywords):
            tools.append(tool)
    return tools[:10]


def detect_job_role(job_description: str, required_tools: list[str]) -> str:
    lowered = clean_text(job_description).lower()
    tool_set = {tool.lower() for tool in required_tools}
    if {"react", "typescript", "javascript"}.intersection(tool_set) and {"python", "fastapi", "django", "sql"}.intersection(tool_set):
        return "Full-Stack Developer"
    if any(term in lowered for term in ("machine learning", "ml engineer", "pytorch", "model training", "rag", "llm")):
        return "AI/ML Builder"
    if any(term in lowered for term in ("frontend", "front-end", "react", "ui developer", "web developer")):
        return "Frontend Product Builder"
    if any(term in lowered for term in ("data analyst", "analytics", "dashboard", "sql", "pandas")):
        return "Data Product Analyst"
    if any(term in lowered for term in ("backend", "api", "server", "database")):
        return "Backend Developer"
    first_line = next((line.strip(" -:") for line in clean_text(job_description).splitlines() if len(line.split()) >= 2), "")
    return first_line[:48] or "Target Role"


def requirement_action(requirement: str, kind: str) -> str:
    if kind == "skill":
        return f"Capture or build one proof card showing {requirement.lower()} with context, action, result, and a measurable signal."
    if kind == "tool":
        return f"Create one small implementation note using {requirement}, including what you built, one tradeoff, and the result."
    return f"Add one evidence card that uses the role keyword '{requirement}' in a concrete project outcome."


def _card_contains_tool(card: ProofCard, tool: str) -> bool:
    lowered = card.raw_text.lower()
    return tool in card.tools or tool.lower() in lowered


def job_fit_gap(job_description: str, cards: list[ProofCard]) -> dict[str, object]:
    cleaned = clean_text(job_description)
    if not cleaned:
        return {
            "fit_score": 0.0,
            "readiness_level": "Paste a job description",
            "detected_role": "Target Role",
            "required_skills": [],
            "required_tools": [],
            "keyword_signals": [],
            "matched_evidence": [],
            "missing_requirements": [],
            "weak_claims": ["Paste a job description before checking fit."],
            "tailored_resume_bullets": [],
            "interview_focus": [],
            "seven_day_sprint": ["Paste one job description and save at least three proof cards."],
        }

    required_skills = [skill.label for skill in score_skills(cleaned) if skill.score >= 0.34]
    required_tools = job_tools(cleaned)
    keywords = job_keywords(cleaned)
    detected_role = detect_job_role(cleaned, required_tools)
    required_skill_set = set(required_skills)
    required_tool_set = set(required_tools)
    keyword_set = set(keywords)

    matched_evidence: list[JobFitEvidence] = []
    for card in cards:
        card_skill_labels = {skill.label for skill in card.skills}
        card_words = set(job_keywords(card.raw_text, 30))
        skill_hits = sorted(card_skill_labels.intersection(required_skill_set))
        tool_hits = sorted(tool for tool in required_tools if _card_contains_tool(card, tool))
        keyword_hits = sorted(card_words.intersection(keyword_set))[:5]

        skill_score = len(skill_hits) / max(len(required_skill_set), 1)
        tool_score = len(tool_hits) / max(len(required_tool_set), 1)
        keyword_score = len(keyword_hits) / max(min(len(keyword_set), 8), 1)
        quality_score = card.proof_strength / 100
        match_score = round(skill_score * 42 + tool_score * 25 + keyword_score * 21 + quality_score * 12, 1)
        signals = list(dict.fromkeys(skill_hits + tool_hits + keyword_hits))
        if match_score >= 18 or signals:
            matched_evidence.append(
                JobFitEvidence(
                    card_id=card.id,
                    title=card.title,
                    match_score=match_score,
                    proof_strength=card.proof_strength,
                    matched_signals=signals[:8],
                    resume_bullet=card.resume_bullet,
                )
            )

    matched_evidence.sort(key=lambda item: item.match_score, reverse=True)
    strong_matches = [item for item in matched_evidence if item.match_score >= 52 and item.proof_strength >= 56]

    missing_requirements: list[JobFitGap] = []
    for skill in required_skills:
        supporting = [card for card in cards if skill in {item.label for item in card.skills}]
        strong_support = [card for card in supporting if card.proof_strength >= 56]
        if not supporting:
            missing_requirements.append(
                JobFitGap(
                    requirement=skill,
                    kind="skill",
                    severity="High",
                    reason="No saved proof card clearly demonstrates this skill.",
                    proof_action=requirement_action(skill, "skill"),
                )
            )
        elif not strong_support:
            missing_requirements.append(
                JobFitGap(
                    requirement=skill,
                    kind="skill",
                    severity="Medium",
                    reason="The skill appears, but the proof is too thin for a job-specific claim.",
                    proof_action=requirement_action(skill, "skill"),
                )
            )

    for tool in required_tools:
        supporting = [card for card in cards if _card_contains_tool(card, tool)]
        strong_support = [card for card in supporting if card.proof_strength >= 56]
        if not supporting:
            missing_requirements.append(
                JobFitGap(
                    requirement=tool,
                    kind="tool",
                    severity="High",
                    reason="No saved proof card uses this tool or stack signal.",
                    proof_action=requirement_action(tool, "tool"),
                )
            )
        elif not strong_support:
            missing_requirements.append(
                JobFitGap(
                    requirement=tool,
                    kind="tool",
                    severity="Medium",
                    reason="The tool appears, but the evidence lacks enough detail or result.",
                    proof_action=requirement_action(tool, "tool"),
                )
            )

    if not cards:
        missing_requirements.append(
            JobFitGap(
                requirement="Proof library",
                kind="evidence",
                severity="High",
                reason="No saved proof cards exist, so the job fit cannot be defended.",
                proof_action="Import recent EODs, projects, GitHub notes, or internship updates before tailoring a resume.",
            )
        )

    matched_skill_count = len({signal for evidence in matched_evidence for signal in evidence.matched_signals if signal in required_skill_set})
    matched_tool_count = len({signal for evidence in matched_evidence for signal in evidence.matched_signals if signal in required_tool_set})
    matched_keyword_count = len({signal for evidence in matched_evidence for signal in evidence.matched_signals if signal in keyword_set})
    skill_coverage = matched_skill_count / max(len(required_skill_set), 1)
    tool_coverage = matched_tool_count / max(len(required_tool_set), 1)
    keyword_coverage = matched_keyword_count / max(min(len(keyword_set), 8), 1)
    evidence_quality = sum(item.proof_strength for item in matched_evidence[:3]) / max(min(len(matched_evidence), 3), 1) / 100
    fit_score = round(skill_coverage * 38 + tool_coverage * 26 + keyword_coverage * 14 + evidence_quality * 22, 1)

    if fit_score >= 82:
        fit_level = "Strong fit: tailor and apply"
    elif fit_score >= 66:
        fit_level = "Good fit: patch proof gaps first"
    elif fit_score >= 42:
        fit_level = "Possible fit: needs targeted proof"
    elif fit_score > 0:
        fit_level = "Weak fit: build evidence before applying"
    else:
        fit_level = "No defensible fit yet"

    weak_claims: list[str] = []
    for evidence in matched_evidence[:5]:
        related = next((card for card in cards if card.id == evidence.card_id or card.title == evidence.title), None)
        if related and related.missing_evidence:
            weak_claims.append(f"{evidence.title} matches the role, but lacks {', '.join(related.missing_evidence)}.")
    if len(strong_matches) < 2:
        weak_claims.append("You need at least two strong role-matched examples before making a confident job-specific claim.")
    for gap in missing_requirements[:3]:
        weak_claims.append(f"Do not claim {gap.requirement} strongly yet: {gap.reason}")
    weak_claims = list(dict.fromkeys(weak_claims))[:6]

    tailored_bullets = [item.resume_bullet for item in matched_evidence[:5] if item.match_score >= 28]
    interview_focus = [
        f"Use '{item.title}' to prove {', '.join(item.matched_signals[:3]) or 'role fit'}; prepare the exact action, result, and metric."
        for item in matched_evidence[:4]
    ]
    if not interview_focus:
        interview_focus.append("Build or import stronger proof before preparing job-specific interview stories.")

    sprint: list[str] = []
    for gap in missing_requirements[:4]:
        sprint.append(gap.proof_action)
    if matched_evidence:
        sprint.append("Upgrade the top matched card with one metric, one constraint, and one before-after result.")
    sprint.append("Create one final resume version using only bullets linked to matched proof cards.")
    sprint.append("Practice two interview stories from the matched evidence list and one story for the biggest gap.")

    return {
        "fit_score": fit_score,
        "readiness_level": fit_level,
        "detected_role": detected_role,
        "required_skills": required_skills[:8],
        "required_tools": required_tools[:10],
        "keyword_signals": keywords[:12],
        "matched_evidence": matched_evidence[:8],
        "missing_requirements": missing_requirements[:10],
        "weak_claims": weak_claims,
        "tailored_resume_bullets": tailored_bullets[:6],
        "interview_focus": interview_focus[:6],
        "seven_day_sprint": list(dict.fromkeys(sprint))[:7],
    }


def evidence_backlog(cards: list[ProofCard]) -> list[str]:
    gaps = portfolio_gaps(cards)
    backlog: list[str] = []
    templates = {
        "Problem Solving": "Log one bug or blocker: root cause, attempted fixes, final fix, and before-after result.",
        "Ownership": "Log one task you drove end-to-end: ambiguity, decision, execution, and final handoff.",
        "Collaboration": "Log one teammate/stakeholder moment: conflict or dependency, communication, and outcome.",
        "Communication": "Log one explanation or documentation moment: audience, message, and what became clearer.",
        "Technical Learning": "Log one learning-to-application cycle: concept, experiment, implementation, and result.",
        "Execution": "Log one shipped output: what was built, stack used, constraints, and result.",
        "Metric-backed proof": "Add a measurable proof note to three saved cards.",
        "Impact clarity": "Rewrite three cards with a specific result sentence.",
    }
    for gap in gaps:
        backlog.append(templates.get(gap, f"Add one stronger evidence card for {gap.lower()}."))
    return backlog[:6]


def coach(cards: list[ProofCard], target_role: str = "early-career product builder") -> dict[str, object]:
    health = proof_health(cards)
    return {
        "health_score": health,
        "readiness_level": readiness_level(health),
        "priority_gaps": portfolio_gaps(cards),
        "next_actions": next_actions(cards),
        "claim_suggestions": claim_suggestions(cards),
        "practice_questions": practice_questions(cards),
        "role_fit": role_fit(cards, target_role),
        "evidence_backlog": evidence_backlog(cards),
    }


def infer_claim_skills(claim: str) -> list[str]:
    lowered = claim.lower()
    required: list[str] = []
    for key, meta in SKILLS.items():
        if str(meta["label"]).lower() in lowered or any(str(keyword).lower() in lowered for keyword in meta["keywords"]):  # type: ignore[index]
            required.append(str(meta["label"]))
    if "lead" in lowered:
        required.append("Leadership")
    if "team" in lowered:
        required.append("Collaboration")
    if "problem" in lowered:
        required.append("Problem Solving")
    if "learn" in lowered or "adapt" in lowered:
        required.append("Technical Learning")
    if "communicat" in lowered or "explain" in lowered:
        required.append("Communication")
    deduped: list[str] = []
    for item in required:
        if item not in deduped:
            deduped.append(item)
    return deduped[:4]


def audit_claim_against_cards(claim: str, cards: list[ProofCard]) -> dict[str, object]:
    required = infer_claim_skills(claim)
    risks: list[str] = []
    if not required:
        risks.append("The claim is broad. Tie it to a concrete skill like problem solving, ownership, or collaboration.")

    scored: list[tuple[float, ProofCard]] = []
    for card in cards:
        card_skill_labels = {skill.label for skill in card.skills}
        if required:
            overlap = len(card_skill_labels.intersection(required)) / max(len(required), 1)
        else:
            overlap = 0.35
        score = overlap * 72 + card.proof_strength * 0.28
        if score >= 24:
            scored.append((round(score, 1), card))
    scored.sort(key=lambda item: item[0], reverse=True)

    support = scored[0][0] if scored else 0.0
    if support >= 74 and len(scored) >= 2:
        verdict = "Supported"
    elif support >= 56:
        verdict = "Needs one stronger proof"
    elif support >= 34:
        verdict = "Weak"
    else:
        verdict = "Unsupported"

    if any(word in claim.lower() for word in ("always", "expert", "never", "best")):
        risks.append("Avoid absolute wording. It invites aggressive follow-up questions.")
    if scored and scored[0][1].missing_evidence:
        risks.append("Best evidence is missing: " + ", ".join(scored[0][1].missing_evidence) + ".")
    if len(scored) < 2:
        risks.append("Prepare a second example in case the interviewer asks for another proof.")

    return {
        "verdict": verdict,
        "support_score": support,
        "required_skills": required,
        "best_evidence": [card for _, card in scored[:3]],
        "risks": risks,
        "follow_up_questions": follow_up_questions(claim, required),
        "repair_plan": repair_plan(required, scored, risks),
    }


def follow_up_questions(claim: str, required: list[str]) -> list[str]:
    questions = [
        "What exactly did you do, not the team?",
        "What problem did this solve?",
        "What changed after your work?",
        "What metric, user feedback, or before-after proof can support this?",
    ]
    if "Problem Solving" in required:
        questions.append("What was the root cause and how did you isolate it?")
    if "Collaboration" in required:
        questions.append("Where did you adjust your approach for another person?")
    if "Leadership" in required:
        questions.append("Why did people follow your direction?")
    if "Technical Learning" in required:
        questions.append("How did you apply the learning in real work?")
    return questions[:7]


def repair_plan(required: list[str], scored: list[tuple[float, ProofCard]], risks: list[str]) -> list[str]:
    plan: list[str] = []
    if not required:
        plan.append("Rewrite the claim around one clear skill.")
    if not scored:
        plan.append("Add one proof card from a real work log before using this claim.")
    elif scored[0][1].missing_evidence:
        plan.append("Add missing evidence to the strongest card: " + ", ".join(scored[0][1].missing_evidence) + ".")
    if len(scored) < 2:
        plan.append("Prepare a second proof card for the same claim.")
    if risks:
        plan.append("Use grounded language and avoid inflated claims.")
    return plan[:4]
