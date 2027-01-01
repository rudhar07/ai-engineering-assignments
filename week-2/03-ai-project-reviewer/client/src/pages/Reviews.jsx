import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";

function ReviewCard({ review, canApprove, onApproved }) {
  const [text, setText] = useState(review.draftFeedback);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function approve() {
    setSaving(true);
    setError("");
    try {
      await api(`/reviews/${review._id}/approve`, "PATCH", { finalFeedback: text });
      await onApproved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article>
      <span className={"tag " + review.status}>{review.status}</span>{" "}
      <small>{new Date(review.createdAt).toLocaleString()}</small>
      <h2>AI draft</h2>
      <p className="notes">{review.draftFeedback}</p>
      {review.status === "approved" ? (
        <>
          <h2>Released feedback</h2>
          <p className="notes">{review.finalFeedback}</p>
        </>
      ) : (
        <>
          <label>
            Edit before approving
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={20000} />
          </label>
          {error && <div role="alert" className="error">{error}</div>}
          <button disabled={saving || !text.trim() || !canApprove} onClick={approve}>
            {saving ? "Approving..." : "Approve and release"}
          </button>
          {!canApprove && <p>Another review for this submission is already approved.</p>}
        </>
      )}
    </article>
  );
}

export default function Reviews({ submissions, onChanged }) {
  const [submissionId, setSubmissionId] = useState("");
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const selected = submissions.find((s) => s._id === submissionId);
  const hasApproved = reviews.some((r) => r.status === "approved");

  async function loadReviews(id = submissionId) {
    if (!id) return setReviews([]);
    setLoading(true);
    try {
      setReviews(await api(`/submissions/${id}/reviews`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setError("");
    loadReviews(submissionId);
  }, [submissionId]);

  async function generate() {
    setGenerating(true);
    setError("");
    try {
      await api(`/submissions/${submissionId}/reviews`, "POST");
      await loadReviews();
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  }

  async function afterApprove() {
    await Promise.all([loadReviews(), onChanged()]);
  }

  return (
    <>
      <h1>Reviews</h1>
      <section className="panel">
        <label>
          Submission
          <select value={submissionId} onChange={(e) => setSubmissionId(e.target.value)}>
            <option value="">Select a submission</option>
            {submissions.map((s) => (
              <option key={s._id} value={s._id}>
                {s.projectName} ({s.status})
              </option>
            ))}
          </select>
        </label>
        {selected && (
          <>
            <p className="notes"><strong>Summary:</strong> {selected.summary}</p>
            {selected.codeExcerpt ? <pre className="code">{selected.codeExcerpt}</pre> : <p>No code excerpt.</p>}
            <button disabled={generating} onClick={generate}>
              {generating ? "Generating draft..." : reviews.length ? "Generate another draft" : "Generate AI draft"}
            </button>
            <p>Drafts are never shown to students. Only approved text is released.</p>
          </>
        )}
      </section>
      {error && <div role="alert" className="error">{error}</div>}
      {loading && <p role="status">Loading reviews...</p>}
      <div className="cards">
        {reviews.map((r) => (
          <ReviewCard key={r._id} review={r} canApprove={!hasApproved} onApproved={afterApprove} />
        ))}
      </div>
      {selected && !loading && !reviews.length && <p>No reviews yet for this submission.</p>}
    </>
  );
}
