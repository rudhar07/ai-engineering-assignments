import "dotenv/config";
import { createApp } from "./app.js";
import { createGeminiModel } from "./llm.js";
import { createMemory } from "./memory/index.js";

const mode = process.env.MEMORY_MODE || "map";
const port = Number(process.env.PORT) || 5001;

const app = createApp({
  model: createGeminiModel(),
  memory: createMemory(mode),
  trace: process.env.TRACE_MODEL_INPUT === "true",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
});

app.listen(port, () => {
  console.log(`Tutor API on http://localhost:${port} (memory: ${mode})`);
});
