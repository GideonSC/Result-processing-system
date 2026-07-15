from pydantic import BaseModel, Field


class ResultInput(BaseModel):
    student_id: str = Field(min_length=1, max_length=50)
    student_name: str = Field(min_length=1, max_length=100)
    department: str = Field(min_length=1, max_length=100)
    level: int = Field(ge=100, le=500)
    session: str = Field(min_length=4, max_length=20)
    semester: str = Field(min_length=1, max_length=20)
    course_code: str = Field(min_length=1, max_length=20)
    course_title: str = Field(min_length=1, max_length=120)
    credit_unit: int = Field(ge=1, le=6)
    ca_score: float = Field(ge=0, le=40)
    exam_score: float = Field(ge=0, le=60)


class ResultRecord(BaseModel):
    id: int
    student_id: str
    student_name: str
    department: str
    level: int
    session: str
    semester: str
    course_code: str
    course_title: str
    credit_unit: int
    ca_score: float
    exam_score: float
    total_score: float
    grade: str
    grade_point: float
    remark: str
    created_at: str


class ResultResponse(BaseModel):
    record: ResultRecord
    cgpa: float
    semester_gpa: float
    passed: bool


class StudentSummary(BaseModel):
    student_id: str
    student_name: str
    department: str
    level: int
    result_count: int
    total_credit_units: int
    semester_gpa: float
    cgpa: float
    pass_count: int
    fail_count: int
    grade_distribution: dict[str, int]


class BulkResultResponse(BaseModel):
    uploaded_count: int
    failed_count: int
    message: str
    records: list[ResultResponse] = Field(default_factory=list)
