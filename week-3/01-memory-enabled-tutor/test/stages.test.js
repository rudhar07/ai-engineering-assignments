import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createStatelessMemory } from "../src/memory/statelessMemory.js";
import { arrayMemory, resetArrayMemory } from "../src/memory/arrayMemory.js";
import { createMemory } from "../src/memory/index.js";
import { createFakeModel, languageRecallReply } from "./helpers/fakeModel.js";

function chat(app, conversationId, prompt) {
  return request(app).post("/api/tutor/chat").send({ conversationId, prompt });
}

beforeEach(() => resetArrayMemory());

test("stateless stage: the model only ever sees system + current question", async () => {
  const model = createFakeModel(languageRecallReply);
  const app = createApp({ model, memory: createStatelessMemory() });

  await chat(app, "chat-a", "My preferred language is JavaScript.");
  const res = await chat(app, "chat-a", "Which language do I prefer?");

  assert.equal(res.body.response, "You have not told me a preferred language yet.");
  assert.equal(model.calls[1].length, 2);
  assert.deepEqual(model.calls[1].map((m) => m.role), ["system", "user"]);
});

test("single array stage: history leaks between conversation IDs", async () => {
  const model = createFakeModel(languageRecallReply);
  const app = createApp({ model, memory: arrayMemory });

  await chat(app, "chat-a", "My preferred language is JavaScript.");
  const res = await chat(app, "chat-b", "Which language do I prefer?");

  // Chat B never mentioned a language, but it gets chat A's answer.
  assert.equal(res.body.response, "Your preferred language is JavaScript.");
  assert.ok(model.calls[1].some((m) => m.content.includes("JavaScript")));
});

test("single array stage: clearing one chat wipes every chat", async () => {
  const app = createApp({ model: createFakeModel(), memory: arrayMemory });
  await chat(app, "chat-a", "A");
  await chat(app, "chat-b", "B");

  await request(app).delete("/api/tutor/conversations/chat-a");
  assert.deepEqual(arrayMemory.getHistory("chat-b"), []);
});

test("map stage fixes the leak from the array stage", async () => {
  const model = createFakeModel(languageRecallReply);
  const app = createApp({ model, memory: createMemory("map") });

  await chat(app, "chat-a", "My preferred language is JavaScript.");
  const res = await chat(app, "chat-b", "Which language do I prefer?");

  assert.equal(res.body.response, "You have not told me a preferred language yet.");
});

test("createMemory rejects unknown modes", () => {
  assert.throws(() => createMemory("redis"), /Unknown MEMORY_MODE/);
});
