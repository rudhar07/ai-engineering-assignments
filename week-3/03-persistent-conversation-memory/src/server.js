import "dotenv/config";
import { createApp } from "./app.js";
import { createGeminiModel } from "./llm.js";
import { connectDB } from "./db.js";

const port = Number(process.env.PORT) || 5003;

try {
  const model = createGeminiModel();
  const connection = await connectDB(process.env.MONGO_URI);
  console.log("MongoDB connected:", connection.name);

  const app = createApp({
    model,
    trace: process.env.TRACE_MODEL_INPUT === "true",
    clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  });

  app.listen(port, () => console.log(`Tutor API on http://localhost:${port} (memory: mongodb)`));
} catch (err) {
  console.error("Startup failed:", err.message);
  process.exit(1);
}
