import React, { useState } from "react";
import { api } from "../services/api.js";

const sampleCriteria = `Functionality: Required endpoints exist and behave as described.
Validation: Bad input is rejected before it reaches the database.
Error handling: Errors return clear messages and correct status codes.
Code organization: Routes, controllers and models are separated and readable.`;

// "Name: description" per line -> [{ name, description }]
function parseCriteria(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf(":");
      return i === -1
        ? { name: line, description: "" }
        : { name: line.slice(0, i).trim(), description: line.slice(i + 1).trim() };
    });
}

export default function Rubrics({ rubrics, onSaved }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState(sampleCriteria);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api("/rubrics", "POST", {
        title,
        assignmentInstructions: instructions,
        criteria: parseCriteria(criteria),
      });
      setTitle("");
      setInstructions("");
      await onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Rubrics</h1>
      <section className="panel">
        <h2>New rubric</h2>
        <form onSubmit={submit}>
          <label>
            Title
            <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Assignment instructions
            <textarea required maxLength={5000} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </label>
          <label>
            Criteria (one per line, "Name: description")
            <textarea required value={criteria} onChange={(e) => setCriteria(e.target.value)} />
          </label>
          {error && <div role="alert" className="error">{error}</div>}
          <button disabled={saving}>{saving ? "Saving..." : "Save rubric"}</button>
        </form>
      </section>
      <div className="cards">
        {rubrics.map((r) => (
          <article key={r._id}>
            <h2>{r.title}</h2>
            <p>{r.assignmentInstructions}</p>
            <ul>
              {r.criteria.map((c) => (
                <li key={c.name}>
                  <strong>{c.name}</strong>: {c.description}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      {!rubrics.length && <p>No rubrics yet.</p>}
    </>
  );
}
