"""Database setup for the Adaptive Tutor app.

Run this file once to create the SQLite database:
    python db.py
It is safe to run again. It will not erase existing data.
"""

import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "tutor.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS questions (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    section            TEXT NOT NULL,
    topic              TEXT NOT NULL,
    difficulty         INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 3),
    question_type      TEXT NOT NULL DEFAULT 'single'
                       CHECK (question_type IN ('single', 'multi')),
    stem               TEXT NOT NULL,
    options            TEXT NOT NULL,   -- JSON list of answer choices
    correct_answers    TEXT NOT NULL,   -- JSON list of correct choices
    explanation        TEXT NOT NULL,
    source             TEXT,
    parent_question_id INTEGER REFERENCES questions(id),
    qc_status          TEXT NOT NULL DEFAULT 'pending'
                       CHECK (qc_status IN ('pending', 'approved', 'rejected')),
    qc_notes           TEXT,
    created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS attempts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL REFERENCES questions(id),
    is_correct  INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
    miss_reason TEXT CHECK (miss_reason IN ('guess', 'careless', 'didnt_know')),
    timestamp   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
    question_id      INTEGER PRIMARY KEY REFERENCES questions(id),
    next_review_date TEXT NOT NULL,
    interval_days    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_questions_section ON questions(section, topic);
CREATE INDEX IF NOT EXISTS idx_attempts_question ON attempts(question_id);
CREATE INDEX IF NOT EXISTS idx_reviews_date ON reviews(next_review_date);
"""


def get_connection():
    """Open the database with foreign keys turned on."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Create the tables if they do not exist yet."""
    with get_connection() as conn:
        conn.executescript(SCHEMA)


if __name__ == "__main__":
    init_db()
    with get_connection() as conn:
        tables = [
            row["name"]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' "
                "AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )
        ]
    print(f"Database ready at {DB_PATH}")
    print("Tables:", ", ".join(tables))
