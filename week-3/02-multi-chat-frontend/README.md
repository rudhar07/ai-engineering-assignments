# Week 3 / Assignment 02: Multi-Conversation AI Chat UI

A React (Vite) chat page for the CodeBuddy tutor with **New chat** and a sidebar for switching between chats while the page is open. Each chat has its own `crypto.randomUUID()` conversation ID, and the backend keeps a separate history per ID in a `Map`.

To keep this milestone self-contained, `server/` contains a copy of the Map-based tutor API from [Assignment 01](../01-memory-enabled-tutor/README.md) (Map stage only, same `/api/tutor/chat` contract). No MongoDB and no browser storage are used.

## Run it

```bash
cp .env.example .env     # put your own GEMINI_API_KEY in .env
npm install

npm run server           # terminal 1: API on http://localhost:5002
npm run dev              # terminal 2: UI on http://localhost:5173 (proxies /api to 5002)

npm test                 # offline tests, fake model, no key needed
npm run build            # production build into dist/
```

## Project structure

```
index.html, vite.config.js
src/
  main.jsx         React entry
  App.jsx          chat page (sidebar, transcript, form)
  chatState.js     pure reducer for chats, active ID, pending and error state
  api.js           sendChat(conversationId, prompt)
  styles.css
server/            Map-backed tutor API copied from assignment 01
test/              node:test tests for the reducer, the API helper and a full UI flow
```

## API contract used by the UI

`POST /api/tutor/chat`

```json
{ "conversationId": "5b0c7c52-3f1e-4a7e-9a55-2f4f1f6b8d21", "prompt": "Explain closures" }
```

| Status | Body |
| --- | --- |
| 200 | `{ "conversationId": "<same UUID>", "response": "..." }` |
| 400 | `{ "error": "..." }` invalid ID or empty prompt |
| 502 | `{ "error": "..." }` model failed or returned nothing |

A UUID is 36 characters of hex digits and hyphens, so it passes the backend rule (1 to 100 letters, digits, `-`, `_`). The backend also has `DELETE /api/tutor/conversations/:id` from assignment 01, but the UI does not call it.

## How the UI state works

All chat state goes through one reducer in `src/chatState.js`:

```js
{
  chats:     { [id]: { id, title, messages: [{ role, content, failed? }] } },
  order:     [id, ...],   // sidebar order, newest first
  activeId:  "uuid",      // chat on screen
  pendingId: null,        // chat waiting for a reply
  error:     ""
}
```

- **IDs**: the first UUID is made in the `useReducer` lazy initializer, so it is created once and not on every render. Each **New chat** click makes one more UUID in the click handler. IDs are never generated per request.
- **Visible transcript** is derived: `state.chats[state.activeId].messages`.
- **Title** is the first message, cut to 40 characters. No LLM call is used for titles.
- **Sending**: `handleSend` reads `state.activeId` into a local `conversationId` *before* the `await`, then dispatches `send_success` / `send_failure` with that captured ID. The reply can only land in the chat that sent it.
- **Pending**: while a request is in flight, New chat, switching to another chat and Send are disabled in the UI, and the reducer also ignores those actions. Both guards are there on purpose.
- **Errors**: on a 400/502/network error no assistant message is added. The user message is marked "Not answered" (the server did not store it either), the error is shown, and the question is put back into the input box to retry.
- **Empty input** shows "Type a question first." and sends nothing.

## UI state vs server RAM vs what the model sees

| Layer | What it holds | Lifetime |
| --- | --- | --- |
| React state | Every chat's title and transcript, including failed messages | Until the tab is refreshed or closed |
| Server `Map` | Only successful user/assistant pairs, per conversation ID | Until the backend restarts |
| Model input | System prompt + that ID's stored pairs + the current prompt | One request |

The browser only ever sends `{ conversationId, prompt }`. It does not send the transcript. The server rebuilds the history from its Map, so what the model sees is decided by the ID, not by what the UI shows. A failed message is visible in the UI but is not part of the model's context.

## Tests

`npm test` runs 15 tests (node:test):

| File | Tests |
| --- | --- |
| `test/chatState.test.js` (9) | initial chat; New chat gives a new ID and blank transcript; switching back restores A; title from first message; empty input ignored; switching/new chat/second send blocked while pending; reply stored under the captured ID even if the active chat changed; failure adds no assistant message; switching clears the error |
| `test/api.test.js` (4) | only `{ conversationId, prompt }` is sent; 502 becomes an error with the server message; non-JSON errors and network failures; empty answer or mismatched ID is not treated as success |
| `test/uiFlow.test.js` (2) | runs the reducer + `sendChat` against the real Express app over HTTP with a fake model: two UUID chats, follow-ups on A reuse A's ID and history, B's request contains no A messages; a backend 502 shows an error and no fake reply |

Saved evidence: [`docs/test-output.txt`](docs/test-output.txt) is the full `npm test` output. These are offline tests with a fake model; they are not live Gemini responses.

`npm run build` compiles the React app with Vite.

The React component itself is not rendered in the tests (no jsdom or testing library). The logic it relies on is in `chatState.js` and `api.js`, which are tested.

## Manual checks still to record with a real key

Not run against Gemini yet. To capture in the browser (Network tab) with synthetic prompts:

1. Send two messages in chat A. Both requests in the Network tab have the same `conversationId`.
2. Click New chat. A new UUID is shown in the header and the transcript is blank.
3. In chat B ask "What language did I say I prefer?" after telling chat A. The answer should not know, and the request body only has B's ID.
4. Switch back to A. Transcript is restored and the next request uses A's ID.
5. While "CodeBuddy is thinking..." is shown, try New chat or another chat. The buttons are disabled.
6. Stop the backend or use a bad key. An error appears in red and no assistant bubble is added.
7. Refresh the page. The chat list is gone (no persistence is claimed). The backend Map still has the old histories until it restarts, but the UI has lost their IDs.

## Limitations

- **Page lifetime**: chats exist only in React state. Refresh loses the list even though the server still has the histories.
- **RAM lifetime** on the server: restarting the backend deletes all histories. The UI will still show old transcripts, but the model will no longer see them.
- **No authorization**: anyone who has a conversation ID can continue that conversation. UUIDs are hard to guess, but they are not a login.
- **Concurrent turns**: this UI blocks parallel sends, but another tab or Postman could send to the same ID at the same time, and the server does no locking.
- **Growing context**: each chat's full history is sent to the model on every turn with no limit.
