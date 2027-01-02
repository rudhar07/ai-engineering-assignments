# 05 - AI Smart Expense Assistant

Express backend with a LangChain agent that answers spending questions. All numbers come from four custom tools that do the maths in JavaScript. A bonus `add_expense` tool is included with an authorization check in code.

## Setup

```bash
cd week-1/05-expense-assistant
npm install
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Model id, e.g. `gemini-3.5-flash-lite` |
| `PORT` | Optional, defaults to 3005 |

## Run

```bash
npm start
npm run dev
npm test      # offline, real createAgent loop with a scripted fake model
```

## Project layout

```
src/
  data.js         starter expenses (frozen) and monthly budget
  expenses.js     business functions: total, category, breakdown, budget status, in-memory store
  tools.js        createExpenseTools(store): tool() + Zod wrappers, each logs its execution
  agent.js        system prompt + buildExpenseAgent({ model, store })
  extract.js      final AI message extraction
  chatService.js  agent.invoke (passes allowChanges as config) + empty answer check
  validate.js     request validation
  llm.js          ChatGoogle from env
  app.js          createApp({ agent })
  server.js       loads .env and listens
test/
  scriptedModel.js  fake chat model that replays AIMessages
  expenses.test.js  business logic against the reference table
  tools.test.js     tool invoke, logging, Zod validation, authorization
  app.test.js       endpoint tests through the real agent loop
  chatGoogle.test.js real ChatGoogle + createAgent with a stubbed fetch (no network)
```

## Tools

| Tool | Input | Output (JSON string) |
| --- | --- | --- |
| `get_total_expenses` | `{}` | `{"currency":"INR","total":13500,"count":10}` |
| `get_category_expenses` | `{ category: string }` | `{"found":true,"category":"food","total":2200,"count":3,...}` or `{"found":false,"category":"rent","message":"...","recordedCategories":[...]}` |
| `get_expense_breakdown` | `{}` | categories sorted by total with count and share %, plus `highest` (array, handles ties) |
| `get_budget_status` | `{ proposedAmount?: number }` | budget, totalSpent, remaining, percentUsed, overBudget, and `proposedPurchase` `{ remainingAfter, fitsInBudget, exceedsBudgetBy }` when an amount is given |
| `add_expense` (bonus) | `{ category: string, amount: positive finite number }` | `{"added":true,...}` or `{"added":false,"reason":"Not authorized..."}` |

I extended `get_budget_status` with an optional `proposedAmount` (the spec allows this) so "Can I spend another INR 8,000?" is answered by JavaScript: exceeds by INR 1,500.

### Bonus: add_expense

- Amount must be a positive finite number (Zod).
- Writing only happens if the HTTP request itself contains `"allowChanges": true`. The app passes this to the agent as `config.configurable.allowChanges`, and the tool checks it before writing. The model cannot turn this on by itself, and a prompt that says "I authorize you" is not enough.
- Data lives in an in-memory copy of the starter array. The starter array is frozen and never mutated. Everything resets when the server restarts.

## Endpoint

### `POST /expenses/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, non-blank, max 1000 chars |
| `allowChanges` | boolean | optional, default false; needed for `add_expense` to write |

```bash
curl -s -X POST http://localhost:3005/expenses/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Where am I spending the most money and how much budget is left?"}'
```

Example response (200, wording will vary, numbers come from the tools):

```json
{"response":"Shopping is your highest spending category at INR 5,500. You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500. Cutting back on shopping would free up the most money."}
```

Errors:

| Status | When | Body |
| --- | --- | --- |
| 400 | missing/blank/non-string prompt | `{"error":"prompt must be a non-empty string"}` |
| 400 | prompt over 1000 characters | `{"error":"prompt must be at most 1000 characters"}` |
| 400 | `allowChanges` present but not a boolean | `{"error":"allowChanges must be a boolean if provided"}` |
| 400 | body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | agent throws or ends without a final text answer | `{"error":"AI service failed to answer"}` |

## What the LLM does vs what the code enforces

Code:
- All totals, grouping, remaining balance and the proposed purchase difference are computed with `filter`/`reduce` in `expenses.js`.
- Unknown categories return a not-found result instead of 0.
- Zod validates every tool argument. Every tool logs its name, input and output.
- Write permission for `add_expense` is checked in the tool, based on the request, not on the prompt.
- Only the final AI message text is returned. Tool calls and results stay on the server.

LLM (agent):
- Chooses which tools to call (often more than one per question) and in what order.
- Turns the tool results into a short answer and gives saving suggestions based on the breakdown.

## Reference values (verified by `test/expenses.test.js`)

| Category | Amount (INR) |
| --- | ---: |
| Food | 2,200 |
| Travel | 1,800 |
| Shopping | 5,500 |
| Entertainment | 2,200 |
| Utilities | 1,800 |
| Total | 13,500 |
| Remaining budget | 6,500 |

## Test plan

Automated (`npm test`): 21 tests. Business logic tests check every reference value, the 8,000 purchase case, unknown category, empty data, exceeded budget and no mutation. Tool tests check outputs, logging, Zod rejections, the authorization rule, and that no tool schema uses `exclusiveMinimum` (Gemini rejects it, so amounts use `min(0.01)` instead of `positive()`). Endpoint tests run the real agent loop with a scripted model: a combined two-tool question, proposed purchase, unknown category, the bonus write with and without `allowChanges`, 400 cases and two 502 cases. `chatGoogle.test.js` builds the real `ChatGoogle` model with a dummy key, runs `createAgent` with `fetch` stubbed, and checks the request that would go to Gemini contains all five tool declarations and no `exclusiveMinimum`/`exclusiveMaximum`.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

Terminal logs during a live run look like:

```
[tool] get_expense_breakdown input={} -> {"currency":"INR","total":13500,"categories":[...],"highest":["shopping"]}
[tool] get_budget_status input={} -> {"currency":"INR","budget":20000,"totalSpent":13500,"remaining":6500,...}
```

Live acceptance tests (run with a real key; screenshots and terminal logs to be added after running):

```bash
# 1. Total -> INR 13,500
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"How much have I spent?"}'

# 2. Food -> INR 2,200
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"How much did I spend on food?"}'

# 3. Highest category and remaining budget -> Shopping, INR 6,500
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Which category is highest and how much budget remains?"}'

# 4. Proposed purchase -> exceeds by INR 1,500
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Can I spend another INR 8,000?"}'

# 5. Suggestions grounded in the breakdown
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"How can I reduce expenses?"}'

# 6. Unknown category -> nothing recorded
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"How much did I spend on rent?"}'

# 7. Bonus: add an expense (only saved because allowChanges is true)
curl -s -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Add an expense of INR 300 for food","allowChanges":true}'
```

Screenshots: to be added in `screenshots/` after running the commands above with a real key.
