import "dotenv/config";
import { createApp } from "./app.js";
import { createGeminiModel } from "./llm.js";
import { createMapMemory } from "./memory/mapMemory.js";

const port = Number(process.env.PORT) || 5002;

const app = createApp({
  model: createGeminiModel(),
  memory: createMapMemory(),
  trace: process.env.TRACE_MODEL_INPUT === "true",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
});

app.listen(port, () => {
  console.log(`Tutor API on http://localhost:${port} (memory: map)`);
});
