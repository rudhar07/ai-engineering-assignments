import { GoogleGenAI } from "@google/genai";

// Builds one reusable Gemini client from environment variables.
export function createGeminiClient(env = process.env) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY. Copy .env.example to .env and add your key.");
  }
  if (!env.GEMINI_MODEL) {
    throw new Error("Missing GEMINI_MODEL in .env");
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return { ai, model: env.GEMINI_MODEL };
}
