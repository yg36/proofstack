from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import json
import sqlite3

from .schemas import ProofCard, ProofLabel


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
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS proof_labels (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                card_id INTEGER,
                raw_text TEXT NOT NULL,
                label TEXT NOT NULL,
                note TEXT,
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


def save_label(card_id: int | None, raw_text: str, label: str, note: str | None = None) -> ProofLabel:
    init_db()
    created_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with connect() as connection:
        cursor = connection.execute(
            """
            INSERT INTO proof_labels(card_id, raw_text, label, note, created_at)
            VALUES(?, ?, ?, ?, ?)
            """,
            (card_id, raw_text, label, note, created_at),
        )
    return ProofLabel(
        id=int(cursor.lastrowid),
        card_id=card_id,
        raw_text=raw_text,
        label=label,
        note=note,
        created_at=created_at,
    )


def list_labels(limit: int | None = None) -> list[ProofLabel]:
    init_db()
    query = "SELECT id, card_id, raw_text, label, note, created_at FROM proof_labels ORDER BY id DESC"
    params: tuple[int, ...] = ()
    if limit is not None:
        query += " LIMIT ?"
        params = (limit,)
    with connect() as connection:
        rows = connection.execute(query, params).fetchall()
    return [
        ProofLabel(
            id=int(row["id"]),
            card_id=int(row["card_id"]) if row["card_id"] is not None else None,
            raw_text=str(row["raw_text"]),
            label=str(row["label"]),
            note=str(row["note"]) if row["note"] is not None else None,
            created_at=str(row["created_at"]),
        )
        for row in rows
    ]


def clear_labels() -> None:
    init_db()
    with connect() as connection:
        connection.execute("DELETE FROM proof_labels")
