import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createMapMemory } from "../src/memory/mapMemory.js";
import { TUTOR_SYSTEM_PROMPT } from "../src/prompts/tutorPrompt.js";
import { createFakeModel, createFailingModel, languageRecallReply } from "./helpers/fakeModel.js";

function setup(model = createFakeModel()) {
  const memory = createMapMemory();
  const app = createApp({ model, memory });
  return { app, model, memory };
}

function chat(app, conversationId, prompt) {
  return request(app).post("/api/tutor/chat").send({ conversationId, prompt });
}

test("first turn: system prompt first and separate, then the question", async () => {
  const { app, model } = setup();

  const res = await chat(app, "chat-1", "I am a beginner learning closures. Explain with a small example.");

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { conversationId: "chat-1", response: "Fake answer 1" });
  assert.deepEqual(model.calls[0], [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
    { role: "user", content: "I am a beginner learning closures. Explain with a small example." },
  ]);
});

test("follow-up includes earlier user and assistant turns in order, current question once", async () => {
  const { app, model } = setup();

  await chat(app, "chat-1", "Explain closures");
  await chat(app, "chat-1", "Give a counter example");
  await chat(app, "chat-1", "Simplify the previous example");

  const third = model.calls[2];
  assert.deepEqual(third, [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
    { role: "user", content: "Explain closures" },
    { role: "assistant", content: "Fake answer 1" },
    { role: "user", content: "Give a counter example" },
    { role: "assistant", content: "Fake answer 2" },
    { role: "user", content: "Simplify the previous example" },
  ]);

  // The system prompt is not stored in history, so it shows up only once.
  assert.equal(third.filter((m) => m.role === "system").length, 1);
  // The current question appears exactly once.
  assert.equal(third.filter((m) => m.content === "Simplify the previous example").length, 1);
});

test("prompt is trimmed before it is sent and stored", async () => {
  const { app, model, memory } = setup();
  await chat(app, "chat-1", "   What is hoisting?   ");
  assert.equal(model.calls[0].at(-1).content, "What is hoisting?");
  assert.equal(memory.getHistory("chat-1")[0].content, "What is hoisting?");
});

test("acceptance: chat A recalls JavaScript, chat B recalls Python", async () => {
  const { app, model } = setup(createFakeModel(languageRecallReply));

  await chat(app, "chat-a", "My preferred language is JavaScript.");
  await chat(app, "chat-b", "My preferred language is Python.");

  const a = await chat(app, "chat-a", "Which language do I prefer?");
  const b = await chat(app, "chat-b", "Which language do I prefer?");

  assert.equal(a.body.response, "Your preferred language is JavaScript.");
  assert.equal(b.body.response, "Your preferred language is Python.");

  // Chat B's request must not contain anything from chat A.
  const bRequest = model.calls[3];
  assert.ok(bRequest.every((m) => !m.content.includes("JavaScript")));
});

test("clearing chat A returns 204, empties A and leaves B untouched", async () => {
  const { app, model } = setup();

  await chat(app, "chat-a", "A first");
  await chat(app, "chat-b", "B first");

  const cleared = await request(app).delete("/api/tutor/conversations/chat-a");
  assert.equal(cleared.status, 204);

  await chat(app, "chat-a", "A again");
  assert.deepEqual(model.calls.at(-1).slice(1), [{ role: "user", content: "A again" }]);

  await chat(app, "chat-b", "B second");
  assert.deepEqual(model.calls.at(-1).slice(1), [
    { role: "user", content: "B first" },
    { role: "assistant", content: "Fake answer 2" },
    { role: "user", content: "B second" },
  ]);
});

test("clearing an unknown ID still returns 204", async () => {
  const { app } = setup();
  const res = await request(app).delete("/api/tutor/conversations/does-not-exist");
  assert.equal(res.status, 204);
});

test("invalid conversation IDs and prompts return 400 without calling the model", async () => {
  const { app, model } = setup();

  const badBodies = [
    { prompt: "missing id" },
    { conversationId: "", prompt: "empty id" },
    { conversationId: "has space", prompt: "bad chars" },
    { conversationId: "../etc", prompt: "bad chars" },
    { conversationId: "a".repeat(101), prompt: "too long id" },
    { conversationId: 42, prompt: "number id" },
    { conversationId: "chat-1" },
    { conversationId: "chat-1", prompt: "" },
    { conversationId: "chat-1", prompt: "    " },
    { conversationId: "chat-1", prompt: ["not", "a", "string"] },
    { conversationId: "chat-1", prompt: "x".repeat(4001) },
  ];

  for (const body of badBodies) {
    const res = await request(app).post("/api/tutor/chat").send(body);
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body).slice(0, 60)}`);
    assert.equal(typeof res.body.error, "string");
  }

  const ok = await chat(app, "A".repeat(100), "100 character ID is allowed");
  assert.equal(ok.status, 200);
  const ok2 = await chat(app, "Chat_2-b", "mixed allowed characters");
  assert.equal(ok2.status, 200);

  assert.equal(model.calls.length, 2);
});

test("invalid ID on the clear endpoint returns 400", async () => {
  const { app } = setup();
  const res = await request(app).delete("/api/tutor/conversations/bad.id");
  assert.equal(res.status, 400);
});

test("malformed JSON returns 400", async () => {
  const { app } = setup();
  const res = await request(app)
    .post("/api/tutor/chat")
    .set("Content-Type", "application/json")
    .send('{"conversationId": "chat-1", ');
  assert.equal(res.status, 400);
});

test("model failure returns 502 and keeps the successful history unchanged", async () => {
  let fail = false;
  const model = createFakeModel((messages, n) => {
    if (fail) throw new Error("quota exceeded");
    return `Fake answer ${n}`;
  });
  const { app, memory } = setup(model);

  await chat(app, "chat-1", "Explain arrays");
  const before = memory.getHistory("chat-1");

  fail = true;
  const res = await chat(app, "chat-1", "This call fails");
  assert.equal(res.status, 502);
  assert.ok(!("response" in res.body));
  assert.deepEqual(memory.getHistory("chat-1"), before);

  // The next successful call does not contain the failed question.
  fail = false;
  await chat(app, "chat-1", "Try again");
  const last = model.calls.at(-1);
  assert.ok(last.every((m) => m.content !== "This call fails"));
  assert.equal(last.length, 4);
});

test("thrown provider error returns 502 and stores nothing for a new ID", async () => {
  const { app, memory } = setup(createFailingModel());
  const res = await chat(app, "chat-new", "Hello");
  assert.equal(res.status, 502);
  assert.equal(memory.has("chat-new"), false);
});

test("empty or whitespace model answer returns 502 and stores nothing", async () => {
  for (const reply of ["", "   \n "]) {
    const { app, memory } = setup(createFakeModel(reply));
    const res = await chat(app, "chat-1", "Hello");
    assert.equal(res.status, 502);
    assert.deepEqual(memory.getHistory("chat-1"), []);
  }
});

test("restart: a new app with a new Map has no history", async () => {
  const first = setup();
  await chat(first.app, "chat-1", "Remember this");

  // Simulates restarting the backend: new process, new Map.
  const second = setup();
  await chat(second.app, "chat-1", "Do you remember?");
  assert.deepEqual(second.model.calls[0].slice(1), [{ role: "user", content: "Do you remember?" }]);
});
