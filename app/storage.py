import sqlite3
from datetime import datetime, timezone
from pathlib import Path


def _connect(path: Path) -> sqlite3.Connection:
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    return connection


def init_records_db(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with _connect(path) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS result_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT NOT NULL,
                student_name TEXT NOT NULL,
                department TEXT NOT NULL,
                level INTEGER NOT NULL,
                session TEXT NOT NULL,
                semester TEXT NOT NULL,
                course_code TEXT NOT NULL,
                course_title TEXT NOT NULL,
                credit_unit INTEGER NOT NULL,
                ca_score REAL NOT NULL,
                exam_score REAL NOT NULL,
                total_score REAL NOT NULL,
                grade TEXT NOT NULL,
                grade_point REAL NOT NULL,
                remark TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        connection.commit()


def insert_result_record(path: Path, record: dict) -> dict:
    created_at = record.get("created_at") or datetime.now(timezone.utc).isoformat()
    with _connect(path) as connection:
        cursor = connection.execute(
            """
            INSERT INTO result_records (
                student_id,
                student_name,
                department,
                level,
                session,
                semester,
                course_code,
                course_title,
                credit_unit,
                ca_score,
                exam_score,
                total_score,
                grade,
                grade_point,
                remark,
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["student_id"],
                record["student_name"],
                record["department"],
                record["level"],
                record["session"],
                record["semester"],
                record["course_code"],
                record["course_title"],
                record["credit_unit"],
                record["ca_score"],
                record["exam_score"],
                record["total_score"],
                record["grade"],
                record["grade_point"],
                record["remark"],
                created_at,
            ),
        )
        connection.commit()
        return {"id": cursor.lastrowid, "created_at": created_at}


def fetch_result_records(path: Path) -> list[dict]:
    with _connect(path) as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM result_records
            ORDER BY id DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]


def fetch_result_records_by_student(path: Path, student_id: str) -> list[dict]:
    with _connect(path) as connection:
        rows = connection.execute(
            """
            SELECT *
            FROM result_records
            WHERE student_id = ?
            ORDER BY id DESC
            """,
            (student_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def clear_result_records(path: Path) -> int:
    with _connect(path) as connection:
        cursor = connection.execute("DELETE FROM result_records")
        try:
            connection.execute("DELETE FROM sqlite_sequence WHERE name = 'result_records'")
        except sqlite3.OperationalError:
            pass
        connection.commit()
        return cursor.rowcount if cursor.rowcount is not None else 0
