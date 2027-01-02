# Week 3: Conversation Memory

Class 4 (9 December 2026): stateless vs stateful apps, conversation IDs, and persistent history in MongoDB.

| # | Assignment | What it shows | Folder |
| --- | --- | --- | --- |
| 01 | Memory-Enabled Coding Tutor | Stateless route, one shared array (and why it leaks), then a `Map` keyed by conversation ID | [01-memory-enabled-tutor](01-memory-enabled-tutor/README.md) |
| 02 | Multi-Conversation Chat UI | React chat with New chat, UUID per chat, switching, pending/error handling on the Map backend | [02-multi-chat-frontend](02-multi-chat-frontend/README.md) |
| 03 | Persistent Conversation History | MongoDB Conversation/Message models, upsert, history that survives restarts, list and messages GET routes | [03-persistent-conversation-memory](03-persistent-conversation-memory/README.md) |

Each folder is a separate milestone with its own `package.json`, `.env.example`, README and tests, so the Map version (01, 02) and the database version (03) can be run and graded on their own.

## Quick start

```bash
cd 01-memory-enabled-tutor        # or 02-..., 03-...
npm install
npm test                          # fake model, no API key; 03 uses an in-memory MongoDB
cp .env.example .env              # add your own key before npm start
```

For 02, run `npm run server` and `npm run dev` in two terminals, and `npm run build` to check the React build.

## Test summary

| Assignment | Tests | Extra checks |
| --- | --- | --- |
| 01 | 22 (node:test + supertest) | `npm run trace` prints model input per stage |
| 02 | 15 (reducer, API helper, UI flow over HTTP) | `npm run build` (Vite) |
| 03 | 16 (node:test + supertest + mongodb-memory-server) | `npm run demo:records` prints synthetic DB records |

All tests use a fake model that records the messages it is given. Each folder keeps the full output of its last `npm test` run in `docs/test-output.txt` (offline, not live Gemini responses). Nothing here has been run against the real Gemini API yet; each README lists the Postman/browser scenarios to record once a key is added.

## Common limits

- Conversation IDs separate histories but are not authentication. Anyone with an ID can use that conversation.
- Map history (01, 02) disappears when the server restarts. MongoDB history (03) does not.
- Two requests for the same ID at the same time can interleave; there is no locking.
- The whole history is sent on every turn, so context keeps growing. Sliding windows and summaries are for a later class.
