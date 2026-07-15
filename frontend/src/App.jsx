import { useEffect, useMemo, useState } from "react";

const API_BASE = "http://127.0.0.1:8003";

const roleCards = [
  {
    key: "admin",
    title: "Administrator Dashboard",
    subtitle: "System overview, result logs, bulk import, and record control.",
  },
  {
    key: "lecturer",
    title: "Lecturer Dashboard",
    subtitle: "Enter scores, process results, and manage course assessment.",
  },
  {
    key: "student",
    title: "Student Dashboard",
    subtitle: "Search your results and see your academic standing.",
  },
  {
    key: "result",
    title: "Student Result Page",
    subtitle: "Printable style result sheet with grades and GPA.",
  },
];

const defaultForm = {
  student_id: "RES/2024/001",
  student_name: "Amina Bello",
  department: "Computer Science",
  level: 300,
  session: "2024/2025",
  semester: "First Semester",
  course_code: "CSC 301",
  course_title: "Database Systems",
  credit_unit: 3,
  ca_score: 28,
  exam_score: 52,
};

const demoUsers = {
  admin: { username: "admin", password: "admin123", displayName: "System Administrator" },
  lecturer: { username: "lecturer", password: "lecturer123", displayName: "Course Lecturer" },
  student: { username: "student", password: "student123", displayName: "Student User" },
  result: { username: "result", password: "result123", displayName: "Result Viewer" },
};

function asNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

async function readData(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

function gradeTone(grade) {
  const value = String(grade || "").toUpperCase();
  if (value === "A" || value === "B") return "success";
  if (value === "C" || value === "D" || value === "E") return "warning";
  return "danger";
}

function getResultLabel(grade) {
  const value = String(grade || "").toUpperCase();
  if (value === "A") return "Excellent";
  if (value === "B") return "Very Good";
  if (value === "C") return "Good";
  if (value === "D") return "Fair";
  if (value === "E") return "Pass";
  return "Fail";
}

function PortalCard({ title, subtitle, onClick, active }) {
  return (
    <button className={`portal-card ${active ? "active" : ""}`} type="button" onClick={onClick}>
      <div className="portal-card-badge" />
      <div>
        <strong>{title}</strong>
        <p>{subtitle}</p>
      </div>
    </button>
  );
}

function Metric({ label, value, note }) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <p>{note}</p>
    </article>
  );
}

