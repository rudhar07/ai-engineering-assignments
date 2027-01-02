import { ChatGoogle } from "@langchain/google";

// One reusable chat model for the whole app.
export function createChatModel(env = process.env) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY. Copy .env.example to .env and add your key.");
  }
  if (!env.GEMINI_MODEL) {
    throw new Error("Missing GEMINI_MODEL in .env");
  }

  return new ChatGoogle({
    model: env.GEMINI_MODEL,
    apiKey: env.GEMINI_API_KEY,
    temperature: 0.2,
    maxRetries: 2,
  });
}
