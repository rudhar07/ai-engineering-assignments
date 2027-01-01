import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDB, disconnectDB } from "../src/db.js";
import Message from "../src/models/Message.js";
import { createFakeModel, languageRecallReply } from "./helpers/fakeModel.js";
import { startTestDb, stopTestDb } from "./helpers/db.js";

let mongod;
let uri;

before(async () => {
  ({ mongod, uri } = await startTestDb());
});
after(async () => stopTestDb(mongod));

function chat(app, conversationId, prompt) {
  return request(app).post("/api/tutor/chat").send({ conversationId, prompt });
}

test("history survives a backend restart (new app, new connection, same database)", async () => {
  const firstModel = createFakeModel(languageRecallReply);
  const firstApp = createApp({ model: firstModel });
  await chat(firstApp, "chat-a", "My preferred language is JavaScript.");
  await chat(firstApp, "chat-b", "My preferred language is Python.");

  // "Restart": drop the connection, then start a fresh app and model.
  await disconnectDB();
  await connectDB(uri, { serverSelectionTimeoutMS: 1500 });
  const secondModel = createFakeModel(languageRecallReply);
  const secondApp = createApp({ model: secondModel });

  const res = await chat(secondApp, "chat-a", "Which language do I prefer?");
  assert.equal(res.status, 200);
  assert.equal(res.body.response, "Your preferred language is JavaScript.");

  // The new model instance received the history stored before the restart,
  // and nothing from chat-b.
  assert.deepEqual(secondModel.calls[0].slice(1), [
    { role: "user", content: "My preferred language is JavaScript." },
    { role: "assistant", content: "Noted." },
    { role: "user", content: "Which language do I prefer?" },
  ]);

  const list = await request(secondApp).get("/api/conversations");
  assert.deepEqual(list.body.map((c) => c.id).sort(), ["chat-a", "chat-b"]);
});

test("failed database reads and writes return 500, not success", async () => {
  const model = createFakeModel();
  const brokenRead = {
    getHistory: async () => {
      throw new Error("read failed");
    },
    saveTurn: async () => {},
    listConversations: async () => {
      throw new Error("read failed");
    },
    conversationExists: async () => {
      throw new Error("read failed");
    },
  };
  const app = createApp({ model, store: brokenRead });

  assert.equal((await chat(app, "chat-1", "hi")).status, 500);
  assert.equal(model.calls.length, 0); // no model call without history
  assert.equal((await request(app).get("/api/conversations")).status, 500);
  assert.equal((await request(app).get("/api/conversations/chat-1/messages")).status, 500);

  const brokenWrite = {
    ...brokenRead,
    getHistory: async () => [],
    saveTurn: async () => {
      throw new Error("write failed");
    },
  };
  const res = await chat(createApp({ model, store: brokenWrite }), "chat-1", "hi");
  assert.equal(res.status, 500);
  assert.ok(!("response" in res.body));
});

test("database actually down: chat and history routes answer 500", async () => {
  const app = createApp({ model: createFakeModel() });
  const before = await Message.countDocuments();
  assert.ok(before > 0);

  await mongod.stop({ doCleanup: false });

  const res = await chat(app, "chat-a", "Is the database there?");
  assert.equal(res.status, 500);
  assert.equal(res.body.error, "Could not load conversation history.");

  const list = await request(app).get("/api/conversations");
  assert.equal(list.status, 500);
});
