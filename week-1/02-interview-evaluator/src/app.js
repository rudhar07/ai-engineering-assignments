import express from "express";
import { validateEvaluationRequest } from "./validate.js";
import { evaluateAnswer, UpstreamError } from "./evaluator.js";

export function createApp({ llm }) {
  const app = express();
  app.use(express.json());

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/interview/evaluate", async (req, res) => {
    const { errors, value } = validateEvaluationRequest(req.body);
    if (errors) {
      return res.status(400).json({ error: "Invalid request", details: errors });
    }

    try {
      const response = await evaluateAnswer(llm, value);
      return res.json({ response });
    } catch (error) {
      if (error instanceof UpstreamError) {
        console.error(error.message);
        return res.status(502).json({ error: "AI service failed to evaluate the answer" });
      }
      throw error;
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    console.error("Unexpected error:", err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
