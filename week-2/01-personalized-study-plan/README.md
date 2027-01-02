# Assignment 01: Personalized AI Study Plan Generator

Extension of the class StudyPilot app. A student picks a saved study goal, previews an AI study plan, optionally edits it, and saves it only when they are happy with it. Preview and regenerate never write to MongoDB.

Stack: React + Vite client, Express 5 server, Mongoose, `@langchain/google` (Gemini).

## Folder structure

```
server/
  app.js                 Express app (routes + error handler), no DB connection here
  index.js               connects to MongoDB and starts the server
  config/db.js           Mongoose connection
  config/model.js        Gemini chat model built from env variables
  prompts/PlanGenerationPrompt.js   system prompt + dynamic user prompt
  services/llm.service.js           invokeText(system, user), swappable model
  services/planner.service.js       generateStudyPlan(goal, days, hours)
  controllers/ai.js      preview + confirm handlers
  controllers/goals.js, controllers/plans.js   CRUD from StudyPilot
  models/StudyGoal.js, models/StudyPlan.js     StudyPilot models
  routes/                goals + plans routers
  utils/planDates.js     inclusive UTC day count and 1..30 day rule
  scripts/seed.js        seeds the synthetic React goal
  tests/                 node:test + supertest + mongodb-memory-server
client/
  src/components/AiPlanPanel.jsx    preview / regenerate / edit / save UI
  src/pages/Plans.jsx    Plans page (AI panel + manual plans)
  src/pages/Goals.jsx, Dashboard.jsx
```

The StudyPilot Assistant (chat) page was left out because this assignment is only about plans.

## Setup and run

Needs Node 20+ and a MongoDB database (local or Atlas).

```bash
cd server
cp .env.example .env      # fill in MONGODB_URI and GEMINI_API_KEY
npm install
npm run seed              # optional: React goal, deadline 4 days from today
npm run dev               # http://localhost:8006

cd ../client
npm install
npm run dev               # http://localhost:5173 (proxies /api to 8006)
```

Environment variables (`server/.env`):

| Name | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | model id, default `gemini-3.5-flash-lite` |
| `PORT`, `CLIENT_ORIGIN` | server port and allowed CORS origin |

## API contract

Existing StudyPilot routes are kept: `GET/POST /api/goals`, `PATCH/DELETE /api/goals/:id`, `GET/POST /api/plans`, `GET/PATCH/DELETE /api/plans/:id`. The old `POST /api/plans/generate` (generate and save in one step) was replaced by the two routes below.

### `POST /api/plans/preview`

Request:
```json
{ "goalId": "665f1c2e9b1e8a0012345678" }
```
200 response (nothing is saved):
```json
{
  "goalId": "665f1c2e9b1e8a0012345678",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2027-01-01T09:12:44.120Z",
  "generatedPlan": "Day 1: ..."
}
```
`goalVersion` is the goal's `updatedAt`.

### `POST /api/plans/confirm`

Request:
```json
{
  "goalId": "665f1c2e9b1e8a0012345678",
  "goalVersion": "2027-01-01T09:12:44.120Z",
  "generatedPlan": "Day 1: ... (text the student approved, possibly edited)"
}
```
201 response: the saved StudyPlan with `source: "ai"`, the same `goalId` and the submitted `generatedPlan`. The saved text is a student-approved, editable draft. The server does not check that it matches what the model produced, and the model is not called again.

### Errors

| Status | When |
| --- | --- |
| 400 | goalId missing or not an ObjectId, deadline already passed, plan longer than 30 days, missing/invalid goalVersion, blank plan text, plan text over 50,000 characters, malformed JSON |
| 404 | goal does not exist |
| 409 | goal was edited after the preview (`goalVersion` does not match `updatedAt`) |
| 502 | Gemini call failed or returned empty text |
| 500 | database or other server error |

All errors are `{ "error": "message" }`.

## What the model does vs what the code enforces

The model only writes the plan text: how to split topics across days, what to practise, when to revise.

Everything that must always be true is enforced in JavaScript or by MongoDB, not by the prompt:

- The goal is read from MongoDB by ID. Hours and deadline sent by the client are ignored.
- The number of days is calculated in `utils/planDates.js` (inclusive UTC calendar days, today and the deadline both count). Past deadlines and plans over 30 days are rejected before the model is called.
- The total budget (`days x hoursPerDay`) is calculated in code and passed into the prompt.
- Preview never writes to the database. Only confirm creates a StudyPlan.
- Confirm re-reads the goal, re-checks the dates, and compares `updatedAt` with `goalVersion` to catch stale previews (409).
- Blank text and the 50,000 character limit are checked in the controller and by the Mongoose schema.
- Empty model output is turned into a 502 in `llm.service.js`.

