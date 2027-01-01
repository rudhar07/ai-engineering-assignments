import React, { useState } from "react";
import { api } from "../services/api.js";

const empty = { rubricId: "", projectName: "", summary: "", codeExcerpt: "" };

export default function Submissions({ rubrics, submissions, onSaved }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api("/submissions", "POST", form);
      setForm(empty);
      await onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Submissions</h1>
      <section className="panel">
        <h2>Add a synthetic submission</h2>
        <form onSubmit={submit}>
          <div className="formgrid">
            <label>
              Rubric
              <select required value={form.rubricId} onChange={(e) => set("rubricId", e.target.value)}>
                <option value="">Select a rubric</option>
                {rubrics.map((r) => (
                  <option key={r._id} value={r._id}>{r.title}</option>
                ))}
              </select>
            </label>
            <label>
              Project name
              <input required maxLength={120} value={form.projectName} onChange={(e) => set("projectName", e.target.value)} />
            </label>
          </div>
          <label>
            Summary
            <textarea required maxLength={4000} value={form.summary} onChange={(e) => set("summary", e.target.value)} />
          </label>
          <label>
            Code excerpt (optional)
            <textarea maxLength={8000} value={form.codeExcerpt} onChange={(e) => set("codeExcerpt", e.target.value)} />
          </label>
          {error && <div role="alert" className="error">{error}</div>}
          <button disabled={saving}>{saving ? "Saving..." : "Save submission"}</button>
        </form>
      </section>
      {submissions.map((s) => (
        <div className="line" key={s._id}>
          <strong>{s.projectName}</strong>
          <span>{s.rubricId?.title} · <span className={"tag " + (s.status === "reviewed" ? "approved" : "draft")}>{s.status}</span></span>
        </div>
      ))}
      {!submissions.length && <p>No submissions yet.</p>}
    </>
  );
}
