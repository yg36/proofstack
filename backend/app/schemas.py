from __future__ import annotations

from pydantic import BaseModel, Field


class SkillScore(BaseModel):
    key: str
    label: str
    score: float = Field(ge=0, le=1)


class StarStory(BaseModel):
    situation: str
    task: str
    action: str
    result: str
    learning: str


class ProofCard(BaseModel):
    id: int | None = None
    title: str
    raw_text: str
    summary: str
    role: str
    tools: list[str]
    skills: list[SkillScore]
    proof_strength: float = Field(ge=0, le=100)
    proof_level: str
    missing_evidence: list[str]
    evidence_questions: list[str] = Field(default_factory=list)
    improvement_actions: list[str] = Field(default_factory=list)
    proof_tags: list[str] = Field(default_factory=list)
    resume_bullet: str
    star_story: StarStory
    portfolio_angle: str
    linkedin_hook: str
    created_at: str | None = None


class ImportLogsRequest(BaseModel):
    raw_text: str
    max_cards: int = Field(default=18, ge=1, le=60)


class ImportLogsResponse(BaseModel):
    cards: list[ProofCard]
    themes: list[dict[str, str | int | float]]
    extraction_notes: list[str]


class SaveCardsRequest(BaseModel):
    cards: list[ProofCard]


class SaveCardsResponse(BaseModel):
    saved_count: int
    cards: list[ProofCard]


class ClaimAuditRequest(BaseModel):
    claim: str
    cards: list[ProofCard] | None = None


class ClaimAuditResponse(BaseModel):
    claim: str
    verdict: str
    support_score: float
    required_skills: list[str]
    best_evidence: list[ProofCard]
    risks: list[str]
    follow_up_questions: list[str]
    repair_plan: list[str]


class ArtifactRequest(BaseModel):
    cards: list[ProofCard] | None = None
    target_role: str = "early-career professional"


class ArtifactResponse(BaseModel):
    resume_bullets: list[str]
    star_stories: list[StarStory]
    portfolio_cases: list[str]
    linkedin_drafts: list[str]


class CoachRequest(BaseModel):
    cards: list[ProofCard] | None = None
    target_role: str = "early-career product builder"


class CoachResponse(BaseModel):
    health_score: float
    readiness_level: str
    priority_gaps: list[str]
    next_actions: list[str]
    claim_suggestions: list[str]
    practice_questions: list[str]
    role_fit: list[dict[str, str | int | float]]
    evidence_backlog: list[str]


class DashboardResponse(BaseModel):
    total_cards: int
    average_strength: float
    strong_cards: int
    weak_cards: int
    proof_health: float
    skill_map: list[dict[str, str | int | float]]
    gaps: list[str]
    top_tools: list[dict[str, str | int]]
    role_mix: list[dict[str, str | int]]
    next_actions: list[str]
    interview_claims: list[str]
