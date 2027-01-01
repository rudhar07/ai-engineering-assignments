import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

// Builds the Gemini chat model from environment variables.
// Only called the first time the app needs the model, so tests never need a key.
export function createGeminiModel() {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error("Missing GOOGLE_API_KEY in .env");
  }
  return new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    apiKey: process.env.GOOGLE_API_KEY,
    temperature: 0.2,
    maxRetries: 2,
    maxOutputTokens: 3000,
  });
}
