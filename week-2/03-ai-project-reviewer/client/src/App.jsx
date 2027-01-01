import React, { useEffect, useState } from "react";
import { api } from "./services/api.js";
import Rubrics from "./pages/Rubrics.jsx";
import Submissions from "./pages/Submissions.jsx";
import Reviews from "./pages/Reviews.jsx";

const PAGES = ["Reviews", "Submissions", "Rubrics"];

export default function App() {
  const [page, setPage] = useState("Reviews");
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const [r, s] = await Promise.all([api("/rubrics"), api("/submissions")]);
      setRubrics(r);
      setSubmissions(s);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          Review <span>Desk</span>
        </div>
        <small>INSTRUCTOR DASHBOARD</small>
        <nav>
          {PAGES.map((p) => (
            <button key={p} className={page === p ? "active" : ""} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
        <footer>Week 2 · Assignment 03</footer>
      </aside>
      <main>
        {error && <div role="alert" className="error">{error}</div>}
        {page === "Rubrics" && <Rubrics rubrics={rubrics} onSaved={load} />}
        {page === "Submissions" && <Submissions rubrics={rubrics} submissions={submissions} onSaved={load} />}
        {page === "Reviews" && <Reviews submissions={submissions} onChanged={load} />}
      </main>
    </div>
  );
}
