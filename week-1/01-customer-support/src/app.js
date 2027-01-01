import express from "express";
import { validateSupportRequest } from "./validate.js";
import { draftSupportReply, UpstreamError } from "./supportService.js";

export function createApp({ ai, model }) {
  const app = express();
  app.use(express.json());

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/support/reply", async (req, res) => {
    const { errors, value } = validateSupportRequest(req.body);
    if (errors) {
      return res.status(400).json({ error: "Invalid request", details: errors });
    }

    try {
      const response = await draftSupportReply({ ai, model }, value);
      return res.json({ response });
    } catch (error) {
      if (error instanceof UpstreamError) {
        console.error(error.message);
        return res.status(502).json({ error: "AI service failed to generate a reply" });
      }
      throw error;
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Malformed JSON bodies end up here as a 400 from express.json().
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    console.error("Unexpected error:", err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
