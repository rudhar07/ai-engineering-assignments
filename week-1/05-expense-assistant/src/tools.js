import { tool } from "langchain";
import * as z from "zod";
import {
  getTotalExpenses,
  getCategoryExpenses,
  getExpenseBreakdown,
  getBudgetStatus,
} from "./expenses.js";

function logTool(name, input, output) {
  console.log(`[tool] ${name} input=${JSON.stringify(input)} -> ${JSON.stringify(output)}`);
}

// min(0.01) instead of positive(): Gemini rejects the exclusiveMinimum keyword that positive() produces.
const amount = z.number().finite().min(0.01).max(10_000_000);

// Tools read from the store each time, so they always see current data.
export function createExpenseTools(store) {
  const totalTool = tool(
    async (input) => {
      const out = getTotalExpenses(store.list());
      logTool("get_total_expenses", input, out);
      return JSON.stringify(out);
    },
    {
      name: "get_total_expenses",
      description: "Get the total amount spent this month (INR) across all categories.",
      schema: z.object({}),
    }
  );

  const categoryTool = tool(
    async (input) => {
      const out = getCategoryExpenses(store.list(), input.category);
      logTool("get_category_expenses", input, out);
      return JSON.stringify(out);
    },
    {
      name: "get_category_expenses",
      description: "Get the total spent (INR) in one category, e.g. food or travel. Reports when a category has no records.",
      schema: z.object({
        category: z.string().trim().min(1).max(40).describe("Expense category name, e.g. 'food'"),
      }),
    }
  );

  const breakdownTool = tool(
    async (input) => {
      const out = getExpenseBreakdown(store.list());
      logTool("get_expense_breakdown", input, out);
      return JSON.stringify(out);
    },
    {
      name: "get_expense_breakdown",
      description:
        "Get spending grouped by category (total, count, share of spending), sorted from highest to lowest, plus the highest category. Use for 'where am I spending most' and for saving suggestions.",
      schema: z.object({}),
    }
  );

  const budgetTool = tool(
    async (input) => {
      const out = getBudgetStatus(store.list(), store.budget, input.proposedAmount);
      logTool("get_budget_status", input, out);
      return JSON.stringify(out);
    },
    {
      name: "get_budget_status",
      description:
        "Get the monthly budget, total spent and remaining balance (INR). Pass proposedAmount to check whether a planned purchase fits and by how much it would exceed the budget.",
      schema: z.object({
        proposedAmount: amount.optional().describe("Optional planned extra spend in INR"),
      }),
    }
  );

  // Bonus. The permission check is in code: the request must carry allowChanges: true,
  // which the app passes in as config.configurable.allowChanges. The model cannot set it.
  const addTool = tool(
    async (input, config) => {
      if (config?.configurable?.allowChanges !== true) {
        const out = {
          added: false,
          reason: "Not authorized. The user must send allowChanges: true with the request to record expenses.",
        };
        logTool("add_expense", input, out);
        return JSON.stringify(out);
      }
      const entry = store.add(input);
      const out = { added: true, expense: entry, newTotal: getTotalExpenses(store.list()).total, note: "Stored in memory only, resets on server restart." };
      logTool("add_expense", input, out);
      return JSON.stringify(out);
    },
    {
      name: "add_expense",
      description: "Record a new expense. Only use when the user explicitly asks to add or record an expense.",
      schema: z.object({
        category: z.string().trim().min(1).max(40).describe("Expense category, e.g. 'food'"),
        amount: amount.describe("Positive amount in INR"),
      }),
    }
  );

  return [totalTool, categoryTool, breakdownTool, budgetTool, addTool];
}
