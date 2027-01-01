import "dotenv/config";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";

const port = process.env.PORT || 8008;

try {
  await connectDB();
  createApp().listen(port, () => console.log("API listening on", port));
} catch (err) {
  console.error("Database startup failed:", err.message);
  process.exit(1);
}
