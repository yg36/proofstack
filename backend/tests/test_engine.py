from __future__ import annotations

from app.engine import audit_claim_against_cards, coach, import_logs, proof_health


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
