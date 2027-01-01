import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { createApp } from "../src/app.js";
import { buildShoppingAgent } from "../src/agent.js";
import { ScriptedChatModel } from "./scriptedModel.js";

function calls(...list) {
  return new AIMessage({
    content: "",
    tool_calls: list.map(([name, args], i) => ({ id: `call_${i}`, name, args })),
  });
}

function fakeTavily(response) {
  const queries = [];
  return {
    queries,
    invoke: async ({ query }) => {
      queries.push(query);
      if (response instanceof Error) throw response;
      return response;
    },
  };
}

const onlineResults = {
  results: [{ title: "ASUS Vivobook 15 price", url: "https://shop.example.com/asus-vivobook-15", content: "ASUS Vivobook 15, 16GB, INR 52,990" }],
};

function appWith(replies, tavily = fakeTavily(onlineResults)) {
  const model = new ScriptedChatModel(replies);
  return { app: createApp({ agent: buildShoppingAgent({ model, tavily }) }), model, tavily };
}

function toolResults(model, turn) {
  return model.seen[turn].filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));
}

test("200: internal price lookup uses the store tool and no web search", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const { app, model, tavily } = appWith([
    calls(["search_product", { productName: "MacBook Air" }]),
    new AIMessage("The MacBook Air has a store price of INR 90,000 and 3 units are in stock."),
  ]);

  const res = await request(app).post("/shopping/chat").send({ prompt: "Price of MacBook Air?" });

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { response: "The MacBook Air has a store price of INR 90,000 and 3 units are in stock." });
  assert.equal(toolResults(model, 1)[0].product.priceINR, 90000);
  assert.equal(tavily.queries.length, 0);
  assert.match(log.mock.calls[0].arguments[0], /\[tool\] search_product/);
  assert.ok(!JSON.stringify(res.body).includes("tool_calls"));
});

test("200: recommendation flow filters in JS and exposes stock to the model", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app, model } = appWith([
    calls(["filter_products", { category: "laptop", maxPrice: 60000, minRamGB: 16 }]),
    new AIMessage("The ASUS Vivobook (INR 55,000, 16GB) is in stock. The Dell Inspiron also fits but is out of stock."),
  ]);

  const res = await request(app)
    .post("/shopping/chat")
    .send({ prompt: "Recommend an available 16GB laptop within INR 60,000" });

  assert.equal(res.status, 200);
  const filtered = toolResults(model, 1)[0];
  assert.deepEqual(filtered.products.map((p) => [p.name, p.inStock]), [["ASUS Vivobook", true], ["Dell Inspiron", false]]);
});

test("200: comparison uses the store tool and Tavily, with real links kept", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const { app, tavily } = appWith([
    calls(["search_product", { productName: "ASUS Vivobook" }], ["tavily_search", { query: "ASUS Vivobook 16GB price India" }]),
    new AIMessage(
      "Store price: INR 55,000. Online price (from https://shop.example.com/asus-vivobook-15): INR 52,990 for a Vivobook 15, so the comparison is approximate."
    ),
  ]);

  const res = await request(app).post("/shopping/chat").send({ prompt: "Compare ASUS Vivobook with online prices" });

  assert.equal(res.status, 200);
  assert.deepEqual(tavily.queries, ["ASUS Vivobook 16GB price India"]);
  assert.ok(!res.body.response.includes("could not be verified"));
  const logged = log.mock.calls.map((c) => c.arguments[0]).join("\n");
  assert.match(logged, /\[tool\] search_product/);
  assert.match(logged, /\[tool\] tavily_search called/);
});

test("200: a link the search never returned is flagged", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app } = appWith([
    calls(["tavily_search", { query: "ASUS Vivobook price" }]),
    new AIMessage("Online it is INR 50,000 at https://fake-store.example.net/deal"),
  ]);

  const res = await request(app).post("/shopping/chat").send({ prompt: "Compare ASUS Vivobook online" });
  assert.match(res.body.response, /could not be verified: https:\/\/fake-store\.example\.net\/deal$/);
});

test("200: bundle request runs several lookups and the bundle calculator", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app, model } = appWith([
    calls(["filter_products", { category: "laptop", maxPrice: 60000 }], ["filter_products", { category: "accessories" }]),
    calls([
      "calculate_bundle_price",
      { items: [{ productName: "ASUS Vivobook", quantity: 1 }, { productName: "Logitech Mouse", quantity: 1 }], budget: 60000 },
    ]),
    new AIMessage("ASUS Vivobook plus Logitech Mouse costs INR 56,500, leaving INR 3,500 of your budget."),
  ]);

  const res = await request(app).post("/shopping/chat").send({ prompt: "Laptop and accessories within INR 60,000" });

  assert.equal(res.status, 200);
  const bundle = toolResults(model, 2).find((r) => r.totalINR !== undefined);
  assert.equal(bundle.totalINR, 56500);
  assert.equal(bundle.differenceINR, 3500);
});

test("200: general question is answered directly without tools", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const { app, tavily } = appWith([new AIMessage("An operating system manages hardware and runs programs.")]);

  const res = await request(app).post("/shopping/chat").send({ prompt: "What is an operating system?" });

  assert.equal(res.status, 200);
  assert.equal(log.mock.calls.length, 0);
  assert.equal(tavily.queries.length, 0);
});

test("400: invalid prompt never reaches the agent", async () => {
  const app = createApp({ agent: { invoke: async () => assert.fail("agent should not run") } });
  for (const body of [{}, { prompt: "" }, { prompt: "   " }, { prompt: { text: "hi" } }]) {
    const res = await request(app).post("/shopping/chat").send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("502: agent throws", async () => {
  const app = createApp({ agent: { invoke: async () => { throw new Error("rate limited"); } } });
  const res = await request(app).post("/shopping/chat").send({ prompt: "Is Dell Inspiron available?" });
  assert.equal(res.status, 502);
  assert.deepEqual(res.body, { error: "AI service failed to answer" });
});

test("502: run ending on a tool call is never returned to the client", async () => {
  const agent = {
    invoke: async () => ({ messages: [new HumanMessage("x"), calls(["check_stock", { productName: "Dell Inspiron" }])] }),
  };
  const res = await request(createApp({ agent })).post("/shopping/chat").send({ prompt: "Is Dell Inspiron available?" });
  assert.equal(res.status, 502);
  assert.ok(!JSON.stringify(res.body).includes("check_stock"));
});
