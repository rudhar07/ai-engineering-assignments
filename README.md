# AI Engineering Assignments

Submission repository for the L&D AI Engineering course (Batch 2028 B).

| Week | Topics | Folder |
| --- | --- | --- |
| 1 | Gemini SDK, LangChain, Tavily, custom tools and agents | [week-1](week-1/README.md) |
| 2 | Full-stack AI apps, dynamic prompts, MongoDB persistence | [week-2](week-2/README.md) |
| 3 | Conversation memory, conversation IDs, persistent history | [week-3](week-3/README.md) |

Each assignment is a self-contained folder with its own `package.json`, `.env.example` and README.

## Running an assignment

```bash
cd week-1/01-customer-support
cp .env.example .env   # add your own keys
npm install
npm test               # offline tests with a fake model
npm start
```

Real API keys are never committed. Tests use a fake model (and an in-memory MongoDB where needed), so they run without keys.
