import pandas as pd


GRADE_SCALE = [
    (70, "A", 5.0, "Excellent"),
    (60, "B", 4.0, "Very Good"),
    (50, "C", 3.0, "Good"),
    (45, "D", 2.0, "Fair"),
    (40, "E", 1.0, "Pass"),
]


def load_dataset(path):
    return pd.read_csv(path)


def calculate_grade(total_score: float) -> tuple[str, float, str]:
    for threshold, grade, point, remark in GRADE_SCALE:
        if total_score >= threshold:
            return grade, point, remark
    return "F", 0.0, "Fail"


def calculate_total_score(ca_score: float, exam_score: float) -> float:
    return round(float(ca_score) + float(exam_score), 1)


def calculate_gpa(records: list[dict]) -> float:
    if not records:
        return 0.0
    total_points = sum(float(record["grade_point"]) * int(record["credit_unit"]) for record in records)
    total_units = sum(int(record["credit_unit"]) for record in records)
    return round(total_points / total_units, 2) if total_units else 0.0


def result_distribution(records: list[dict]) -> list[dict]:
    buckets = {"A": 0, "B": 0, "C": 0, "D": 0, "E": 0, "F": 0}
    for record in records:
        grade = str(record.get("grade", "F")).upper()
        if grade in buckets:
            buckets[grade] += 1
    return [{"label": grade, "value": count} for grade, count in buckets.items()]


def session_summary(records: list[dict]) -> dict:
    if not records:
        return {
            "students": 0,
            "courses": 0,
            "average_score": 0.0,
            "average_cgpa": 0.0,
            "passes": 0,
            "fails": 0,
        }

    grouped = {}
    for record in records:
        grouped.setdefault(record["student_id"], []).append(record)

    cgpas = []
    passes = 0
    fails = 0
    for student_records in grouped.values():
        cgpa = calculate_gpa(student_records)
        cgpas.append(cgpa)
        passes += sum(1 for record in student_records if record["grade"] != "F")
        fails += sum(1 for record in student_records if record["grade"] == "F")

    average_score = sum(float(record["total_score"]) for record in records) / len(records)
    return {
        "students": len(grouped),
        "courses": len(records),
        "average_score": round(average_score, 1),
        "average_cgpa": round(sum(cgpas) / len(cgpas), 2),
        "passes": passes,
        "fails": fails,
    }
