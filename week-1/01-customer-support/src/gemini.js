import { GoogleGenAI } from "@google/genai";

// Builds one reusable Gemini client from environment variables.
export function createGeminiClient(env = process.env) {
  if (!env.GOOGLE_API_KEY) {
    throw new Error("Missing GOOGLE_API_KEY. Copy .env.example to .env and add your key.");
  }
  if (!env.GEMINI_MODEL) {
    throw new Error("Missing GEMINI_MODEL in .env");
  }

  const ai = new GoogleGenAI({ apiKey: env.GOOGLE_API_KEY });
  return { ai, model: env.GEMINI_MODEL };
}
