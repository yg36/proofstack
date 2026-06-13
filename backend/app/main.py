from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import clear_cards, init_db, list_cards, save_cards
from .engine import audit_claim_against_cards, coach, import_logs, next_actions, proof_health, role_mix, skill_map, top_tools
from .schemas import (
    ArtifactRequest,
    ArtifactResponse,
    ClaimAuditRequest,
    ClaimAuditResponse,
    CoachRequest,
    CoachResponse,
    DashboardResponse,
    ImportLogsRequest,
    ImportLogsResponse,
    SaveCardsRequest,
    SaveCardsResponse,
)


app = FastAPI(title="ProofStack API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):51[0-9]{2}",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "proofstack-api"}


@app.post("/api/import", response_model=ImportLogsResponse)
def import_work_logs(payload: ImportLogsRequest) -> ImportLogsResponse:
    cards, themes, notes = import_logs(payload.raw_text, payload.max_cards)
    return ImportLogsResponse(cards=cards, themes=themes, extraction_notes=notes)


@app.get("/api/cards")
def get_cards() -> list:
    return list_cards()


@app.post("/api/cards", response_model=SaveCardsResponse)
def create_cards(payload: SaveCardsRequest) -> SaveCardsResponse:
    saved = save_cards(payload.cards)
    return SaveCardsResponse(saved_count=len(saved), cards=saved)


@app.delete("/api/cards")
def delete_cards() -> dict[str, int]:
    clear_cards()
    return {"deleted": 1}


@app.post("/api/claim-audit", response_model=ClaimAuditResponse)
def claim_audit(payload: ClaimAuditRequest) -> ClaimAuditResponse:
    cards = payload.cards if payload.cards is not None else list_cards()
    result = audit_claim_against_cards(payload.claim, cards)
    return ClaimAuditResponse(claim=payload.claim, **result)


@app.post("/api/artifacts", response_model=ArtifactResponse)
def artifacts(payload: ArtifactRequest) -> ArtifactResponse:
    cards = payload.cards if payload.cards is not None else list_cards()
    top_cards = sorted(cards, key=lambda card: card.proof_strength, reverse=True)[:8]
    return ArtifactResponse(
        resume_bullets=[card.resume_bullet for card in top_cards],
        star_stories=[card.star_story for card in top_cards[:4]],
        portfolio_cases=[card.portfolio_angle for card in top_cards[:5]],
        linkedin_drafts=[card.linkedin_hook for card in top_cards[:5]],
    )


@app.post("/api/coach", response_model=CoachResponse)
def proof_coach(payload: CoachRequest) -> CoachResponse:
    cards = payload.cards if payload.cards is not None else list_cards()
    return CoachResponse(**coach(cards, payload.target_role))


@app.get("/api/dashboard", response_model=DashboardResponse)
def dashboard() -> DashboardResponse:
    cards = list_cards()
    average_strength = round(sum(card.proof_strength for card in cards) / max(len(cards), 1), 1)
    strong_cards = sum(1 for card in cards if card.proof_strength >= 72)
    weak_cards = sum(1 for card in cards if card.proof_strength < 56)
    rows = skill_map(cards)
    gaps = [
        label
        for label in ["Problem Solving", "Ownership", "Collaboration", "Communication", "Technical Learning"]
        if not any(row["skill"] == label for row in rows)
    ]
    return DashboardResponse(
        total_cards=len(cards),
        average_strength=average_strength,
        strong_cards=strong_cards,
        weak_cards=weak_cards,
        proof_health=proof_health(cards),
        skill_map=rows,
        gaps=gaps,
        top_tools=top_tools(cards),
        role_mix=role_mix(cards),
        next_actions=next_actions(cards),
        interview_claims=coach(cards)["claim_suggestions"],
    )
