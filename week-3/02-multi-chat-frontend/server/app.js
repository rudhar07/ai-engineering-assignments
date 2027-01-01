import express from "express";
import cors from "cors";
import { createTutorRouter } from "./routes/tutor.js";
import { createMapMemory } from "./memory/mapMemory.js";

// The model and memory are passed in so tests can use a fake model
// and a fresh Map without touching the network.
export function createApp({
  model,
  memory = createMapMemory(),
  trace = false,
  clientOrigin = "http://localhost:5173",
} = {}) {
  if (!model || typeof model.invoke !== "function") {
    throw new Error("createApp needs a model with an invoke(messages) method");
  }

  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/", (req, res) => {
    res.json({ message: "Tutor API is running", memory: memory.kind });
  });

  app.use("/api/tutor", createTutorRouter({ model, memory, trace }));

  app.use((req, res) => res.status(404).json({ error: "Route not found" }));

  // Malformed JSON bodies end up here.
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed" || err.status === 400) {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    console.error("Server error:", err.name);
    res.status(500).json({ error: "Server error" });
  });

  return app;
}
