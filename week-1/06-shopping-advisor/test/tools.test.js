import { test } from "node:test";
import assert from "node:assert/strict";
import { searchProductTool, filterProductsTool, checkStockTool, bundleTool } from "../src/tools.js";

test("each custom tool returns JSON and logs its execution", async (t) => {
  const log = t.mock.method(console, "log", () => {});

  assert.equal(JSON.parse(await searchProductTool.invoke({ productName: "MacBook Air" })).product.priceINR, 90000);
  assert.equal(JSON.parse(await filterProductsTool.invoke({ category: "laptop", maxPrice: 60000 })).count, 3);
  assert.equal(JSON.parse(await checkStockTool.invoke({ productName: "Dell Inspiron" })).available, false);
  const bundle = JSON.parse(await bundleTool.invoke({ items: [{ productName: "Logitech Mouse" }] }));
  assert.equal(bundle.totalINR, 1500); // quantity defaults to 1

  const lines = log.mock.calls.map((c) => c.arguments[0]);
  assert.equal(lines.length, 4);
  assert.match(lines[0], /^\[tool\] search_product input=\{"productName":"MacBook Air"\}/);
  assert.match(lines[2], /^\[tool\] check_stock/);
});

test("Zod rejects invalid tool arguments", async () => {
  await assert.rejects(() => searchProductTool.invoke({ productName: "" }));
  await assert.rejects(() => filterProductsTool.invoke({ category: "laptop", maxPrice: -1 }));
  await assert.rejects(() => filterProductsTool.invoke({ category: "laptop", maxPrice: "60000" }));
  await assert.rejects(() => filterProductsTool.invoke({ category: "laptop", minRamGB: 0 }));
  await assert.rejects(() => filterProductsTool.invoke({ maxPrice: 100 }));
  await assert.rejects(() => checkStockTool.invoke({ productName: 4 }));
  await assert.rejects(() => bundleTool.invoke({ items: [] }));
  await assert.rejects(() => bundleTool.invoke({ items: [{ productName: "Logitech Mouse", quantity: 0 }] }));
});

import { createSearchTool } from "../src/search.js";

test("Tavily wrapper logs queries and reports failures instead of throwing", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const ok = createSearchTool({ invoke: async () => ({ results: [{ title: "t", url: "https://a.example", content: "c" }] }) });
  const broken = createSearchTool({ invoke: async () => ({ error: "Unauthorized" }) });

  assert.equal(JSON.parse(await ok.invoke({ query: "vivobook price" })).status, "ok");
  assert.equal(JSON.parse(await broken.invoke({ query: "vivobook price" })).status, "failed");
  assert.match(log.mock.calls[0].arguments[0], /tavily_search called with query: "vivobook price"/);
});

import { toJsonSchema } from "@langchain/core/utils/json_schema";

test("tool schemas avoid keywords Gemini rejects (exclusiveMinimum/Maximum)", () => {
  for (const t of [searchProductTool, filterProductsTool, checkStockTool, bundleTool]) {
    const json = JSON.stringify(toJsonSchema(t.schema));
    assert.ok(!/exclusiveM(in|ax)imum/.test(json), t.name);
  }
});
