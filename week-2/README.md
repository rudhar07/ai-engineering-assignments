# Week 2: Integrating AI into MERN applications

| # | Assignment | Folder | Server port / client port |
| --- | --- | --- | --- |
| 01 | Personalized AI Study Plan Generator (StudyPilot extension) | [01-personalized-study-plan](01-personalized-study-plan/README.md) | 8006 / 5173 |
| 02 | AI Interview Preparation Workspace | [02-ai-interview-preparation](02-ai-interview-preparation/README.md) | 8007 / 5174 |
| 03 | AI Project Submission Review Dashboard | [03-ai-project-reviewer](03-ai-project-reviewer/README.md) | 8008 / 5175 |

Each folder has a `server/` (Express + Mongoose + LangChain Gemini) and a `client/` (React + Vite), its own `.env.example` and README with setup, API contracts, test plan and limitations.

## Common design

- `config/` holds the DB connection and the Gemini model setup. Prompts, services, controllers, models and routes are in separate folders, following the StudyPilot layout.
- `services/llm.service.js` wraps the model call. It returns only the trimmed text, turns provider errors and empty replies into HTTP 502, and has a `setModel()` function so tests can swap in a fake model.
- Business rules are checked before the model is called, and database records are saved only after a successful, non-empty model reply.
- `app.js` builds the Express app without connecting to the DB, so tests can import it directly.

## Running the tests

```bash
cd <assignment>/server
npm install
npm test
```

The tests use `node:test`, `supertest`, `mongodb-memory-server` (a real temporary MongoDB) and a fake model. No API key or local MongoDB is needed.

| Assignment | Tests | Result |
| --- | --- | --- |
| 01 | 20 | all passing |
| 02 | 15 | all passing |
| 03 | 12 | all passing |

Each assignment keeps the full output of its last `npm test` run in `<assignment>/docs/test-output.txt` (offline tests with a fake model, not live Gemini responses). All three clients build with `npm run build`. Live runs with a real Gemini key have not been done yet; screenshots will be added after that.

All data used is synthetic. No real keys are committed; copy `.env.example` to `.env` locally.
