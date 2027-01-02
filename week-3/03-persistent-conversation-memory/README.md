# Week 3 / Assignment 03: Persistent AI Conversation History

The CodeBuddy tutor API from [Assignment 01](../01-memory-enabled-tutor/README.md), upgraded from a `Map` in RAM to MongoDB (Mongoose). Conversations now survive a server restart, and two small GET endpoints let a client list conversations and reopen one by ID.

This folder is self-contained. The Map version and its tests stay untouched in `01-memory-enabled-tutor/`; the tests here are all database tests.

## Run it

```bash
cp .env.example .env     # set GEMINI_API_KEY and MONGO_URI
npm install
npm start                # http://localhost:5003, needs a running MongoDB
npm test                 # offline: fake model + mongodb-memory-server, no key, no real DB
npm run demo:records     # prints synthetic DB records (fake model, in-memory DB)
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | (required) | Gemini key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model name |
| `MONGO_URI` | (required) | e.g. `mongodb://127.0.0.1:27017/week3_tutor` |
| `PORT` | `5003` | API port |
| `TRACE_MODEL_INPUT` | `false` | Logs roles and character counts sent to the model |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

The first `npm test` run may download a MongoDB binary for mongodb-memory-server.

## Project structure

```
src/
  server.js                    connects to MongoDB, creates the Gemini model, starts Express
  app.js                       createApp({ model, store }) for dependency injection in tests
  db.js                        connectDB / disconnectDB
  llm.js, context.js, validation.js, prompts/tutorPrompt.js   same as assignment 01
  models/Conversation.js       _id = conversation ID string, title, timestamps
  models/Message.js            conversationId, role, content, timestamps + compound index
  services/conversationStore.js  getHistory, saveTurn, listConversations, conversationExists
  controllers/tutor.js         POST /api/tutor/chat
  controllers/conversations.js GET list and GET messages
scripts/demo-records.js        synthetic records demo
docs/sample-records.txt        output of npm run demo:records
test/                          node:test + supertest + mongodb-memory-server
```

## Data model

**conversations**

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | String | The client's conversation ID (e.g. `chat-js` or a UUID) |
| `title` | String | First prompt, cut to 100 characters. Set once with `$setOnInsert` |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps. `updatedAt` changes on every successful turn |

**messages**

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Also used as the tie-breaker for ordering |
| `conversationId` | String | Reference to `conversations._id`. MongoDB does not enforce it like a foreign key |
| `role` | `"user"` or `"assistant"` | The system prompt is never stored |
| `content` | String | |
| `createdAt`, `updatedAt` | Date | |

Index: `{ conversationId: 1, createdAt: 1, _id: 1 }` on messages, which matches the history query exactly. There is also `{ updatedAt: -1 }` on conversations for the list endpoint.

Synthetic records produced by `npm run demo:records` are in [docs/sample-records.txt](docs/sample-records.txt).

## API

### `POST /api/tutor/chat`

Same contract as assignment 01.

