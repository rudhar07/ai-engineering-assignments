import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { ProfileSelect } from "../components.jsx";

export default function Practice({ profiles }) {
  const [profileId, setProfileId] = useState("");
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setQuestions("");
    setReview(null);
    setError("");
  }, [profileId]);

  async function generate() {
    setLoading("generate");
    setError("");
    try {
      const set = await api("/practice/generate", "POST", { profileId, questionCount: Number(count) });
      setQuestions(set.questionsText);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading("");
    }
  }

  async function submitAnswer(e) {
    e.preventDefault();
    setLoading("review");
    setError("");
    setReview(null);
    try {
      setReview(await api("/practice/review", "POST", { profileId, question, answer, rubric }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading("");
    }
  }

  return (
    <>
      <h1>Practice</h1>
      <section className="panel">
        <h2>1. Generate questions</h2>
        <div className="formgrid">
          <ProfileSelect profiles={profiles} value={profileId} onChange={setProfileId} disabled={!!loading} />
          <label>
            Number of questions (1 to 10)
            <input type="number" min="1" max="10" value={count} onChange={(e) => setCount(e.target.value)} />
          </label>
        </div>
        <button disabled={!profileId || !!loading} onClick={generate}>
          {loading === "generate" ? "Generating..." : "Generate question set"}
        </button>
        {questions && <p className="notes preview">{questions}</p>}
      </section>

      <section className="panel">
        <h2>2. Answer a question</h2>
        <form onSubmit={submitAnswer}>
          <label>
            Question
            <input required maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Copy a question from the set above" />
          </label>
          <label>
            Your answer
            <textarea required maxLength={5000} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </label>
          <label>
            Rubric
            <select value={rubric} onChange={(e) => setRubric(e.target.value)}>
              <option value="conceptual">Conceptual</option>
              <option value="coding">Coding</option>
            </select>
          </label>
          <button disabled={!profileId || !!loading}>
            {loading === "review" ? "Evaluating..." : "Get feedback"}
          </button>
        </form>
      </section>

      {error && <div role="alert" className="error">{error}</div>}
      {review && (
        <section className="panel">
          <h2>Feedback (saved)</h2>
          <p className="notes">{review.feedback}</p>
        </section>
      )}
    </>
  );
}
