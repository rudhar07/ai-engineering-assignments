import "dotenv/config";
import { createApp } from "./app.js";
import { createChatModel, createTavily } from "./llm.js";
import { buildCareerAgent } from "./agent.js";

const agent = buildCareerAgent({ model: createChatModel(), tavily: createTavily() });
console.log("Career research agent ready, model:", process.env.GEMINI_MODEL);

const app = createApp({ agent });
const PORT = process.env.PORT || 3003;

app.listen(PORT, () => {
  console.log(`Career research assistant listening on http://localhost:${PORT}`);
});
