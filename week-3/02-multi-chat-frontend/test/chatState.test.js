import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chatReducer,
  createInitialState,
  getActiveChat,
  getChatList,
  titleFromPrompt,
} from "../src/chatState.js";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

function run(state, ...actions) {
  return actions.reduce(chatReducer, state);
}

test("initial state has one empty active chat", () => {
  const state = createInitialState(A);
  assert.equal(state.activeId, A);
  assert.deepEqual(getActiveChat(state), { id: A, title: "New chat", messages: [] });
  assert.equal(state.pendingId, null);
});

test("new chat gets its own ID, an empty transcript and becomes active", () => {
  let state = run(
    createInitialState(A),
    { type: "send_start", id: A, text: "Explain closures" },
    { type: "send_success", id: A, text: "A closure is..." },
    { type: "new_chat", id: B }
  );

  assert.equal(state.activeId, B);
  assert.deepEqual(getActiveChat(state).messages, []);
  assert.deepEqual(getChatList(state).map((c) => c.id), [B, A]);
  assert.equal(state.chats[A].messages.length, 2);
});

test("switching back restores the right transcript", () => {
  const state = run(
    createInitialState(A),
    { type: "send_start", id: A, text: "A question" },
    { type: "send_success", id: A, text: "A answer" },
    { type: "new_chat", id: B },
    { type: "send_start", id: B, text: "B question" },
    { type: "send_success", id: B, text: "B answer" },
    { type: "select_chat", id: A }
  );

  assert.equal(state.activeId, A);
  assert.deepEqual(getActiveChat(state).messages, [
    { role: "user", content: "A question" },
    { role: "assistant", content: "A answer" },
  ]);
});

test("title comes from the first message only", () => {
  const state = run(
    createInitialState(A),
    { type: "send_start", id: A, text: "  How do   React hooks work? " },
    { type: "send_success", id: A, text: "..." },
    { type: "send_start", id: A, text: "Second question" }
  );
  assert.equal(state.chats[A].title, "How do React hooks work?");
  assert.equal(titleFromPrompt("x".repeat(60)), `${"x".repeat(37)}...`);
});

test("empty or whitespace input is ignored", () => {
  const start = createInitialState(A);
  assert.equal(chatReducer(start, { type: "send_start", id: A, text: "   " }), start);
  assert.equal(chatReducer(start, { type: "send_start", id: A, text: "" }), start);
});

test("switching, new chat and a second send are blocked while a reply is pending", () => {
  let state = run(
    createInitialState(A),
    { type: "new_chat", id: B },
    { type: "select_chat", id: A },
    { type: "send_start", id: A, text: "pending question" }
  );
  assert.equal(state.pendingId, A);

  const blocked = run(
    state,
    { type: "select_chat", id: B },
    { type: "new_chat", id: "33333333-3333-4333-8333-333333333333" },
    { type: "send_start", id: A, text: "second" }
  );
  assert.equal(blocked, state);
});

test("a reply is stored in the chat that sent it, using the captured ID", () => {
  // Even if activeId were different, send_success uses action.id.
  const state = run(
    createInitialState(A),
    { type: "new_chat", id: B },
    { type: "select_chat", id: A },
    { type: "send_start", id: A, text: "question from A" }
  );
  const forcedSwitch = { ...state, activeId: B };
  const done = chatReducer(forcedSwitch, { type: "send_success", id: A, text: "answer for A" });

  assert.equal(done.chats[A].messages.at(-1).content, "answer for A");
  assert.deepEqual(done.chats[B].messages, []);
  assert.equal(done.pendingId, null);
});

test("failed request shows an error and no assistant message", () => {
  const state = run(
    createInitialState(A),
    { type: "send_start", id: A, text: "question" },
    { type: "send_failure", id: A, error: "The AI provider failed to answer. Please try again." }
  );

  assert.equal(state.error, "The AI provider failed to answer. Please try again.");
  assert.equal(state.pendingId, null);
  assert.deepEqual(state.chats[A].messages, [{ role: "user", content: "question", failed: true }]);
  assert.ok(state.chats[A].messages.every((m) => m.role !== "assistant"));
});

test("switching chats clears the old error", () => {
  const state = run(
    createInitialState(A),
    { type: "new_chat", id: B },
    { type: "send_start", id: B, text: "q" },
    { type: "send_failure", id: B, error: "boom" },
    { type: "select_chat", id: A }
  );
  assert.equal(state.error, "");
});
