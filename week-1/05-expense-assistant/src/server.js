import "dotenv/config";
import { createApp } from "./app.js";
import { createChatModel } from "./llm.js";
import { buildExpenseAgent } from "./agent.js";
import { createExpenseStore } from "./expenses.js";
import { starterExpenses, monthlyBudget } from "./data.js";

const store = createExpenseStore(starterExpenses, monthlyBudget);
const agent = buildExpenseAgent({ model: createChatModel(), store });
console.log("Expense agent ready, model:", process.env.GEMINI_MODEL);

const app = createApp({ agent });
const PORT = process.env.PORT || 3005;

app.listen(PORT, () => {
  console.log(`Expense assistant listening on http://localhost:${PORT}`);
});
