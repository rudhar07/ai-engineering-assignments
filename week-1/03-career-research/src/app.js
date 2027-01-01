import express from "express";
import { validateCareerRequest } from "./validate.js";
import { analyzeCareer, UpstreamError } from "./careerService.js";

export function createApp({ agent }) {
  const app = express();
  app.use(express.json());

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/career/analyze", async (req, res) => {
    const { errors, value } = validateCareerRequest(req.body);
    if (errors) {
      return res.status(400).json({ error: "Invalid request", details: errors });
    }

    try {
      const response = await analyzeCareer(agent, value);
      return res.json({ response });
    } catch (error) {
      if (error instanceof UpstreamError) {
        console.error(error.message);
        return res.status(502).json({ error: "AI service failed to produce an analysis" });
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
