import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { AIMessage } from "@langchain/core/messages";
import { createApp } from "../src/app.js";
import { buildExpenseAgent } from "../src/agent.js";
import { createExpenseStore } from "../src/expenses.js";
import { starterExpenses, monthlyBudget } from "../src/data.js";
import { ScriptedChatModel } from "./scriptedModel.js";

function calls(...list) {
  return new AIMessage({
    content: "",
    tool_calls: list.map(([name, args], i) => ({ id: `call_${i}`, name, args })),
  });
}

function appWith(replies) {
  const store = createExpenseStore(starterExpenses, monthlyBudget);
  const model = new ScriptedChatModel(replies);
  return { app: createApp({ agent: buildExpenseAgent({ model, store }) }), model, store };
}

function toolResults(model, turn) {
  return model.seen[turn].filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));
}

test("200: combined question uses two tools and returns only the final text", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const answer = "Shopping is your highest category at INR 5,500. You have spent INR 13,500 of INR 20,000, leaving INR 6,500.";
  const { app, model } = appWith([calls(["get_expense_breakdown", {}], ["get_budget_status", {}]), new AIMessage(answer)]);

  const res = await request(app)
    .post("/expenses/chat")
    .send({ prompt: "Where am I spending the most money and how much budget is left?" });

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { response: answer });
  const [breakdown, budget] = toolResults(model, 1);
  assert.deepEqual(breakdown.highest, ["shopping"]);
  assert.equal(budget.remaining, 6500);
  assert.equal(log.mock.calls.length, 2);
  assert.ok(!JSON.stringify(res.body).includes("get_budget_status"));
});

test("200: proposed purchase is calculated by the tool, not the model", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app, model } = appWith([
    calls(["get_budget_status", { proposedAmount: 8000 }]),
    new AIMessage("An extra INR 8,000 would exceed your budget by INR 1,500."),
  ]);

  const res = await request(app).post("/expenses/chat").send({ prompt: "Can I spend another INR 8,000?" });

  assert.equal(res.status, 200);
  assert.equal(toolResults(model, 1)[0].proposedPurchase.exceedsBudgetBy, 1500);
});

test("200: unknown category comes back as not found", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app, model } = appWith([
    calls(["get_category_expenses", { category: "rent" }]),
    new AIMessage("There are no rent expenses recorded this month."),
  ]);

  const res = await request(app).post("/expenses/chat").send({ prompt: "How much did I spend on rent?" });

  assert.equal(res.status, 200);
  assert.equal(toolResults(model, 1)[0].found, false);
});

test("bonus: add_expense only writes when the request has allowChanges: true", async (t) => {
  t.mock.method(console, "log", () => {});
  const denied = appWith([calls(["add_expense", { category: "food", amount: 500 }]), new AIMessage("Not saved.")]);
  await request(denied.app).post("/expenses/chat").send({ prompt: "Add INR 500 for food" });
  assert.equal(denied.store.list().length, 10);

  const allowed = appWith([calls(["add_expense", { category: "food", amount: 500 }]), new AIMessage("Saved.")]);
  const res = await request(allowed.app).post("/expenses/chat").send({ prompt: "Add INR 500 for food", allowChanges: true });
  assert.equal(res.status, 200);
  assert.equal(allowed.store.list().length, 11);
});

test("400: invalid prompts and allowChanges types never reach the agent", async () => {
  const app = createApp({ agent: { invoke: async () => assert.fail("agent should not run") } });
  for (const body of [{}, { prompt: "  " }, { prompt: ["x"] }, { prompt: "ok", allowChanges: "yes" }]) {
    const res = await request(app).post("/expenses/chat").send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("502: agent throws", async () => {
  const app = createApp({ agent: { invoke: async () => { throw new Error("timeout"); } } });
  const res = await request(app).post("/expenses/chat").send({ prompt: "How much have I spent?" });
  assert.equal(res.status, 502);
  assert.deepEqual(res.body, { error: "AI service failed to answer" });
});

test("502: empty final answer", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app } = appWith([calls(["get_total_expenses", {}]), new AIMessage("  ")]);
  const res = await request(app).post("/expenses/chat").send({ prompt: "How much have I spent?" });
  assert.equal(res.status, 502);
});