function ResultTile({ result, onSelect }) {
  return (
    <button type="button" className="result-tile" onClick={() => onSelect(result)}>
      <div>
        <strong>{result.student_name}</strong>
        <span>{result.course_code}</span>
      </div>
      <div className="result-tile-side">
        <strong>{result.total_score}</strong>
        <span className={`pill ${gradeTone(result.grade)}`}>{result.grade}</span>
      </div>
    </button>
  );
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [role, setRole] = useState("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [summary, setSummary] = useState(null);
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [studentLookup, setStudentLookup] = useState("");
  const [studentSummary, setStudentSummary] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [loading, setLoading] = useState(false);

  const loadAll = async () => {
    const [summaryRes, resultsRes] = await Promise.all([
      fetch(`${API_BASE}/summary`),
      fetch(`${API_BASE}/results`),
    ]);
    const summaryData = await readData(summaryRes);
    const resultsData = await readData(resultsRes);
    if (summaryRes.ok) setSummary(summaryData);
    if (resultsRes.ok) setResults(Array.isArray(resultsData) ? resultsData : []);
  };

  useEffect(() => {
    if (loggedIn) loadAll();
  }, [loggedIn]);

  const visibleResults = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return results;
    return results.filter((item) =>
      [item.student_name, item.student_id, item.course_code, item.course_title, item.department]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [search, results]);

  const topStudents = useMemo(() => {
    const groups = new Map();
    for (const item of results) {
      if (!groups.has(item.student_id)) groups.set(item.student_id, []);
      groups.get(item.student_id).push(item);
    }
    return [...groups.entries()]
      .map(([studentId, rows]) => ({
        student_id: studentId,
        student_name: rows[0].student_name,
        cgpa: rows.reduce((sum, row) => sum + asNumber(row.grade_point) * asNumber(row.credit_unit), 0) /
          Math.max(rows.reduce((sum, row) => sum + asNumber(row.credit_unit), 0), 1),
        result_count: rows.length,
      }))
      .sort((a, b) => b.cgpa - a.cgpa)
      .slice(0, 5);
  }, [results]);

  const stats = summary?.stats ?? { students: 0, courses: 0, average_score: 0, average_cgpa: 0, passes: 0, fails: 0 };
  const currentPortal = roleCards.find((item) => item.key === role) ?? roleCards[0];
  const currentUser = demoUsers[role];

  const submitResult = async (event) => {
    event.preventDefault();
    setLoading(true);
    const response = await fetch(`${API_BASE}/results`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        level: asNumber(form.level),
        credit_unit: asNumber(form.credit_unit),
        ca_score: asNumber(form.ca_score),
        exam_score: asNumber(form.exam_score),
      }),
    });
    const data = await readData(response);
    setLoading(false);
    if (!response.ok) {
      setMessage(data?.detail || "Unable to process result");
      return;
    }
    setMessage(`Processed ${data.record.student_name} - Grade ${data.record.grade}`);
    setSelected(data.record);
    loadAll();
  };

  const uploadCsv = async (event) => {
    event.preventDefault();
    if (!uploadFile) {
      setMessage("Please select a CSV file");
      return;
    }
    setUploading(true);
    try {
      const payload = new FormData();
      payload.append("file", uploadFile);
      const response = await fetch(`${API_BASE}/upload-results`, { method: "POST", body: payload });
      const data = await readData(response);
      setMessage(
        response.ok
          ? `Uploaded ${data.uploaded_count} rows, ${data.failed_count} failed`
          : data?.detail || "Upload failed",
      );
      if (response.ok) loadAll();
    } catch (error) {
      console.error(error);
      setMessage("Upload failed. Please check the file and try again.");
    } finally {
      setUploading(false);
    }
  };

  const searchStudent = async (event) => {
    event.preventDefault();
    const trimmed = studentLookup.trim();
    if (!trimmed) return;
    const response = await fetch(`${API_BASE}/students/${encodeURIComponent(trimmed)}`);
    const data = await readData(response);
    if (response.ok) {
      setStudentSummary(data);
    } else {
      setMessage(data?.detail || "Student not found");
    }
  };

  const signIn = (event) => {
    event.preventDefault();
    const account = demoUsers[role];
    if (!account || username.trim() !== account.username || password !== account.password) {
      setAuthError("Invalid username or password for the selected portal.");
      return;
    }
    setAuthError("");
    setLoggedIn(true);
  };

  if (!loggedIn) {
    return (
      <div className="landing-shell">
        <section className="landing-hero">
          <div className="hero-copy-panel">
            <p className="eyebrow">Login Interface</p>
            <h1>Computerized Student Result Processing System</h1>
            <p className="muted">
              Sign in to reach the appropriate portal. The interface is separated into administrator, lecturer,
              student, and result sheet views.
            </p>
            <div className="hero-stats">
              <div>
                <strong>4</strong>
                <span>Portals</span>
              </div>
              <div>
                <strong>CGPA</strong>
                <span>Automatic calculation</span>
              </div>
              <div>
                <strong>CSV/XLSX</strong>
                <span>Bulk upload ready</span>
              </div>
            </div>
          </div>

          <div className="login-grid">
            <form className="login-card" onSubmit={signIn}>
              <div className="login-card-head">
                <div>
                  <p className="eyebrow">Secure Sign In</p>
                  <h2>{currentPortal.title}</h2>
                </div>
                <span className="login-chip">{currentUser.displayName}</span>
              </div>

              <div className="portal-grid compact">
                {roleCards.map((item) => (
                  <PortalCard
                    key={item.key}
                    title={item.title}
                    subtitle={item.subtitle}
                    active={role === item.key}
                    onClick={() => {
                      setRole(item.key);
                      setAuthError("");
                    }}
                  />
                ))}
              </div>

              <div className="form-grid login-fields">
                <label className="field">
                  <span>Username</span>
                  <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder={currentUser.username} />
                </label>
                <label className="field">
                  <span>Password</span>
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" />
                </label>
              </div>

              <div className="login-hint">
                Demo credentials: {currentUser.username} / {currentUser.password}
              </div>

              {authError ? <div className="status-banner error">{authError}</div> : null}

              <button type="submit" className="primary-button">Sign in</button>
            </form>

            <aside className="portal-preview">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Portal Preview</p>
                  <h3>What you get inside</h3>
                </div>
              </div>
              <div className="preview-stack">
                <div className="preview-card">Administrator Dashboard for results overview and bulk import.</div>
                <div className="preview-card">Lecturer Dashboard for score entry and automatic grading.</div>
                <div className="preview-card">Student Dashboard for searching and reviewing results.</div>
                <div className="preview-card">Student Result Page for a formal printable result slip.</div>
              </div>
            </aside>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="portal-shell">
      <aside className="portal-sidebar">
        <div className="brand-block">
          <div className="brand-mark">
            <span />
            <span />
            <span />
          </div>
          <div>
            <strong>Result Hub</strong>
            <p>Role-based processing</p>
          </div>
        </div>

        <div className="sidebar-stack">
          <div className="session-card">
            <span>Signed in as</span>
            <strong>{currentUser.displayName}</strong>
            <p>@{currentUser.username}</p>
          </div>
          {roleCards.map((item) => (
            <PortalCard
              key={item.key}
              title={item.title}
              subtitle={item.subtitle}
              active={role === item.key}
              onClick={() => setRole(item.key)}
            />
          ))}
        </div>

        <button type="button" className="sidebar-logout" onClick={() => {
          setLoggedIn(false);
          setPassword("");
          setUsername("");
        }}>
          Logout
        </button>
      </aside>

      <main className="portal-main">
        <header className="portal-header">
          <div>
            <p className="eyebrow">{currentPortal.title}</p>
            <h2>{currentPortal.subtitle}</h2>
          </div>
          <label className="top-search">
            <span>Search</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search result records" />
          </label>
        </header>

        <div className="page-banner">
          You are viewing the {currentPortal.title}. Switch portals from the sidebar to open another page-style screen.
        </div>

        {message ? <div className="status-banner">{message}</div> : null}

        <section className="metric-grid">
          <Metric label="Students" value={stats.students} note="Unique students processed" />
          <Metric label="Courses" value={stats.courses} note="Total course results" />
          <Metric label="Average CGPA" value={Number(stats.average_cgpa || 0).toFixed(2)} note="Cumulative standing" />
          <Metric label="Pass / Fail" value={`${stats.passes} / ${stats.fails}`} note="Current result status" />
        </section>

        {role === "admin" ? (
          <section className="screen-grid admin-screen">
            <article className="screen-panel tall">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Administrator Dashboard</p>
                  <h3>System control room</h3>
                </div>
                <button type="button" className="ghost-button" onClick={loadAll}>Refresh</button>
              </div>

              <div className="admin-layout">
                <div className="insight-card">
                  <span>Top student</span>
                  <strong>{topStudents[0]?.student_name ?? "No records yet"}</strong>
                </div>
                <div className="insight-card">
                  <span>Average score</span>
                  <strong>{Number(stats.average_score || 0).toFixed(1)}</strong>
                </div>
                <div className="insight-card">
                  <span>Current records</span>
                  <strong>{visibleResults.length}</strong>
                </div>
              </div>
            </article>

            <article className="screen-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Bulk Upload</p>
                  <h3>Import CSV</h3>
                </div>
              </div>
                <form className="stack-form" onSubmit={uploadCsv}>
                  <label className="field">
                    <span>Select file</span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
                    />
                  </label>
                  <button type="submit" className="upload-button" disabled={uploading}>
                    {uploading ? "Uploading..." : "Upload results"}
                  </button>
                  <p className="muted">Supports `.csv`, `.xlsx`, and `.xls` files.</p>
                </form>
            </article>

            <article className="screen-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Result Records</p>
                  <h3>Latest entries</h3>
                </div>
              </div>
              <div className="tile-list">
                {visibleResults.slice(0, 6).map((item) => (
                  <ResultTile key={item.id} result={item} onSelect={setSelected} />
                ))}
              </div>
            </article>
          </section>
        ) : null}

        {role === "lecturer" ? (
          <section className="screen-grid lecturer-screen">
            <article className="screen-panel large">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Lecturer Dashboard</p>
                  <h3>Enter and process result</h3>
                </div>
              </div>

              <form className="result-form" onSubmit={submitResult}>
                <div className="form-grid">
                  {Object.entries(form).map(([key, value]) => (
                    <label className="field" key={key}>
                      <span>{key.replaceAll("_", " ")}</span>
                      <input
                        value={value}
                        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                      />
                    </label>
                  ))}
                </div>
                <button type="submit" className="cta-button" disabled={loading}>
                  {loading ? "Processing..." : "Process result"}
                </button>
              </form>
            </article>

            <article className="screen-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Guide</p>
                  <h3>How the scoring works</h3>
                </div>
              </div>
              <div className="note-stack">
                <div className="note-card">CA score plus exam score gives the final total.</div>
                <div className="note-card">Grade is mapped from the official score band.</div>
                <div className="note-card">GPA is calculated from the stored course result.</div>
              </div>
            </article>

            <article className="screen-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Result Table</p>
                  <h3>Recent entries</h3>
                </div>
              </div>
              <div className="tile-list">
                {visibleResults.slice(0, 5).map((item) => (
                  <ResultTile key={item.id} result={item} onSelect={setSelected} />
                ))}
              </div>
            </article>
          </section>
        ) : null}

        {role === "student" ? (
          <section className="screen-grid student-screen">
            <article className="screen-panel large">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Student Dashboard</p>
                  <h3>Check your academic standing</h3>
                </div>
              </div>
              <form className="stack-form" onSubmit={searchStudent}>
                <label className="field">
                  <span>Student ID</span>
                  <input value={studentLookup} onChange={(event) => setStudentLookup(event.target.value)} placeholder="RES/2024/001" />
                </label>
                <button type="submit" className="primary-button">View my result</button>
              </form>

              {studentSummary ? (
                <div className="student-card">
                  <div className="student-head">
                    <div>
                      <strong>{studentSummary.student_name}</strong>
                      <p>{studentSummary.department} | Level {studentSummary.level}</p>
                    </div>
                    <span className="big-pill">{studentSummary.student_id}</span>
                  </div>
                  <div className="metric-grid compact">
                    <Metric label="CGPA" value={studentSummary.cgpa.toFixed(2)} note="Cumulative grade point average" />
                    <Metric label="Semester GPA" value={studentSummary.semester_gpa.toFixed(2)} note="Current semester" />
                    <Metric label="Courses" value={studentSummary.result_count} note="All recorded results" />
                    <Metric label="Passed / Failed" value={`${studentSummary.pass_count} / ${studentSummary.fail_count}`} note="Current status" />
                  </div>
                </div>
              ) : null}
            </article>

            <article className="screen-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Recent Results</p>
                  <h3>Class records</h3>
                </div>
              </div>
              <div className="tile-list">
                {visibleResults.slice(0, 6).map((item) => (
                  <ResultTile key={item.id} result={item} onSelect={setSelected} />
                ))}
              </div>
            </article>
          </section>
        ) : null}

        {role === "result" ? (
          <section className="screen-grid result-screen">
            <article className="screen-panel result-slip">
              <div className="result-slip-top">
                <div>
                  <p className="eyebrow">Student Result Page</p>
                  <h3>Result slip lookup</h3>
                </div>
                <form className="inline-search" onSubmit={searchStudent}>
                  <input value={studentLookup} onChange={(event) => setStudentLookup(event.target.value)} placeholder="Search by student ID" />
                  <button type="submit" className="ghost-button">Find</button>
                </form>
              </div>

              {studentSummary ? (
                <div className="slip-card">
                  <div className="slip-header">
                    <div>
                      <strong>{studentSummary.student_name}</strong>
                      <p>{studentSummary.student_id}</p>
                    </div>
                    <div className="slip-badge">CGPA {studentSummary.cgpa.toFixed(2)}</div>
                  </div>

                  <div className="slip-grid">
                    <div><span>Department</span><strong>{studentSummary.department}</strong></div>
                    <div><span>Level</span><strong>{studentSummary.level}</strong></div>
                    <div><span>Result Count</span><strong>{studentSummary.result_count}</strong></div>
                    <div><span>Pass / Fail</span><strong>{studentSummary.pass_count} / {studentSummary.fail_count}</strong></div>
                    <div><span>Semester GPA</span><strong>{studentSummary.semester_gpa.toFixed(2)}</strong></div>
                    <div><span>Standing</span><strong>{getResultLabel(studentSummary.cgpa >= 4 ? "B" : studentSummary.cgpa >= 3 ? "C" : "F")}</strong></div>
                  </div>
                </div>
              ) : (
                <div className="empty-state">Enter a student ID to generate the result page.</div>
              )}
            </article>

            <article className="screen-panel">
              <div className="panel-head">
                <div>
                  <p className="eyebrow">Recent Records</p>
                  <h3>Result table</h3>
                </div>
              </div>
              <div className="tile-list">
                {visibleResults.slice(0, 8).map((item) => (
                  <ResultTile key={item.id} result={item} onSelect={setSelected} />
                ))}
              </div>
            </article>
          </section>
        ) : null}
      </main>

      {selected ? (
        <div className="record-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="record-modal" onClick={(event) => event.stopPropagation()}>
            <div className="record-modal-header">
              <div>
                <p className="eyebrow">Result Details</p>
                <h3>{selected.student_name}</h3>
              </div>
              <button type="button" className="record-modal-close" onClick={() => setSelected(null)}>Close</button>
            </div>

            <div className="detail-grid">
              {[
                ["Student ID", selected.student_id],
                ["Course", selected.course_code],
                ["Title", selected.course_title],
                ["CA", selected.ca_score],
                ["Exam", selected.exam_score],
                ["Total", selected.total_score],
                ["Grade", selected.grade],
                ["Grade Label", getResultLabel(selected.grade)],
                ["Remark", selected.remark],
                ["Session", selected.session],
                ["Semester", selected.semester],
                ["Created At", selected.created_at],
              ].map(([label, value]) => (
                <div className="detail-card" key={label}>
                  <span>{label}</span>
                  <strong>{String(value)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
