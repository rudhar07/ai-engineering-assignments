# Week 3 / Assignment 01: Memory-Enabled Coding Tutor

An Express API for a coding tutor ("CodeBuddy") built on LangChain + Gemini. It goes through the three stages from class:

1. **Stateless**: the model only sees the system prompt and the current question.
2. **One shared array**: a module-level array stores every message. Follow-ups work, but every conversation ID sees everyone's history.
3. **Map keyed by conversation ID**: each ID has its own history. This is the final version and the default.

All three stages are still in the code (`src/memory/`) and can be selected with `MEMORY_MODE`, so the behaviour of each one can be compared.

## Run it

```bash
cp .env.example .env     # put your own GEMINI_API_KEY in .env
npm install
npm start                # http://localhost:5001
npm test                 # offline tests, fake model, no key needed
npm run trace            # prints what the model receives at each stage (fake model)
```

Environment variables (see `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | (required) | Gemini key, only read by `src/llm.js` |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model name |
| `PORT` | `5001` | API port |
| `MEMORY_MODE` | `map` | `stateless`, `array` or `map` |
| `TRACE_MODEL_INPUT` | `false` | Logs roles and character counts of each model request (never the text) |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

## Project structure

```
src/
  server.js              entry point: reads .env, creates the Gemini model, starts Express
  app.js                 createApp({ model, memory }) so tests can inject a fake model
  llm.js                 ChatGoogleGenerativeAI setup
  context.js             buildModelMessages() and extractText()
  validation.js          conversationId / prompt checks
  prompts/tutorPrompt.js system prompt
  controllers/tutor.js   chat and clear handlers
  routes/tutor.js        /api/tutor routes
  memory/
    statelessMemory.js   stage 1
    arrayMemory.js       stage 2 (module-level array, unsafe on purpose)
    mapMemory.js         stage 3 (Map<conversationId, message[]>)
    index.js             picks a stage from MEMORY_MODE
scripts/trace-demo.js    prints model inputs for all three stages
docs/trace-output.txt    output of npm run trace
test/                    node:test + supertest
```

## API

### `POST /api/tutor/chat`

Request:

```json
{ "conversationId": "chat-1", "prompt": "I am a beginner learning closures. Explain with a small example." }
```

Responses:

| Status | Body | When |
| --- | --- | --- |
| 200 | `{ "conversationId": "chat-1", "response": "..." }` | Success |
| 400 | `{ "error": "..." }` | Missing/invalid `conversationId`, missing/empty prompt, prompt over 4000 characters, malformed JSON |
| 502 | `{ "error": "..." }` | The model threw an error or returned an empty answer |

`conversationId` must be 1 to 100 characters, only letters, digits, `-` and `_`.

### `DELETE /api/tutor/conversations/:id`

Clears that one conversation from memory and returns **204** with no body. Unknown IDs also return 204. Invalid IDs return 400. Sending a new chat with the same ID starts from an empty history.

(In `array` mode the array has no idea which message belongs to which ID, so clearing one ID clears everything. That is one of the reasons the array stage is replaced.)

## How history becomes model messages

The controller (`src/controllers/tutor.js`) does this for every chat request:

1. Validate `conversationId` and `prompt`, then trim the prompt.
2. `memory.getHistory(conversationId)` returns a copy of the stored `{ role, content }` messages for that ID only (empty array for an unseen ID).
3. `buildModelMessages()` in `src/context.js` builds:

   ```js
   [
     { role: "system", content: TUTOR_SYSTEM_PROMPT }, // always first, never stored
     ...history,                                       // earlier user/assistant turns, oldest first
     { role: "user", content: currentPrompt }          // current question, once
   ]
   ```

4. `model.invoke(messages)`. LangChain turns `system` / `user` / `assistant` objects into `SystemMessage` / `HumanMessage` / `AIMessage`.
5. Only if the answer is non-empty, `memory.saveTurn()` appends the user message and the assistant message. If the call fails or the answer is empty, nothing is stored and the API returns 502.

Because the current prompt is saved *after* the call, it is never in history while the request is built, so it cannot appear twice. The system prompt lives in code, not in memory, so it cannot be duplicated either.

## Stateless vs memory-enabled behaviour

Synthetic script: chat-a says "My preferred language is JavaScript.", chat-b says "My preferred language is Python.", then chat-a asks "Which language do I prefer?". Full output is in [docs/trace-output.txt](docs/trace-output.txt) (generated with a fake model, so the replies are placeholders). The last model call in each stage:

| Stage | What the model sees for chat-a's question | Result |
| --- | --- | --- |
| Stateless | system, "Which language do I prefer?" | Cannot know the answer |
| Shared array | system, chat-a's message, chat-b's Python message, both replies, question | Follow-ups work but chat-b's data leaks into chat-a |
| Map | system, chat-a's message, its reply, question | Correct and isolated |

## Tests

`npm test` runs 22 tests with Node's built-in test runner and supertest. The model is a fake (`test/helpers/fakeModel.js`) that records a copy of every message list it receives, so the tests check exactly what Gemini would have been sent. No network or key is used.

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

| File | What it covers |
| --- | --- |
| `test/mapMemory.test.js` | Map service on its own: unseen IDs, order, copies, clearing one ID |
| `test/tutorApi.test.js` | System prompt first and separate; earlier turns in order; current question exactly once; chat A recalls JavaScript and chat B recalls Python; "simplify the previous example" receives the previous assistant message; clear returns 204 and leaves B alone; 400 for bad IDs/prompts/JSON; 502 on thrown error or empty answer with history unchanged; restart (new Map) loses history |
| `test/stages.test.js` | Stateless stage never includes history; array stage leaks history between IDs and clears everything; Map stage fixes the leak |

The "recall" tests use a fake reply function that can only answer "which language" if an earlier message in the request mentions one. It has no memory of its own, so a correct answer proves the app sent the history.

## Manual checks still to record with a real key

These have not been run against the real Gemini API yet. Scenarios to capture in Postman (sanitized screenshots, synthetic prompts only):

1. `MEMORY_MODE=stateless`: send "My preferred language is JavaScript." then "Which language do I prefer?" on `chat-a`. Expect the tutor not to know.
2. `MEMORY_MODE=array`: same on `chat-a`, then ask the question on `chat-b`. Expect it to answer JavaScript (the leak).
3. `MEMORY_MODE=map`: chat-a JavaScript, chat-b Python, ask both. Expect separate answers.
4. Ask for a closure example, then "simplify the previous example". Expect a simpler version of the same example.
5. `DELETE /api/tutor/conversations/chat-a` (204), ask chat-a again (no memory), ask chat-b (still remembers Python).
6. Restart the server and ask chat-b again. Expect no memory.
7. Missing `conversationId`, empty prompt, `conversationId: "bad id!"`: expect 400.
8. Set an invalid `GEMINI_API_KEY`: expect 502, and after fixing the key the earlier history is still intact.

With `TRACE_MODEL_INPUT=true` the terminal shows a line like `[trace] map chat-a: system(412) | user(36) | assistant(120) | user(27)` for each request, which is safe to screenshot.

## Limitations

- **RAM lifetime**: all history is in a `Map` inside the Node process. A restart, crash or redeploy deletes every conversation. Two server instances would not share history.
- **No authorization**: a conversation ID is just a label. Anyone who knows or guesses an ID can read its context through the model and clear it. This is fine for a local, single-user classroom app only.
- **Concurrent turns**: if two requests for the same ID arrive at the same time, both read the same history before either is saved. Both answers are then appended, so the stored order may not match what each model call saw. There is no locking.
- **Growing context**: every turn is kept forever and sent every time. Long chats get slower, cost more tokens and will eventually hit the model's context limit. There is no sliding window or summary yet (that is a later class), and nothing limits the number of conversations in the Map.
