// Runs a few synthetic turns against an in-memory MongoDB with a fake model,
// then prints the stored documents and the messages built for the next call.
// No API key or real database needed:  npm run demo:records
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../src/app.js";
import { connectDB, disconnectDB } from "../src/db.js";
import Conversation from "../src/models/Conversation.js";
import Message from "../src/models/Message.js";
import { getHistory } from "../src/services/conversationStore.js";
import { buildModelMessages } from "../src/context.js";

const mongod = await MongoMemoryServer.create();
await connectDB(mongod.getUri("week3_demo"));

let n = 0;
const fakeModel = {
  async invoke() {
    n += 1;
    return { text: `(fake reply ${n})` };
  },
};
const app = createApp({ model: fakeModel });

const turns = [
  ["chat-js", "My preferred language is JavaScript. What is a closure?"],
  ["chat-py", "My preferred language is Python. What is a list comprehension?"],
  ["chat-js", "Simplify the previous example."],
];
for (const [conversationId, prompt] of turns) {
  await request(app).post("/api/tutor/chat").send({ conversationId, prompt });
}

const print = (label, value) => console.log(`\n${label}\n${JSON.stringify(value, null, 2)}`);

print("db.conversations", await Conversation.find().sort({ updatedAt: -1 }).lean());
print("db.messages", await Message.find().sort({ createdAt: 1, _id: 1 }).lean());
print("GET /api/conversations", (await request(app).get("/api/conversations")).body);
print("GET /api/conversations/chat-js/messages", (await request(app).get("/api/conversations/chat-js/messages")).body);

const history = await getHistory("chat-js");
const next = buildModelMessages("<tutor system prompt>", history, "Now show it with an arrow function.");
print("Model input for the next chat-js turn", next);

await disconnectDB();
await mongod.stop();
