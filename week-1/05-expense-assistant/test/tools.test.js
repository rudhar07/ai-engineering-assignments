import { test } from "node:test";
import assert from "node:assert/strict";
import { starterExpenses, monthlyBudget } from "../src/data.js";
import { createExpenseStore } from "../src/expenses.js";
import { createExpenseTools } from "../src/tools.js";

function toolsByName() {
  const store = createExpenseStore(starterExpenses, monthlyBudget);
  return { store, tools: Object.fromEntries(createExpenseTools(store).map((t) => [t.name, t])) };
}

test("four required tools plus the bonus add_expense are registered with distinct names", () => {
  const { tools } = toolsByName();
  assert.deepEqual(Object.keys(tools), [
    "get_total_expenses",
    "get_category_expenses",
    "get_expense_breakdown",
    "get_budget_status",
    "add_expense",
  ]);
});

test("each tool returns JSON from the business functions and logs its execution", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const { tools } = toolsByName();

  assert.equal(JSON.parse(await tools.get_total_expenses.invoke({})).total, 13500);
  assert.equal(JSON.parse(await tools.get_category_expenses.invoke({ category: "food" })).total, 2200);
  assert.deepEqual(JSON.parse(await tools.get_expense_breakdown.invoke({})).highest, ["shopping"]);
  const budget = JSON.parse(await tools.get_budget_status.invoke({ proposedAmount: 8000 }));
  assert.equal(budget.proposedPurchase.exceedsBudgetBy, 1500);

  const lines = log.mock.calls.map((c) => c.arguments[0]);
  assert.equal(lines.length, 4);
  assert.match(lines[1], /^\[tool\] get_category_expenses input=\{"category":"food"\}/);
});

test("Zod rejects bad tool arguments", async () => {
  const { tools } = toolsByName();
  await assert.rejects(() => tools.get_category_expenses.invoke({ category: 5 }));
  await assert.rejects(() => tools.get_category_expenses.invoke({ category: "  " }));
  await assert.rejects(() => tools.get_budget_status.invoke({ proposedAmount: -10 }));
  await assert.rejects(() => tools.add_expense.invoke({ category: "food", amount: 0 }));
  await assert.rejects(() => tools.add_expense.invoke({ category: "food", amount: Infinity }));
});

test("add_expense refuses to write without explicit authorization", async (t) => {
  t.mock.method(console, "log", () => {});
  const { store, tools } = toolsByName();

  const denied = JSON.parse(await tools.add_expense.invoke({ category: "food", amount: 300 }));
  assert.equal(denied.added, false);
  assert.equal(store.list().length, 10);

  const allowed = JSON.parse(
    await tools.add_expense.invoke({ category: "food", amount: 300 }, { configurable: { allowChanges: true } })
  );
  assert.equal(allowed.added, true);
  assert.equal(allowed.newTotal, 13800);
});

import { toJsonSchema } from "@langchain/core/utils/json_schema";

test("tool schemas avoid keywords Gemini rejects (exclusiveMinimum/Maximum)", () => {
  const { tools } = toolsByName();
  for (const t of Object.values(tools)) {
    const json = JSON.stringify(toJsonSchema(t.schema));
    assert.ok(!/exclusiveM(in|ax)imum/.test(json), t.name);
  }
});