A prompt instruction like "do not go over 1.5 hours a day" is only a request. The model can still ignore it, so the student is shown the numbers and can edit the draft before saving. Hard rules (dates, limits, what gets saved) have to live in code because code is the only part that runs the same way every time.

## Tests

```bash
cd server
npm test
```

No API key or local MongoDB is needed. The tests use:

- `mongodb-memory-server` for a real, temporary MongoDB, so persistence is checked with real Mongoose queries. The first run downloads a MongoDB binary.
- A fake model injected with `setModel()` from `services/llm.service.js`. It records the messages it receives, so tests can check that the prompt was built from the DB record.

Result of the last run: 20 tests, 20 passed, 0 failed.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output from `server/`. These are offline tests with a fake model and an in-memory MongoDB; they are not live Gemini responses.

| Test | Covers |
| --- | --- |
| planDates unit tests (5) | 4 days ahead = 5 days, today = 1, yesterday = 0, month boundary, 30 day limit, 7.5 h budget |
| preview uses saved goal | 200, days 5, 7.5 h, goalVersion, prompt contains DB topics/hours/deadline, client-sent hours ignored, 0 plans in DB |
| deadline today | 1 day plan |
| past deadline / over 30 days | 400 and the fake model was never called |
| preview + regenerate | 2 model calls, still 0 StudyPlan documents |
| invalid / unknown ID | 400 / 404, no model call |
| empty model answer | 502 |
| provider error | 502, provider error text not leaked |
| database failure | 500 |
| confirm | 201, one saved plan with correct goalId, source ai, edited text kept, model not called again |
| goal edited after preview | 409, nothing saved |
| confirm validation | blank text, 50,001 chars, missing goalVersion, bad ID all 400 |
| confirm unknown goal | 404 |
| confirm re-checks dates | past deadline on confirm gives 400 |
| prompt tag fencing | a `</goal>` (or `<goal>`) inside subject or topics becomes `[tag removed]`, so the goal block has exactly one opening and one closing tag |

The client was checked with `npm run build` (compiles without errors).

## Manual test plan (with real keys)

Screenshots are to be added after running with a real Gemini key and MongoDB.

1. Seed or create the React goal (Hooks, Routing, Redux, deadline 4 days from today, 1.5 h/day, Beginner). Preview: expect 5 days, 7.5 hours, a Day 1 to Day 5 plan with practice and revision. Check the `studyplans` collection is still empty.
2. Click Regenerate: a new draft appears, still no document in `studyplans`.
3. Edit the draft and click Save this plan: one document with `source: "ai"` and the edited text.
4. Stale preview (409). The Plans page keeps the draft only while it is on screen, so switching to the Goals page in the same tab would discard it. Use two tabs, or curl:
   - Two tabs: in tab A open http://localhost:5173, go to Plans, select the React goal and click Preview; leave the draft on screen. Open a second tab B at http://localhost:5173, go to Goals, click Edit on the same goal, change Hours per day (for example 1.5 to 2) and click Save changes. Back in tab A (do not refresh), click Save this plan: expect the 409 message asking for a new preview, and no new document in `studyplans`.
   - curl (server on 8006, replace `<goalId>` with the goal's `_id` from `GET /api/goals`):
     ```bash
     curl -s -X POST http://localhost:8006/api/plans/preview -H "Content-Type: application/json" -d '{"goalId":"<goalId>"}'
     # copy goalVersion from the response, then change the goal so its updatedAt moves on:
     curl -s -X PATCH http://localhost:8006/api/goals/<goalId> -H "Content-Type: application/json" -d '{"hoursPerDay":2}'
     # confirm with the old goalVersion: expect HTTP 409
     curl -s -i -X POST http://localhost:8006/api/plans/confirm -H "Content-Type: application/json" \
       -d '{"goalId":"<goalId>","goalVersion":"<goalVersion from the preview>","generatedPlan":"Day 1: test"}'
     ```
5. Set a goal deadline to today: a one-day plan. Set it to yesterday or 40 days ahead: a 400 error, no draft.
6. Switch the selected goal while a draft is shown: the draft is cleared.
7. Stop MongoDB or use a wrong API key: the UI shows the 500 or 502 message.
8. Check by hand that daily time allocations in the generated plan stay near the hours per day.

## Limitations

- No authentication; meant for local use with synthetic data only.
- The bonus (duplicate confirm protection with an idempotency key) is not implemented. The Save button is disabled while saving and the draft is cleared after a successful save, which prevents normal double clicks but not repeated API calls.
- The server does not check the daily hours inside the generated text. The student is expected to review it before saving.
- Gemini was not called during development (no key available); all automated tests use a fake model.
