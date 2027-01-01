import "dotenv/config";
import { createApp } from "./app.js";
import { createChatModel, createTavily } from "./llm.js";
import { buildShoppingAgent } from "./agent.js";

const agent = buildShoppingAgent({ model: createChatModel(), tavily: createTavily() });
console.log("Shopping agent ready, model:", process.env.GEMINI_MODEL);

const app = createApp({ agent });
const PORT = process.env.PORT || 3006;

app.listen(PORT, () => {
  console.log(`Shopping advisor listening on http://localhost:${PORT}`);
});
