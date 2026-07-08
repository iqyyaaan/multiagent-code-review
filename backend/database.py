import os
import sqlite3
import json
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(os.getenv("DB_PATH", str(Path(__file__).parent / "review_history.db")))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)


def _connect():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _add_column_if_missing(cursor, table: str, column: str, ddl: str):
    try:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {ddl}")
    except sqlite3.OperationalError as e:
        if "duplicate column name" not in str(e).lower():
            raise


def init_db():
    conn = _connect()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT,
            is_verified INTEGER NOT NULL DEFAULT 0,
            github_id TEXT UNIQUE,
            github_username TEXT,
            avatar_url TEXT,
            created_at TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS refresh_tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            token_hash TEXT NOT NULL UNIQUE,
            expires_at REAL NOT NULL,
            revoked INTEGER NOT NULL DEFAULT 0
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            source_type TEXT NOT NULL,
            source_name TEXT,
            language TEXT,
            overall_score INTEGER,
            total_findings INTEGER,
            critical_count INTEGER,
            high_count INTEGER,
            medium_count INTEGER,
            low_count INTEGER,
            code_snippet TEXT,
            full_report_json TEXT NOT NULL
        )
    """)
    # Multi-user migration for pre-existing databases created before accounts existed.
    _add_column_if_missing(cursor, "reviews", "user_id", "user_id INTEGER REFERENCES users(id)")

    conn.commit()
    conn.close()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── USERS ──────────────────────────────────────────────────────────────────

def create_user(email: str, password_hash: str | None, github_id: str | None = None,
                 github_username: str | None = None, avatar_url: str | None = None,
                 is_verified: bool = False) -> dict:
    conn = _connect()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO users (email, password_hash, is_verified, github_id, github_username, avatar_url, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (email, password_hash, int(is_verified), github_id, github_username, avatar_url, _now()))
    user_id = cursor.lastrowid
    conn.commit()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    user = dict(cursor.fetchone())
    conn.close()
    return _serialize_user(user)


def _serialize_user(row: dict) -> dict:
    row = dict(row)
    row["is_verified"] = bool(row["is_verified"])
    return row


def get_user_by_email(email: str) -> dict | None:
    conn = _connect()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
    row = cursor.fetchone()
    conn.close()
    return _serialize_user(dict(row)) if row else None


def get_user_by_id(user_id: int) -> dict | None:
    conn = _connect()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    return _serialize_user(dict(row)) if row else None


def get_user_by_github_id(github_id: str) -> dict | None:
    conn = _connect()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE github_id = ?", (github_id,))
    row = cursor.fetchone()
    conn.close()
    return _serialize_user(dict(row)) if row else None


def verify_user_email(user_id: int):
    conn = _connect()
    conn.execute("UPDATE users SET is_verified = 1 WHERE id = ?", (user_id,))
    conn.commit()
    conn.close()


def update_password(user_id: int, password_hash: str):
    conn = _connect()
    conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user_id))
    conn.commit()
    conn.close()


def link_github_account(user_id: int, github_id: str, github_username: str, avatar_url: str):
    conn = _connect()
    conn.execute("""
        UPDATE users SET github_id = ?, github_username = ?, avatar_url = ?, is_verified = 1
        WHERE id = ?
    """, (github_id, github_username, avatar_url, user_id))
    conn.commit()
    conn.close()


# ── REFRESH TOKENS ────────────────────────────────────────────────────────

def store_refresh_token(user_id: int, token_hash: str, expires_at: float):
    conn = _connect()
    conn.execute("""
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked)
        VALUES (?, ?, ?, 0)
    """, (user_id, token_hash, expires_at))
    conn.commit()
    conn.close()


def is_refresh_token_valid(token_hash: str) -> bool:
    conn = _connect()
    cursor = conn.cursor()
    cursor.execute("SELECT revoked FROM refresh_tokens WHERE token_hash = ?", (token_hash,))
    row = cursor.fetchone()
    conn.close()
    return bool(row) and row[0] == 0


def revoke_refresh_token(token_hash: str):
    conn = _connect()
    conn.execute("UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?", (token_hash,))
    conn.commit()
    conn.close()


def revoke_all_refresh_tokens_for_user(user_id: int):
    conn = _connect()
    conn.execute("UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?", (user_id,))
    conn.commit()
    conn.close()


# ── REVIEWS ────────────────────────────────────────────────────────────────

def save_review(user_id: int, source_type: str, source_name: str, code: str, report) -> int:
    conn = _connect()
    cursor = conn.cursor()

    # Keep only first 300 chars of code as a preview snippet
    snippet = code[:300] + ("..." if len(code) > 300 else "")

    cursor.execute("""
        INSERT INTO reviews (
            created_at, source_type, source_name, language,
            overall_score, total_findings,
            critical_count, high_count, medium_count, low_count,
            code_snippet, full_report_json, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        _now(),
        source_type,
        source_name,
        report.language_detected,
        report.overall_score,
        report.total_findings,
        len(report.critical),
        len(report.high),
        len(report.medium),
        len(report.low),
        snippet,
        report.model_dump_json(),
        user_id,
    ))

    review_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return review_id


def get_all_reviews(user_id: int, limit: int = 50):
    conn = _connect()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, created_at, source_type, source_name, language,
               overall_score, total_findings,
               critical_count, high_count, medium_count, low_count,
               code_snippet
        FROM reviews
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT ?
    """, (user_id, limit))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


def get_review_by_id(user_id: int, review_id: int):
    conn = _connect()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT full_report_json FROM reviews WHERE id = ? AND user_id = ?", (review_id, user_id))
    row = cursor.fetchone()
    conn.close()
    if row:
        return json.loads(row["full_report_json"])
    return None


def delete_review(user_id: int, review_id: int):
    conn = _connect()
    conn.execute("DELETE FROM reviews WHERE id = ? AND user_id = ?", (review_id, user_id))
    conn.commit()
    conn.close()


def get_stats(user_id: int):
    conn = _connect()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*), AVG(overall_score) FROM reviews WHERE user_id = ?", (user_id,))
    count, avg_score = cursor.fetchone()
    conn.close()
    return {
        "total_reviews": count or 0,
        "average_score": round(avg_score, 1) if avg_score else 0,
    }