```json
{ "conversationId": "chat-js", "prompt": "Simplify the previous example." }
```

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ "conversationId": "chat-js", "response": "..." }` | Model answered and the turn was saved |
| 400 | `{ "error": "..." }` | Bad ID (must be 1 to 100 letters, digits, `-`, `_`), empty/missing/too long prompt, bad JSON |
| 502 | `{ "error": "..." }` | Model threw or returned an empty answer. Nothing is written |
| 500 | `{ "error": "..." }` | Reading or saving history in MongoDB failed |

### `GET /api/conversations`

```json
[
  { "id": "chat-js", "title": "My preferred language is JavaScript. What is a closure?", "updatedAt": "2027-01-01T14:15:44.516Z" },
  { "id": "chat-py", "title": "My preferred language is Python. What is a list comprehension?", "updatedAt": "2027-01-01T14:15:44.513Z" }
]
```

Sorted by `updatedAt` descending (most recent activity first). 500 if the database fails.

### `GET /api/conversations/:id/messages`

```json
{
  "conversationId": "chat-js",
  "messages": [
    { "role": "user", "content": "My preferred language is JavaScript. What is a closure?" },
    { "role": "assistant", "content": "..." }
  ]
}
```

Chronological order. 400 for an invalid ID, 404 if no conversation has that ID, 500 on database failure.

Neither GET route calls the model. They are plain database reads and return only the fields a client needs.

## How history is retrieved and turned into model messages

For each `POST /api/tutor/chat` (`src/controllers/tutor.js`):

1. **Validate** `conversationId` and `prompt`, trim the prompt.
2. **Read** history (`getHistory` in `src/services/conversationStore.js`):

   ```js
   Message.find({ conversationId }, { role: 1, content: 1 })
     .sort({ createdAt: 1, _id: 1 })
     .lean();
   ```

   Only this conversation's messages are fetched. `.lean()` returns plain objects instead of Mongoose documents, and the result is mapped to `{ role, content }` so no `_id`, timestamps or `__v` reach the model. `_id` breaks ties when two messages share a `createdAt`.
3. **Assemble** with `buildModelMessages()`: system prompt first, then the history, then the current prompt once. The current prompt is not in the database yet, so it cannot be duplicated.
4. **Invoke** the model. Errors or an empty answer return 502 and the function stops before any write.
5. **Save** the turn (`saveTurn`) and `await` it before responding:
   - `Conversation.updateOne({ _id }, { $setOnInsert: { title } }, { upsert: true })` creates the conversation on the first successful turn and keeps the original title later. Mongoose timestamps bump `updatedAt` on every call.
   - `Message.insertMany([user, assistant])`.
6. Respond 200. If step 5 throws, respond 500 instead, so the client never sees a success that was not stored.

Storing messages in MongoDB does not give the model memory by itself. Memory only happens because step 2 and 3 load the stored messages and put them into every request.

**Not atomic**: the upsert and the insert are two separate writes. If the insert fails after the upsert, the conversation exists with missing messages (the client gets a 500). If the user message was inserted and the assistant one failed, history would have a dangling user message. A MongoDB transaction could fix this but needs a replica set, which a local classroom `mongod` usually is not.

## Stateless vs memory-enabled vs persistent

| Version | Where history lives | After restart |
| --- | --- | --- |
| Stateless (01, stage 1) | Nowhere | Nothing to lose |
| Map (01, stage 3) | Node process RAM | Gone |
| MongoDB (this one) | `messages` collection | Still there, and the next turn with the same ID includes it |

## Tests

`npm test` runs 16 tests. Each test file starts its own in-memory MongoDB with mongodb-memory-server and uses the fake model from `test/helpers/fakeModel.js`, which records every message list it receives.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

| File | Tests |
| --- | --- |
| `test/chat.test.js` (7) | fresh ID gives 1 conversation + 2 messages and the right model input; second turn keeps the same conversation, title and createdAt, bumps updatedAt, has 4 messages and sends history in order with the current question once; title cut to 100 chars; different IDs isolated; 400 cases write nothing; provider failure 502 writes nothing; empty answer 502 writes nothing |
| `test/history.test.js` (6) | list endpoint fields and order (latest first), no model calls; empty list; messages endpoint returns ordered role/content for one ID only; unknown ID 404 and invalid ID 400; equal `createdAt` ordered by `_id`; compound index exists |
| `test/restart.test.js` (3) | restart: disconnect, reconnect to the same DB, new app and new model instance, and the old history is sent to the model; injected store failures give 500 for chat and both GET routes (and the model is not called when history cannot be read); stopping the MongoDB server gives a controlled 500 |

## Manual checks still to record with a real key

Not yet run against Gemini or a real MongoDB. To capture with Postman and MongoDB Compass or `mongosh` (synthetic prompts, no keys in screenshots):

1. New ID `chat-js`, one turn. Compass shows 1 conversation and 2 messages.
2. Second turn on `chat-js`. Same conversation document and title, 4 messages.
3. Tell `chat-js` "My preferred language is JavaScript", stop the server, start it again, ask "Which language do I prefer?". The answer should say JavaScript.
4. Ask the same question on a new ID. It should not know.
5. `GET /api/conversations` shows titles with the most recently used first.
6. `GET /api/conversations/chat-js/messages` returns the ordered messages. `GET /api/conversations/unknown-id/messages` returns 404.
7. Bad Gemini key: 502, and the message count in Compass does not change.
8. Stop MongoDB while the API runs and send a chat: controlled 500, no success response.

## Limitations

- **Authorization**: the conversation ID is the only key. Anyone who knows an ID can read its messages with the GET route or continue it. There are no users or ownership checks, and `GET /api/conversations` lists everything. Only suitable for a local, single-user classroom app with synthetic data.
- **Concurrent turns**: two requests with the same ID at the same time both read the same history, and both save their pair afterwards. The stored order can differ from what each model call saw. There is no locking or versioning.
- **Partial writes**: see "Not atomic" above.
- **Growing context**: every stored message is loaded and sent on every turn. Long conversations get slower and more expensive and will hit the model's context limit. No sliding window or summary yet. The list endpoint also has no pagination.
- **RAM lifetime** is no longer an issue for history, but the data is only as durable as the MongoDB it points to.
