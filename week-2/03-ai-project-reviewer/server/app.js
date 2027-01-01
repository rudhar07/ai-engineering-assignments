import express from "express";
import cors from "cors";
import rubrics from "./routes/rubrics.js";
import submissions from "./routes/submissions.js";
import reviews from "./routes/reviews.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5175" }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/", (req, res) => res.json({ message: "Project reviewer API is running" }));
  app.use("/api/rubrics", rubrics);
  app.use("/api/submissions", submissions);
  app.use("/api/reviews", reviews);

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
