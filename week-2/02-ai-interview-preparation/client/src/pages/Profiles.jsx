import React, { useState } from "react";
import { api } from "../services/api.js";

const empty = { role: "", experienceLevel: "Beginner", topics: "" };

export default function Profiles({ profiles, onCreated }) {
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
      await api("/profiles", "POST", {
        ...form,
        topics: form.topics.split(",").map((t) => t.trim()).filter(Boolean),
      });
      setForm(empty);
      await onCreated();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Interview profiles</h1>
      <section className="panel">
        <h2>New profile</h2>
        <form onSubmit={submit}>
          <div className="formgrid">
            <label>
              Role
              <input required maxLength={100} value={form.role} onChange={(e) => set("role", e.target.value)} placeholder="Frontend Developer" />
            </label>
            <label>
              Experience level
              <select value={form.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)}>
                {["Beginner", "Intermediate", "Advanced"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Topics (comma separated)
              <input required value={form.topics} onChange={(e) => set("topics", e.target.value)} placeholder="JavaScript, React, browser APIs" />
            </label>
          </div>
          {error && <div role="alert" className="error">{error}</div>}
          <button disabled={saving}>{saving ? "Saving..." : "Create profile"}</button>
        </form>
      </section>
      <div className="cards">
        {profiles.map((p) => (
          <article key={p._id}>
            <span className="tag">{p.experienceLevel}</span>
            <h2>{p.role}</h2>
            <p>{p.topics.join(", ")}</p>
          </article>
        ))}
      </div>
      {!profiles.length && <p>No profiles yet.</p>}
    </>
  );
}
