import sqlite3
import json
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).parent / "review_history.db"


def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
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
    conn.commit()
    conn.close()


def save_review(source_type: str, source_name: str, code: str, report) -> int:
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Keep only first 300 chars of code as a preview snippet
    snippet = code[:300] + ("..." if len(code) > 300 else "")

    cursor.execute("""
        INSERT INTO reviews (
            created_at, source_type, source_name, language,
            overall_score, total_findings,
            critical_count, high_count, medium_count, low_count,
            code_snippet, full_report_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        datetime.utcnow().isoformat(),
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
    ))

    review_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return review_id


def get_all_reviews(limit: int = 50):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, created_at, source_type, source_name, language,
               overall_score, total_findings,
               critical_count, high_count, medium_count, low_count,
               code_snippet
        FROM reviews
        ORDER BY created_at DESC
        LIMIT ?
    """, (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


def get_review_by_id(review_id: int):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT full_report_json FROM reviews WHERE id = ?", (review_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return json.loads(row["full_report_json"])
    return None


def delete_review(review_id: int):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM reviews WHERE id = ?", (review_id,))
    conn.commit()
    conn.close()


def get_stats():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*), AVG(overall_score) FROM reviews")
    count, avg_score = cursor.fetchone()
    conn.close()
    return {
        "total_reviews": count or 0,
        "average_score": round(avg_score, 1) if avg_score else 0,
    }