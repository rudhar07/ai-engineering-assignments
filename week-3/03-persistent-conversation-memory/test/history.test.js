import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import Message from "../src/models/Message.js";
import { getHistory } from "../src/services/conversationStore.js";
import { createFakeModel } from "./helpers/fakeModel.js";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

let mongod;

before(async () => {
  ({ mongod } = await startTestDb());
});
after(async () => stopTestDb(mongod));
beforeEach(clearTestDb);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function chat(app, conversationId, prompt) {
  return request(app).post("/api/tutor/chat").send({ conversationId, prompt });
}

test("GET /api/conversations lists id, title, updatedAt, latest activity first", async () => {
  const model = createFakeModel();
  const app = createApp({ model });

  await chat(app, "react-hooks", "How does useEffect work?");
  await wait(10);
  await chat(app, "js-basics", "What is hoisting?");
  await wait(10);
  await chat(app, "react-hooks", "And useMemo?");

  const res = await request(app).get("/api/conversations");
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.map(({ id, title }) => ({ id, title })),
    [
      { id: "react-hooks", title: "How does useEffect work?" },
      { id: "js-basics", title: "What is hoisting?" },
    ]
  );
  assert.deepEqual(Object.keys(res.body[0]).sort(), ["id", "title", "updatedAt"]);
  assert.ok(!Number.isNaN(Date.parse(res.body[0].updatedAt)));

  // Reading history never calls the model.
  assert.equal(model.calls.length, 3);
});

test("GET /api/conversations returns [] when empty", async () => {
  const app = createApp({ model: createFakeModel() });
  const res = await request(app).get("/api/conversations");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET messages returns ordered role/content pairs for one conversation", async () => {
  const model = createFakeModel();
  const app = createApp({ model });

  await chat(app, "chat-1", "Q1");
  await chat(app, "chat-2", "other chat");
  await chat(app, "chat-1", "Q2");

  const res = await request(app).get("/api/conversations/chat-1/messages");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    conversationId: "chat-1",
    messages: [
      { role: "user", content: "Q1" },
      { role: "assistant", content: "Fake answer 1" },
      { role: "user", content: "Q2" },
      { role: "assistant", content: "Fake answer 3" },
    ],
  });
  assert.equal(model.calls.length, 3);
});

test("GET messages: unknown ID is 404, invalid ID is 400", async () => {
  const app = createApp({ model: createFakeModel() });

  const unknown = await request(app).get("/api/conversations/no-such-chat/messages");
  assert.equal(unknown.status, 404);

  const invalid = await request(app).get("/api/conversations/bad.id/messages");
  assert.equal(invalid.status, 400);

  const tooLong = await request(app).get(`/api/conversations/${"a".repeat(101)}/messages`);
  assert.equal(tooLong.status, 400);
});

test("equal createdAt values are ordered by _id", async () => {
  const sameTime = new Date("2026-12-09T10:00:00Z");
  const ids = [1, 2, 3].map(() => new mongoose.Types.ObjectId());

  // Insert out of order on purpose, with identical timestamps.
  await Message.collection.insertMany([
    { _id: ids[2], conversationId: "tie", role: "user", content: "third", createdAt: sameTime, updatedAt: sameTime },
    { _id: ids[0], conversationId: "tie", role: "user", content: "first", createdAt: sameTime, updatedAt: sameTime },
    { _id: ids[1], conversationId: "tie", role: "assistant", content: "second", createdAt: sameTime, updatedAt: sameTime },
  ]);

  const history = await getHistory("tie");
  assert.deepEqual(history.map((m) => m.content), ["first", "second", "third"]);
});

test("message index on conversationId, createdAt, _id exists", async () => {
  const indexes = await Message.collection.indexes();
  assert.ok(
    indexes.some(
      (index) => JSON.stringify(index.key) === JSON.stringify({ conversationId: 1, createdAt: 1, _id: 1 })
    )
  );
});
