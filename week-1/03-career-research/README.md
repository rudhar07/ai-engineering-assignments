# 03 - AI Career Research Assistant

Express backend with a LangChain agent (`createAgent`) that researches current job requirements through Tavily, compares them with a student's skills and returns a roadmap.

## Setup

```bash
cd week-1/03-career-research
npm install
cp .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | Model id, e.g. `gemini-3.5-flash-lite` |
| `TAVILY_API_KEY` | Tavily search API key |
| `PORT` | Optional, defaults to 3003 |

## Run

```bash
npm start
npm run dev
npm test      # offline: real createAgent loop with a scripted fake model and fake Tavily
```

## Project layout

```
src/
  validate.js       request validation
  search.js         Tavily wrapper tool (logging, compact results, failure handling) + URL helpers
  agent.js          system prompt, user message builder, buildCareerAgent({ model, tavily })
  extract.js        final AI message extraction
  careerService.js  runs the agent and adds evidence notes
  llm.js            ChatGoogle and TavilySearch from env
  app.js            createApp({ agent })
  server.js         loads .env and listens
test/
  scriptedModel.js  fake chat model that replays AIMessages (used by the tests)
  app.test.js       endpoint tests
  units.test.js     validation, extraction, search tool and system prompt tests
  chatGoogle.test.js real ChatGoogle + createAgent with a stubbed fetch (no network)
```

## Endpoint

### `POST /career/analyze`

| Field | Type | Rules |
| --- | --- | --- |
| `targetRole` | string | required, non-blank |
| `currentSkills` | string[] | required array, may be empty (the system prompt tells the agent an empty array means a complete beginner); each entry a non-blank string |
| `experienceLevel` | string | required, non-blank |
| `location` | string | required, non-blank |
| `weeksAvailable` | integer | optional bonus, 1 to 12, default 4 |

Example request:

```bash
curl -s -X POST http://localhost:3003/career/analyze \
  -H "Content-Type: application/json" \
  -d '{"targetRole":"Backend Developer","currentSkills":["JavaScript","Node.js","Express","MongoDB"],"experienceLevel":"Fresher","location":"India"}'
```

Example response shape (200). The content depends on live search results:

```json
{
  "response": "1. Current market requirements (from search)\n...\n2. Your existing strengths\n...\n3. Skill gaps and priorities\n...\n4. Learning roadmap (week by week)\nWeek 1: ...\n5. Project recommendations\n...\n6. Sources\nhttps://..."
}
```

Errors:

| Status | When | Body |
| --- | --- | --- |
| 400 | missing/blank fields, `currentSkills` not an array of strings, bad `weeksAvailable` | `{"error":"Invalid request","details":[...]}` |
| 400 | body is not valid JSON | `{"error":"Request body must be valid JSON"}` |
| 502 | agent throws, or the run ends without a final text answer | `{"error":"AI service failed to produce an analysis"}` |

## What the LLM does vs what the code enforces

Code:
- Validates the profile before the agent runs and passes it as a JSON data block.
- Wraps Tavily in a `tavily_search` tool that logs every query and result count to the terminal, trims results to title/url/snippet, and returns an explicit `failed` status when Tavily errors or finds nothing.
- Returns only the last AI message text. Tool calls and tool results never reach the client, and a run that ends on a tool call is a 502.
- After the run it checks the trace and appends a note if no search happened, if every search failed, or if the answer contains a URL that was not in the search results.
- Caps the agent loop with `recursionLimit: 15`.

LLM (agent):
- Decides what to search for (role, level, location) and how many searches to run.
- Picks out repeated requirements, compares them with the student's skills, writes the roadmap and project ideas, and lists sources.

## Test plan

Automated (`npm test`): 20 tests. The endpoint tests run the real `createAgent` loop with a scripted model, so the real tool wrapper executes. They cover the 200 shape, that tool traffic is hidden, tool logging, the profile and `weeksAvailable` reaching the agent, search failure disclosure, no-search disclosure, flagged unknown links, 400 cases and three 502 cases. A unit test checks the system prompt says an empty `currentSkills` array means a complete beginner. `chatGoogle.test.js` builds the real `ChatGoogle` model with a dummy key, runs `createAgent` with `fetch` stubbed, and checks the request that would go to Gemini contains the tool declaration and no `exclusiveMinimum`/`exclusiveMaximum`.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

Terminal logs during a live run look like:

```
[tool] tavily_search called with query: "backend developer fresher job requirements India"
[tool] tavily_search returned 5 results
```

Live acceptance tests (run with real keys; screenshots and terminal logs to be added after running):

```bash
# 1. Frontend role with React skills
curl -s -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" \
  -d '{"targetRole":"Frontend Developer","currentSkills":["HTML","CSS","React"],"experienceLevel":"Fresher","location":"India"}'

# 2. Backend role with Node.js skills
curl -s -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" \
  -d '{"targetRole":"Backend Developer","currentSkills":["JavaScript","Node.js","Express","MongoDB"],"experienceLevel":"Fresher","location":"India"}'

# 3. AI Engineer with no AI skills
curl -s -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" \
  -d '{"targetRole":"AI Engineer","currentSkills":[],"experienceLevel":"Fresher","location":"Bengaluru"}'

# 4. Different location, with the bonus weeksAvailable
curl -s -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" \
  -d '{"targetRole":"Backend Developer","currentSkills":["Python","Django"],"experienceLevel":"Junior","location":"Berlin, Germany","weeksAvailable":6}'

# 5. Search failure: start the server with an invalid TAVILY_API_KEY, then
curl -s -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" \
  -d '{"targetRole":"Data Analyst","currentSkills":["Excel"],"experienceLevel":"Fresher","location":"India"}'

# 6. Missing target role -> 400
curl -s -i -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" \
  -d '{"currentSkills":["React"],"experienceLevel":"Fresher","location":"India"}'
```

Screenshots: to be added in `screenshots/` after running the commands above with real keys.
