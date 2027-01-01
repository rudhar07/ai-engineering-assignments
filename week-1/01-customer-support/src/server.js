import "dotenv/config";
import { createApp } from "./app.js";
import { createGeminiClient } from "./gemini.js";

const { ai, model } = createGeminiClient();
console.log("Gemini client ready, model:", model);

const app = createApp({ ai, model });
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Customer support assistant listening on http://localhost:${PORT}`);
});
