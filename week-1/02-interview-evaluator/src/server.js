import "dotenv/config";
import { createApp } from "./app.js";
import { createChatModel } from "./llm.js";

const llm = createChatModel();
console.log("LangChain Gemini model ready:", process.env.GEMINI_MODEL);

const app = createApp({ llm });
const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
  console.log(`Interview evaluator listening on http://localhost:${PORT}`);
});
