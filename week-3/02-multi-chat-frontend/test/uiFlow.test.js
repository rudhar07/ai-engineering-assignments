// Drives the reducer and the real API helper against the Map backend
// (with a fake model) over real HTTP, the same way the React app does.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createApp } from "../server/app.js";
import { createMapMemory } from "../server/memory/mapMemory.js";
import { sendChat } from "../src/api.js";
import { chatReducer, createInitialState } from "../src/chatState.js";
import { createFakeModel } from "./helpers/fakeModel.js";

let server;
let baseUrl;
let model;
let failNext = false;

before(async () => {
  model = createFakeModel((messages, n) => {
    if (failNext) {
      failNext = false;
      throw new Error("provider down");
    }
    return `Fake answer ${n}`;
  });
  const app = createApp({ model, memory: createMapMemory() });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => server.close());

// Same steps as handleSend in App.jsx.
async function send(state, text) {
  const id = state.activeId;
  state = chatReducer(state, { type: "send_start", id, text });
  try {
    const data = await sendChat(id, text, { baseUrl });
    return chatReducer(state, { type: "send_success", id, text: data.response });
  } catch (err) {
    return chatReducer(state, { type: "send_failure", id, error: err.message });
  }
}

test("UUIDs pass backend validation; two chats stay isolated end to end", async () => {
  const chatA = randomUUID();
  const chatB = randomUUID();

  let state = createInitialState(chatA);
  state = await send(state, "My preferred language is JavaScript.");
  state = await send(state, "Show me a closure example.");

  state = chatReducer(state, { type: "new_chat", id: chatB });
  state = await send(state, "What did I say my preferred language was?");

  state = chatReducer(state, { type: "select_chat", id: chatA });
  state = await send(state, "Simplify the previous example.");

  // Calls 1 and 2 used chat A, call 3 used chat B with no A history.
  assert.equal(model.calls[1].length, 4);
  assert.deepEqual(model.calls[2].slice(1), [
    { role: "user", content: "What did I say my preferred language was?" },
  ]);

  // Call 4 is A again and has A's full history.
  assert.deepEqual(
    model.calls[3].slice(1).map((m) => m.content),
    [
      "My preferred language is JavaScript.",
      "Fake answer 1",
      "Show me a closure example.",
      "Fake answer 2",
      "Simplify the previous example.",
    ]
  );

  assert.equal(state.chats[chatA].messages.length, 6);
  assert.equal(state.chats[chatB].messages.length, 2);
});

test("backend 502 shows an error and adds no assistant message", async () => {
  let state = createInitialState(randomUUID());
  failNext = true;
  state = await send(state, "This one fails");

  const chat = state.chats[state.activeId];
  assert.match(state.error, /AI provider failed/);
  assert.deepEqual(chat.messages, [{ role: "user", content: "This one fails", failed: true }]);
});
