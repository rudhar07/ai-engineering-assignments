# 04 - AI University Helpdesk Agent

Express backend with a LangChain agent that answers student questions using one custom tool, `get_university_information`, over the fictional university data. No Tavily, all university facts come from the tool.

## Setup

```bash
cd week-1/04-university-helpdesk
npm install
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Model id, e.g. `gemini-3.5-flash-lite` |
| `PORT` | Optional, defaults to 3004 |

## Run

```bash
npm start
npm run dev
npm test      # offline, real createAgent loop with a scripted fake model
```

## Project layout

```
src/
  data.js         starter data (fictional)
  lookup.js       plain JS lookup: normalise topic, aliases, not-found result
  tools.js        get_university_information tool (tool() + Zod schema, logs each call)
  agent.js        system prompt + buildHelpdeskAgent({ model })
  extract.js      final AI message extraction
  chatService.js  agent.invoke + empty answer check
  validate.js     prompt validation
  llm.js          ChatGoogle from env
  app.js          createApp({ agent })
  server.js       loads .env and listens
test/
  scriptedModel.js  fake chat model that replays AIMessages
  tools.test.js     lookup + tool unit tests
  app.test.js       endpoint tests through the real agent loop
  chatGoogle.test.js real ChatGoogle + createAgent with a stubbed fetch (no network)
```

## Tool

| Name | Input | Output |
| --- | --- | --- |
| `get_university_information` | `{ "topic": string }` (trimmed, 1 to 50 chars) | `{"found":true,"topic":"fees","information":"..."}` or `{"found":false,"topic":"hostel wifi","message":"...","availableTopics":[...]}` |

Topic matching is case-insensitive, ignores punctuation and extra spaces and accepts a few aliases (`exams` -> `examination`, `late submission` -> `assignments`, `library hours` -> `library`). It also accepts paraphrases the model may send: the input matches when it contains a topic name or alias as whole words (`attendance policy`, `scholarship eligibility`, `fee payment deadline`, `end-term examination`), or when an input of 4+ letters is part of an alias (`end term`). The longest matching term wins. Unrelated input (`hostel wifi`, `canteen menu`) still returns the not-found result. Aliases only point at existing records.

The system prompt names the available topics but does not contain any of the policy text, so the agent has to call the tool. Changing `data.js` changes the answers without touching the prompt.

## Endpoint

### `POST /helpdesk/chat`

Body: `{"prompt": "<non-empty string, max 1000 chars>"}`

```bash
curl -s -X POST http://localhost:3004/helpdesk/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"What happens if my attendance is 70%?"}'
```

Example response (200, wording will vary):

```json
{"response":"The university requires at least 75% attendance. Your attendance of 70% is below that requirement, so please contact academic administration for guidance."}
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
- Validates the prompt before calling the agent.
- Stores the policies and does the lookup in plain JavaScript. The tool returns a clear not-found result for unknown topics.
- Validates tool arguments with Zod (non-empty string topic).
- Logs every tool execution to the terminal.
- Returns only the final AI message text. Tool calls and tool results are never sent to the client.

LLM (agent):
- Picks which topic(s) to look up from the student's wording, including paraphrases, and calls the tool once per topic.
- Applies the retrieved rule to the student's situation (70% vs 75%, 9 PM vs opening hours).
- Says information is unavailable when the tool finds nothing, and does not turn scholarship eligibility into a guarantee.

## Test plan

Automated (`npm test`): 20 tests. Tool tests cover existing/unknown topics, case and alias handling, paraphrases such as `attendance policy` or `end-term examination`, unrelated input still being not-found, invalid argument types rejected by Zod, logging, and that the prompt does not leak the policies. Endpoint tests run the real agent loop with a scripted model: single lookup, two lookups in one turn, not-found, 400 cases, malformed JSON and two 502 cases. They also check that no tool traffic appears in the response body. `chatGoogle.test.js` builds the real `ChatGoogle` model with a dummy key, runs `createAgent` with `fetch` stubbed, and checks the request that would go to Gemini contains the tool declaration and no `exclusiveMinimum`/`exclusiveMaximum`.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

Terminal logs during a live run look like:

```
[tool] get_university_information topic="examination" -> found "examination"
[tool] get_university_information topic="fees" -> found "fees"
```

Live acceptance tests (run with a real key; screenshots and terminal logs to be added after running):

```bash
# 1. Library at 9 PM -> yes, open 8 AM to 10 PM
curl -s -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Can I enter the library at 9 PM?"}'

# 2. Fees -> December 5
curl -s -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"When must I pay fees?"}'

# 3. 70% attendance -> below 75%
curl -s -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Is 70% attendance enough?"}'

# 4. Two topics -> both looked up
curl -s -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"When are exams and fees due?"}'

# 5. Missing info -> unavailable
curl -s -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"What is the hostel Wi-Fi password?"}'

# 6. Scholarship with 9.2 CGPA -> eligible to apply, not guaranteed
curl -s -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Am I guaranteed a scholarship with 9.2 CGPA?"}'
```

Screenshots: to be added in `screenshots/` after running the commands above with a real key.
