import express from "express";
import { validateChatRequest } from "./validate.js";
import { askAgent, UpstreamError } from "./chatService.js";

export function createApp({ agent }) {
  const app = express();
  app.use(express.json());

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/expenses/chat", async (req, res) => {
    const { error, prompt, allowChanges } = validateChatRequest(req.body);
    if (error) return res.status(400).json({ error });

    try {
      const response = await askAgent(agent, prompt, { allowChanges });
      return res.json({ response });
    } catch (err) {
      if (err instanceof UpstreamError) {
        console.error(err.message);
        return res.status(502).json({ error: "AI service failed to answer" });
      }
      throw err;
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
