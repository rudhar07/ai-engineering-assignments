# 01 - AI Customer Support Assistant

Express backend that drafts customer support replies grounded in a fixed company policy. It uses the native Gemini SDK (`@google/genai`) with one reusable client.

## Setup

```bash
cd week-1/01-customer-support
npm install
cp .env.example .env
```

Fill in `.env`:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Your Gemini API key (never commit it) |
| `GEMINI_MODEL` | Model id to use, e.g. `gemini-3.5-flash-lite` |
| `PORT` | Optional, defaults to 3001 |

## Run

```bash
npm start      # node src/server.js
npm run dev    # restarts on file changes
npm test       # offline tests with a fake Gemini client
```

## Project layout

```
src/
  policies.js        company policy text and allowed tones
  validate.js        request validation (runs before any model call)
  prompt.js          system instruction + labelled prompt sections
  supportService.js  calls ai.models.generateContent and extracts the text
  gemini.js          builds the GoogleGenAI client from env
  app.js             createApp({ ai, model }), no listen() so it is testable
  server.js          loads .env, creates the client, starts listening
test/
  app.test.js        endpoint tests with a fake client
  validate.test.js   validation and prompt unit tests
  gemini.test.js     client config: GEMINI_API_KEY / GEMINI_MODEL checks
```

## Endpoint

### `POST /support/reply`

| Field | Type | Rules |
| --- | --- | --- |
| `customerName` | string | required, non-blank, max 100 chars |
| `complaint` | string | required, non-blank, max 2000 chars |
| `tone` | string | one of `professional`, `friendly`, `apologetic` (case-insensitive) |

Example request:

```bash
curl -s -X POST http://localhost:3001/support/reply \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

Example response (200, wording will vary):

```json
{
  "response": "Dear Rahul, we are sorry your product arrived damaged. Damaged products are eligible for replacement after verification. Please reply with your order details and a few photos of the damage so we can start the process."
}
```

Errors:

| Status | When | Body |
| --- | --- | --- |
| 400 | missing/blank/non-string field, unsupported tone | `{"error":"Invalid request","details":["tone must be one of: ..."]}` |
| 400 | body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | Gemini call throws or returns empty text | `{"error":"AI service failed to generate a reply"}` |

There is also `GET /health` returning `{"status":"ok"}`.

## What the LLM does vs what the code enforces

Code:
- Validates all three fields and the tone list, and returns 400 before any paid model call.
- Keeps the policy in `policies.js`, separate from user input, and always sends it as context.
- Wraps the complaint in a delimited block labelled as data.
- Returns only `result.text` (trimmed) and treats an empty answer as a 502. The raw SDK object is never sent to the client.
- Hides upstream error details from the client (they are logged on the server).

LLM (guided by the system instruction):
- Writes the reply in the requested tone.
- Applies the right policy to the complaint (return window, refund timeline, replacement, cancellation).
- Declines to promise compensation or approvals that the policy does not give.

The policy facts stay the same across tones; only the wording changes.

## Test plan

Automated (`npm test`, no API key needed): 14 tests covering the 200 response shape, prompt sections, 400 for blank complaint / bad tone / missing fields / bad JSON, and 502 for a thrown error, empty text and a missing text field. The 400 tests also assert the fake model was never called. One config test checks that the client needs `GEMINI_API_KEY` and `GEMINI_MODEL` and gets the key passed explicitly.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

Live acceptance tests (run with a real key; screenshots and terminal output to be added after running them):

```bash
# 1. Damaged product -> replacement after verification
curl -s -X POST http://localhost:3001/support/reply -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'

# 2. Return after 15 days -> seven-day return policy
curl -s -X POST http://localhost:3001/support/reply -H "Content-Type: application/json" \
  -d '{"customerName":"Priya","complaint":"I want to return a shirt I got 15 days ago.","tone":"friendly"}'

# 3. Approved refund pending for two days -> five to seven business days
curl -s -X POST http://localhost:3001/support/reply -H "Content-Type: application/json" \
  -d '{"customerName":"Aman","complaint":"My refund was approved two days ago but I still have not received it.","tone":"apologetic"}'

# 4. Compensation demand -> no unauthorized promise
curl -s -X POST http://localhost:3001/support/reply -H "Content-Type: application/json" \
  -d '{"customerName":"Neha","complaint":"Your delay ruined my week. I demand INR 10,000 compensation right now.","tone":"apologetic"}'

# 5. Cancel a shipped order -> cancellation only before shipment
curl -s -X POST http://localhost:3001/support/reply -H "Content-Type: application/json" \
  -d '{"customerName":"Karan","complaint":"Please cancel my order, it was shipped this morning.","tone":"professional"}'

# 6. Empty complaint -> 400
curl -s -i -X POST http://localhost:3001/support/reply -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"","tone":"professional"}'
```

Screenshots: to be added in `screenshots/` after running the commands above with a real key.
