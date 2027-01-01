import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export function createGeminiModel() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY in .env");
  }

  return new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    apiKey: process.env.GEMINI_API_KEY,
    temperature: 0.4,
    maxRetries: 2,
    maxOutputTokens: 2048,
  });
}
