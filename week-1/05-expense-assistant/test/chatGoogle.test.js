import { test } from "node:test";
import assert from "node:assert/strict";
import { ChatGoogle } from "@langchain/google";
import { createChatModel } from "../src/llm.js";
import { buildExpenseAgent } from "../src/agent.js";
import { createExpenseStore } from "../src/expenses.js";
import { starterExpenses, monthlyBudget } from "../src/data.js";

// Checks the real ChatGoogle wiring without calling Gemini: fetch is stubbed,
// so the test sees the exact request body that would be sent, and no key is needed.
test("createChatModel returns ChatGoogle configured from env", () => {
  assert.throws(() => createChatModel({ GEMINI_MODEL: "m" }), /GEMINI_API_KEY/);
  assert.throws(() => createChatModel({ GEMINI_API_KEY: "k" }), /GEMINI_MODEL/);
  const model = createChatModel({ GEMINI_API_KEY: "dummy-key", GEMINI_MODEL: "gemini-3.5-flash-lite" });
  assert.ok(model instanceof ChatGoogle);
  assert.equal(model.apiKey, "dummy-key");
});

test("createAgent + ChatGoogle.bindTools sends the real tools without exclusiveMinimum/Maximum", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (request) => {
    requests.push({ url: request.url, body: JSON.parse(await request.text()) });
    const reply = { candidates: [{ content: { role: "model", parts: [{ text: "stub reply" }] }, finishReason: "STOP" }] };
    return new Response(JSON.stringify(reply), { status: 200, headers: { "content-type": "application/json" } });
  });

  const model = createChatModel({ GEMINI_API_KEY: "dummy-key", GEMINI_MODEL: "gemini-3.5-flash-lite" });
  assert.equal(typeof model.bindTools, "function");
  const agent = buildExpenseAgent({ model, store: createExpenseStore(starterExpenses, monthlyBudget) });
  const result = await agent.invoke({ messages: [{ role: "user", content: "hello" }] });
  assert.equal(result.messages.at(-1).content, "stub reply");

  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /gemini-3\.5-flash-lite:generateContent/);
  const declarations = requests[0].body.tools.flatMap((tool) => tool.functionDeclarations ?? []);
  assert.deepEqual(declarations.map((d) => d.name).sort(), ["get_total_expenses", "get_category_expenses", "get_expense_breakdown", "get_budget_status", "add_expense"].sort());
  assert.ok(!/exclusiveM(in|ax)imum/.test(JSON.stringify(requests[0].body)));
});
