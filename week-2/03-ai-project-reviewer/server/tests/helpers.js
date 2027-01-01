import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { setModel } from "../services/llm.service.js";

let mongod;

export async function startDb() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongod.stop();
}

export async function clearDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

// A stand-in for the Gemini model. It records every call so tests can check
// the prompt, and returns whatever reply the test asks for.
export function useFakeModel(reply = "Criterion: Functionality\nObservations: fake") {
  const fake = {
    calls: [],
    async invoke(messages) {
      fake.calls.push(messages);
      if (reply instanceof Error) throw reply;
      return { content: reply };
    },
  };
  setModel(fake);
  return fake;
}

export function userPrompt(fake, index = 0) {
  return fake.calls[index].find((m) => m.role === "user").content;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function systemPrompt(fake, index = 0) {
  return fake.calls[index].find((m) => m.role === "system").content;
}
