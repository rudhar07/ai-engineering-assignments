import express from "express";
import cors from "cors";
import profiles from "./routes/profiles.js";
import practice from "./routes/practice.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5174" }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/", (req, res) => res.json({ message: "Interview prep API is running" }));
  app.use("/api/profiles", profiles);
  app.use("/api/practice", practice);

  app.use((req, res) => res.status(404).json({ error: "Route not found" }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
    if (err.status === 502) return res.status(502).json({ error: err.message });
    if (err.name === "ValidationError" || err.name === "CastError") {
      return res.status(400).json({ error: err.message });
    }
    console.error("Server error:", err.name, err.message);
    res.status(500).json({ error: "Server or database error" });
  });

  return app;
}
