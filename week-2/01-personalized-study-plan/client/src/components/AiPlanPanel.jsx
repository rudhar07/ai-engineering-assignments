import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";

// Preview -> (edit) -> confirm. Only "Save this plan" writes to the database.
export default function AiPlanPanel({ goals, onSaved }) {
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("idle"); // idle | generating | saving
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // A preview belongs to one goal. Drop it when the selection changes.
  useEffect(() => {
    setPreview(null);
    setDraft("");
    setError("");
    setMessage("");
  }, [goalId]);

  async function generate() {
    setStatus("generating");
    setError("");
    setMessage("");
    try {
      const data = await api("/plans/preview", "POST", { goalId });
      setPreview(data);
      setDraft(data.generatedPlan);
    } catch (e) {
      setError(e.message);
    } finally {
      setStatus("idle");
    }
  }

  async function confirm() {
    setStatus("saving");
    setError("");
    try {
      await api("/plans/confirm", "POST", {
        goalId,
        goalVersion: preview.goalVersion,
        generatedPlan: draft,
      });
      setPreview(null);
      setDraft("");
      setMessage("Plan saved.");
      await onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setStatus("idle");
    }
  }

  const working = status !== "idle";

  return (
    <section className="panel">
      <h2>Generate a plan with AI</h2>
      <p>The plan is only a preview until you save it. You can edit the text before saving.</p>
      <label>
        Study goal
        <select value={goalId} onChange={(e) => setGoalId(e.target.value)} disabled={working}>
          <option value="">Select a goal</option>
          {goals.map((g) => (
            <option key={g._id} value={g._id}>
              {g.subject} (due {g.deadline.slice(0, 10)})
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button type="button" disabled={!goalId || working} onClick={generate}>
          {status === "generating" ? "Generating..." : preview ? "Regenerate" : "Preview plan"}
        </button>
      </div>

      {error && <div role="alert" className="error">{error}</div>}
      {message && <p className="success">{message}</p>}

      {preview && (
        <div className="preview">
          <p>
            <strong>{preview.days}</strong> day(s), <strong>{preview.availableHours}</strong> hours in total
          </p>
          <label>
            Draft plan (editable)
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={50000} />
          </label>
          <div className="actions">
            <button type="button" disabled={working || !draft.trim()} onClick={confirm}>
              {status === "saving" ? "Saving..." : "Save this plan"}
            </button>
            <button type="button" className="secondary" disabled={working} onClick={() => setPreview(null)}>
              Discard
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
