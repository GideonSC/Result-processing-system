# Design and Implementation of a Computerized Student Result Processing System

This project provides a computerized student result processing workflow with:

- Login Interface
- Administrator Dashboard
- Lecturer Dashboard
- Student Dashboard
- Student Result Page

It stores result records in SQLite, computes total score, grade, grade point, GPA, and supports CSV bulk upload.

## Core Features

- Login-based role selection
- Result entry and automatic processing
- Grade calculation from CA and exam scores
- CGPA and semester GPA calculation
- Student result lookup by student ID
- Record browsing and modal result details
- Bulk result import from CSV

## Result Scale

- `70-100` = `A`
- `60-69` = `B`
- `50-59` = `C`
- `45-49` = `D`
- `40-44` = `E`
- `0-39` = `F`

## Project Structure

```text
Result-processing-system/
  app/
  data/
  frontend/
  models/
  README.md
  requirements.txt
```

## Run

Backend:

```bat
.venv\Scripts\activate
python -m uvicorn app.api:app --reload --port 8003
```

Frontend:

```bat
cd frontend
npm run dev -- --host 127.0.0.1 --port 5175
```

## API

- `GET /health`
- `GET /summary`
- `POST /results`
- `GET /results`
- `GET /students/{student_id}`
- `DELETE /results`
- `POST /upload-csv`
