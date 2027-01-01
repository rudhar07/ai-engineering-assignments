import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDB } from "../../src/db.js";
import Conversation from "../../src/models/Conversation.js";
import Message from "../../src/models/Message.js";

// Starts a throwaway MongoDB in RAM for one test file.
export async function startTestDb() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri("week3_test");
  await connectDB(uri, { serverSelectionTimeoutMS: 1500 });
  await Promise.all([Conversation.init(), Message.init()]);
  return { mongod, uri };
}

export async function clearTestDb() {
  await Promise.all([Conversation.deleteMany({}), Message.deleteMany({})]);
}

export async function stopTestDb(mongod) {
  await mongoose.disconnect();
  await mongod.stop();
}
