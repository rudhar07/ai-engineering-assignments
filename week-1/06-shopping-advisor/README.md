# 06 - AI Shopping Advisor and Market Comparison Agent

Express backend with one LangChain agent that combines store catalogue tools (written in JavaScript) with Tavily web search for external price comparisons. Includes the bonus bundle price tool.

## Setup

```bash
cd week-1/06-shopping-advisor
npm install
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Model id, e.g. `gemini-3.5-flash-lite` |
| `TAVILY_API_KEY` | Tavily search API key |
| `PORT` | Optional, defaults to 3006 |

## Run

```bash
npm start
npm run dev
npm test      # offline, real createAgent loop with a scripted fake model and fake Tavily
```

## Project layout

```
src/
  data.js         fictional catalogue (frozen)
  catalog.js      business logic: name lookup, filter, stock, bundle total, RAM parsing
  tools.js        search_product, filter_products, check_stock, calculate_bundle_price (tool() + Zod, logged)
  search.js       tavily_search wrapper (logging, compact results, failure handling) + URL helpers
  agent.js        system prompt + buildShoppingAgent({ model, tavily })
  extract.js      final AI message extraction
  chatService.js  agent.invoke, empty answer check, unverified link note
  validate.js     prompt validation
  llm.js          ChatGoogle and TavilySearch from env
  app.js          createApp({ agent })
  server.js       loads .env and listens
test/
  scriptedModel.js  fake chat model that replays AIMessages
  catalog.test.js   business rules
  tools.test.js     tool invoke, logging, Zod validation, Tavily wrapper
  app.test.js       endpoint tests through the real agent loop
  chatGoogle.test.js real ChatGoogle + createAgent with a stubbed fetch (no network)
```

## Tools

| Tool | Type | Input | What it returns |
| --- | --- | --- | --- |
| `search_product` | custom | `productName: string` | one product (store price, RAM, stock, inStock), or ambiguous matches, or not found with the store's product list |
| `filter_products` | custom | `category: string`, `maxPrice?: number >= 0` (inclusive), `minRamGB?: positive integer` | matching products sorted by price, each with `stock` and `inStock`, plus `inStockCount` |
| `check_stock` | custom | `productName: string` | `stock`, `available`, and a message ("Out of stock. Not available for immediate purchase.") |
| `calculate_bundle_price` | custom (bonus) | `items: [{ productName, quantity (1-20, default 1) }]`, `budget?: number` | line totals, `totalINR`, `allInStock`, `withinBudget`, `differenceINR` |
| `tavily_search` | external | `query: string` | `{ status, results: [{ title, url, snippet }] }` or `{ status: "failed" }` |

Business rule decisions:
- `maxPrice` is inclusive, so the Dell Inspiron at exactly INR 60,000 is included in "within 60,000".
- RAM strings like `"16GB"` are parsed to numbers. Products with no RAM field (accessories) never satisfy a RAM filter.
- The filter returns out-of-stock products with `inStock: false` so the agent can mention them honestly. The prompt forbids presenting them as purchasable.
- Name lookup is case-insensitive and accepts partial names. If more than one product matches (e.g. "book"), it returns the candidates instead of guessing.
- `laptops` and `accessory` are accepted as category aliases.

## Endpoint

### `POST /shopping/chat`

Body: `{"prompt": "<non-empty string, max 1000 chars>"}`

```bash
curl -s -X POST http://localhost:3006/shopping/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"}'
```

Example response (200, wording will vary):

```json
{"response":"The ASUS Vivobook has a store price of INR 55,000, 16GB RAM and is in stock, so it is the one to buy. The Dell Inspiron also meets the budget and RAM requirement but is currently out of stock."}
```

Errors:

| Status | When | Body |
| --- | --- | --- |
| 400 | missing/blank/non-string prompt | `{"error":"prompt must be a non-empty string"}` |
| 400 | prompt over 1000 characters | `{"error":"prompt must be at most 1000 characters"}` |
| 400 | body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | agent throws or ends without a final text answer | `{"error":"AI service failed to answer"}` |

## What the LLM does vs what the code enforces

Code:
- Category, budget and RAM filtering, stock status and bundle totals are computed in `catalog.js`.
- Zod validates every tool input (non-negative finite prices, positive integer RAM, quantities 1 to 20).
- Every tool, including Tavily, logs its execution in the terminal.
- Tavily failures come back to the agent as an explicit `failed` result.
- Only the final AI message text is returned. If the answer contains a link that did not come from `tavily_search` in that run, a note saying it could not be verified is appended.

LLM (agent):
- Decides which tools a question needs. Store questions use the catalogue tools, comparisons add `tavily_search`, general questions get a direct answer.
- Writes the recommendation, labels store prices vs online prices, cites the returned URLs, and says when an online listing may be a different configuration.

## Test plan

Automated (`npm test`): 24 tests. Catalogue tests cover exact/partial/ambiguous/unknown names, zero stock, the inclusive price boundary (60,000 vs 59,999), RAM filters on accessories, unknown category, bundle totals and no mutation. Tool tests cover outputs, logging, Zod rejections, the Tavily wrapper, and that no tool schema uses `exclusiveMinimum` (Gemini rejects it). Endpoint tests run the real agent loop: internal lookup with no web search, the recommendation filter, a comparison using both a store tool and Tavily, a fabricated link being flagged, a multi-step bundle request, a direct answer with no tool calls, 400 cases and two 502 cases. `chatGoogle.test.js` builds the real `ChatGoogle` model with a dummy key, runs `createAgent` with `fetch` stubbed, and checks the request that would go to Gemini contains all five tool declarations and no `exclusiveMinimum`/`exclusiveMaximum`.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

Terminal logs during a live run look like:

```
[tool] search_product input={"productName":"ASUS Vivobook"} -> {"found":true,"product":{"name":"ASUS Vivobook",...}}
[tool] tavily_search called with query: "ASUS Vivobook 16GB RAM price India"
[tool] tavily_search returned 5 results
```

Live acceptance tests (run with real keys; screenshots and terminal logs to be added after running):

```bash
# 1. Internal price -> INR 90,000
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Price of MacBook Air?"}'

# 2. Laptops up to INR 60,000 -> Lenovo, ASUS, Dell with stock
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Which laptops do you have under or equal to INR 60,000?"}'

# 3. Availability -> Dell Inspiron is out of stock
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Is Dell Inspiron available?"}'

# 4. Recommendation -> ASUS Vivobook
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Recommend an available 16GB laptop within INR 60,000"}'

# 5. Online comparison -> store tool + Tavily, model uncertainty disclosed
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Compare the ASUS Vivobook in your store with online prices"}'

# 6. Bundle within budget -> multiple lookups + bundle tool
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"I need a laptop and accessories within INR 60,000 total"}'

# 7. General question -> direct answer, no tools
curl -s -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"What is an operating system?"}'
```

Screenshots: to be added in `screenshots/` after running the commands above with real keys.
