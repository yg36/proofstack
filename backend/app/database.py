from __future__ import annotations

from pathlib import Path
import json
import sqlite3

from .schemas import ProofCard


DB_PATH = Path(__file__).resolve().parents[1] / "data" / "proofstack.db"


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    with connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS proof_cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


def save_cards(cards: list[ProofCard]) -> list[ProofCard]:
    init_db()
    saved: list[ProofCard] = []
    with connect() as connection:
        for card in cards:
            payload = card.model_dump(mode="json")
            payload.pop("id", None)
            cursor = connection.execute(
                "INSERT INTO proof_cards(payload_json, created_at) VALUES(?, ?)",
                (json.dumps(payload), str(card.created_at or "")),
            )
            saved_card = card.model_copy(update={"id": int(cursor.lastrowid)})
            saved.append(saved_card)
    return saved


def list_cards() -> list[ProofCard]:
    init_db()
    with connect() as connection:
        rows = connection.execute("SELECT id, payload_json FROM proof_cards ORDER BY id DESC").fetchall()
    cards: list[ProofCard] = []
    for row in rows:
        payload = json.loads(row["payload_json"])
        payload["id"] = int(row["id"])
        cards.append(ProofCard.model_validate(payload))
    return cards


def clear_cards() -> None:
    init_db()
    with connect() as connection:
        connection.execute("DELETE FROM proof_cards")

