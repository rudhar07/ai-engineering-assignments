import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import Conversation from "../src/models/Conversation.js";
import Message from "../src/models/Message.js";
import { TUTOR_SYSTEM_PROMPT } from "../src/prompts/tutorPrompt.js";
import { createFakeModel, createFailingModel, languageRecallReply } from "./helpers/fakeModel.js";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

let mongod;

before(async () => {
  ({ mongod } = await startTestDb());
});
after(async () => stopTestDb(mongod));
beforeEach(clearTestDb);

function chat(app, conversationId, prompt) {
  return request(app).post("/api/tutor/chat").send({ conversationId, prompt });
}

test("fresh ID, first turn: one conversation and two messages", async () => {
  const model = createFakeModel();
  const app = createApp({ model });

  const res = await chat(app, "chat-1", "I am a beginner learning closures. Explain with a small example.");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { conversationId: "chat-1", response: "Fake answer 1" });

  assert.deepEqual(model.calls[0], [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
    { role: "user", content: "I am a beginner learning closures. Explain with a small example." },
  ]);

  assert.equal(await Conversation.countDocuments(), 1);
  const messages = await Message.find().sort({ createdAt: 1, _id: 1 }).lean();
  assert.deepEqual(
    messages.map((m) => [m.conversationId, m.role, m.content]),
    [
      ["chat-1", "user", "I am a beginner learning closures. Explain with a small example."],
      ["chat-1", "assistant", "Fake answer 1"],
    ]
  );
});

test("second turn: same metadata and title, four messages, history sent in order", async () => {
  const model = createFakeModel();
  const app = createApp({ model });

  await chat(app, "chat-1", "Explain closures");
  const first = await Conversation.findById("chat-1").lean();

  await new Promise((r) => setTimeout(r, 5));
  await chat(app, "chat-1", "Simplify the previous example");
  const second = await Conversation.findById("chat-1").lean();

  assert.equal(await Conversation.countDocuments(), 1);
  assert.equal(await Message.countDocuments({ conversationId: "chat-1" }), 4);
  assert.equal(second.title, "Explain closures");
  assert.equal(second.createdAt.getTime(), first.createdAt.getTime());
  assert.ok(second.updatedAt > first.updatedAt);

  const sent = model.calls[1];
  assert.deepEqual(sent, [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
    { role: "user", content: "Explain closures" },
    { role: "assistant", content: "Fake answer 1" },
    { role: "user", content: "Simplify the previous example" },
  ]);
  // Current question exactly once, only plain role/content objects.
  assert.equal(sent.filter((m) => m.content === "Simplify the previous example").length, 1);
  assert.ok(sent.every((m) => Object.keys(m).sort().join() === "content,role"));
});

test("title is the first prompt cut to 100 characters", async () => {
  const app = createApp({ model: createFakeModel() });
  const longPrompt = "Explain recursion step by step. ".repeat(10).trim();
  await chat(app, "chat-long", longPrompt);

  const conversation = await Conversation.findById("chat-long").lean();
  assert.equal(conversation.title, longPrompt.slice(0, 100));
  assert.equal(conversation.title.length, 100);
});

test("different IDs are isolated", async () => {
  const model = createFakeModel(languageRecallReply);
  const app = createApp({ model });

  await chat(app, "chat-a", "My preferred language is JavaScript.");
  await chat(app, "chat-b", "My preferred language is Python.");
  const a = await chat(app, "chat-a", "Which language do I prefer?");
  const c = await chat(app, "chat-c", "Which language do I prefer?");

  assert.equal(a.body.response, "Your preferred language is JavaScript.");
  assert.equal(c.body.response, "You have not told me a preferred language yet.");
  assert.ok(model.calls[2].every((m) => !m.content.includes("Python")));
  assert.equal(model.calls[3].length, 2);
});

test("invalid ID or prompt returns 400 and writes nothing", async () => {
  const model = createFakeModel();
  const app = createApp({ model });

  const bodies = [
    { prompt: "no id" },
    { conversationId: "bad id", prompt: "space" },
    { conversationId: "x".repeat(101), prompt: "too long" },
    { conversationId: "chat-1", prompt: "" },
    { conversationId: "chat-1", prompt: "   " },
    { conversationId: "chat-1", prompt: 123 },
  ];
  for (const body of bodies) {
    const res = await request(app).post("/api/tutor/chat").send(body);
    assert.equal(res.status, 400);
  }
  assert.equal(model.calls.length, 0);
  assert.equal(await Conversation.countDocuments(), 0);
  assert.equal(await Message.countDocuments(), 0);
});

test("provider failure returns 502 and writes no new turn", async () => {
  let fail = false;
  const model = createFakeModel((messages, n) => {
    if (fail) throw new Error("provider down");
    return `Fake answer ${n}`;
  });
  const app = createApp({ model });

  await chat(app, "chat-1", "Explain arrays");
  fail = true;
  const res = await chat(app, "chat-1", "This call fails");

  assert.equal(res.status, 502);
  assert.ok(!("response" in res.body));
  assert.equal(await Message.countDocuments({ conversationId: "chat-1" }), 2);
  assert.equal(await Message.countDocuments({ content: "This call fails" }), 0);

  const failing = createApp({ model: createFailingModel() });
  await chat(failing, "chat-new", "Hello");
  assert.equal(await Conversation.countDocuments({ _id: "chat-new" }), 0);
});

test("empty model answer returns 502 and writes nothing", async () => {
  const app = createApp({ model: createFakeModel("  ") });
  const res = await chat(app, "chat-1", "Hello");
  assert.equal(res.status, 502);
  assert.equal(await Conversation.countDocuments(), 0);
  assert.equal(await Message.countDocuments(), 0);
});
