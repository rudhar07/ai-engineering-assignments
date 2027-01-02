# Week 1 - SDK, LangChain, Tavily and Custom Tools

Six separate Express backends. Each folder has its own `package.json`, `.env.example`, README and tests.

| # | Assignment | Main concept | Endpoint | Port | Tests |
| --- | --- | --- | --- | --- | ---: |
| 01 | [Customer Support Assistant](01-customer-support/README.md) | Gemini SDK (`@google/genai`) | `POST /support/reply` | 3001 | 14 |
| 02 | [Interview Feedback System](02-interview-evaluator/README.md) | LangChain `llm.invoke()` | `POST /interview/evaluate` | 3002 | 13 |
| 03 | [Career Research Assistant](03-career-research/README.md) | `createAgent` + Tavily | `POST /career/analyze` | 3003 | 20 |
| 04 | [University Helpdesk Agent](04-university-helpdesk/README.md) | One custom tool | `POST /helpdesk/chat` | 3004 | 20 |
| 05 | [Smart Expense Assistant](05-expense-assistant/README.md) | Four custom tools (+ bonus add_expense) | `POST /expenses/chat` | 3005 | 21 |
| 06 | [Shopping Advisor](06-shopping-advisor/README.md) | Custom tools + Tavily (+ bonus bundle tool) | `POST /shopping/chat` | 3006 | 24 |

## Running one

```bash
cd week-1/04-university-helpdesk
npm install
cp .env.example .env    # add GEMINI_API_KEY, GEMINI_MODEL (and TAVILY_API_KEY for 03 and 06)
npm test                # runs offline, no keys needed
npm start
```

## How they are structured

- `src/app.js` exports `createApp(...)` and never calls `listen()`. `src/server.js` loads `.env`, builds the real Gemini model / agent and starts the server. This keeps the app testable.
- The model (01, 02) or agent (03 to 06) is passed into `createApp`, so the tests use a fake one.
- For the agent assignments the tests build the real `createAgent` with a small scripted chat model (`test/scriptedModel.js`). The real tools run, their logs are checked, and the tests confirm that tool calls and tool results never appear in the HTTP response.
- Every endpoint validates input first (400), returns 502 when the model fails or gives an empty answer, and returns `{"response": "..."}` on success.
- Business logic (policy lookup, expense maths, catalogue filters) is plain JavaScript with its own unit tests.

## Common stack

Node.js (ES modules), Express 5, dotenv, `@google/genai`, `langchain` (`createAgent`, `tool`), `@langchain/google`, `@langchain/tavily`, Zod. Tests use `node:test` and supertest.

## Live testing

The automated tests do not call Gemini or Tavily. Each folder has `docs/test-output.txt` with the full `npm test` output (offline tests with a fake model, not live Gemini responses). Each assignment README lists the exact curl commands for the live acceptance tests. Screenshots of responses and terminal logs showing tool execution are to be added after running those commands with real keys.
