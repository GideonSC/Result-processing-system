from io import BytesIO, StringIO

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import RECORDS_DB
from app.schemas import BulkResultResponse, ResultInput, ResultRecord, ResultResponse, StudentSummary
from app.storage import clear_result_records, fetch_result_records, fetch_result_records_by_student, init_records_db, insert_result_record
from app.utils import calculate_grade, calculate_gpa, calculate_total_score, result_distribution, session_summary


app = FastAPI(title="Computerized Student Result Processing System API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    init_records_db(RECORDS_DB)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def root():
    return {
        "name": "Computerized Student Result Processing System API",
        "health": "/health",
        "summary": "/summary",
        "results": "/results",
    }


def _stored_records():
    return fetch_result_records(RECORDS_DB)


def _build_response(record_dict: dict) -> ResultResponse:
    student_records = fetch_result_records_by_student(RECORDS_DB, record_dict["student_id"])
    cgpa = calculate_gpa(student_records)
    semester_records = [
        record for record in student_records if record["session"] == record_dict["session"] and record["semester"] == record_dict["semester"]
    ]
    semester_gpa = calculate_gpa(semester_records)
    return ResultResponse(
        record=ResultRecord(**record_dict),
        cgpa=cgpa,
        semester_gpa=semester_gpa,
        passed=record_dict["grade"] != "F",
    )


@app.get("/summary")
def summary():
    records = _stored_records()
    stats = session_summary(records)
    grouped = {}
    for record in records:
        grouped.setdefault(record["student_id"], []).append(record)
    student_cards = []
    for student_id, student_records in list(grouped.items())[:5]:
        first = student_records[0]
        student_cards.append(
            {
                "student_id": student_id,
                "student_name": first["student_name"],
                "department": first["department"],
                "level": first["level"],
                "result_count": len(student_records),
                "cgpa": calculate_gpa(student_records),
            }
        )
    return {
        "stats": stats,
        "grade_distribution": result_distribution(records),
        "recent_students": student_cards,
    }


@app.post("/results", response_model=ResultResponse)
def process_result(result: ResultInput):
    total_score = calculate_total_score(result.ca_score, result.exam_score)
    grade, grade_point, remark = calculate_grade(total_score)
    payload = result.model_dump()
    payload.update(
        {
            "total_score": total_score,
            "grade": grade,
            "grade_point": grade_point,
            "remark": remark,
        }
    )
    saved = insert_result_record(RECORDS_DB, payload)
    stored = dict(payload)
    stored.update(saved)
    return _build_response(stored)


@app.get("/results", response_model=list[ResultRecord])
def results():
    return [ResultRecord(**record) for record in _stored_records()]


@app.get("/students/{student_id}", response_model=StudentSummary)
def student_summary(student_id: str):
    records = fetch_result_records_by_student(RECORDS_DB, student_id)
    if not records:
        raise HTTPException(status_code=404, detail="Student results not found")

    first = records[0]
    grade_counts = {grade: 0 for grade in ["A", "B", "C", "D", "E", "F"]}
    for record in records:
        grade_counts[record["grade"]] = grade_counts.get(record["grade"], 0) + 1

    pass_count = sum(1 for record in records if record["grade"] != "F")
    fail_count = sum(1 for record in records if record["grade"] == "F")
    return StudentSummary(
        student_id=student_id,
        student_name=first["student_name"],
        department=first["department"],
        level=first["level"],
        result_count=len(records),
        total_credit_units=sum(int(record["credit_unit"]) for record in records),
        semester_gpa=calculate_gpa([record for record in records if record["session"] == first["session"] and record["semester"] == first["semester"]]),
        cgpa=calculate_gpa(records),
        pass_count=pass_count,
        fail_count=fail_count,
        grade_distribution=grade_counts,
    )


@app.delete("/results")
def delete_results():
    deleted_count = clear_result_records(RECORDS_DB)
    return {"message": "All result records deleted", "deleted_count": deleted_count}


def _read_uploaded_table(filename: str, contents: bytes) -> pd.DataFrame:
    lower_name = filename.lower()
    if lower_name.endswith(".csv"):
        return pd.read_csv(BytesIO(contents))
    if lower_name.endswith((".xlsx", ".xls")):
        return pd.read_excel(BytesIO(contents))
    raise HTTPException(status_code=400, detail="Please upload a CSV or Excel file")


@app.post("/upload-results", response_model=BulkResultResponse)
async def upload_results(file: UploadFile = File(...)):
    filename = (file.filename or "").lower()
    contents = await file.read()
    try:
        dataframe = _read_uploaded_table(filename, contents)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Unable to read uploaded file: {exc}") from exc

    required = [
        "student_id",
        "student_name",
        "department",
        "level",
        "session",
        "semester",
        "course_code",
        "course_title",
        "credit_unit",
        "ca_score",
        "exam_score",
    ]
    missing = [column for column in required if column not in dataframe.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing required columns: {', '.join(missing)}")

    records = []
    failed = 0
    for _, row in dataframe.iterrows():
        try:
            payload = ResultInput(**row.to_dict())
            processed = process_result(payload)
            records.append(processed)
        except Exception:
            failed += 1

    return BulkResultResponse(
        uploaded_count=len(records),
        failed_count=failed,
        message="Result file processed successfully",
        records=records,
    )


@app.post("/upload-csv", response_model=BulkResultResponse)
async def upload_csv(file: UploadFile = File(...)):
    return await upload_results(file)
