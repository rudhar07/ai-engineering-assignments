import express from "express";
import cors from "cors";
import { createTutorRouter } from "./routes/tutor.js";
import { createConversationsRouter } from "./routes/conversations.js";
import { mongoStore } from "./services/conversationStore.js";

// The store defaults to MongoDB. Tests pass a fake model, and sometimes a
// broken store, to check error handling.
export function createApp({
  model,
  store = mongoStore,
  trace = false,
  clientOrigin = "http://localhost:5173",
} = {}) {
  if (!model || typeof model.invoke !== "function") {
    throw new Error("createApp needs a model with an invoke(messages) method");
  }

  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/", (req, res) => res.json({ message: "Tutor API is running", memory: "mongodb" }));

  app.use("/api/tutor", createTutorRouter({ model, store, trace }));
  app.use("/api/conversations", createConversationsRouter({ store }));

  app.use((req, res) => res.status(404).json({ error: "Route not found" }));

  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed" || err.status === 400) {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    console.error("Server error:", err.name);
    res.status(500).json({ error: "Server error" });
  });

  return app;
}
