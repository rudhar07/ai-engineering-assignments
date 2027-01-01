import "dotenv/config";
import { createApp } from "./app.js";
import { createChatModel } from "./llm.js";
import { buildHelpdeskAgent } from "./agent.js";

const agent = buildHelpdeskAgent({ model: createChatModel() });
console.log("Helpdesk agent ready, model:", process.env.GEMINI_MODEL);

const app = createApp({ agent });
const PORT = process.env.PORT || 3004;

app.listen(PORT, () => {
  console.log(`University helpdesk listening on http://localhost:${PORT}`);
});
