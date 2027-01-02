import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";

export function createChatModel(env = process.env) {
  if (!env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY. Copy .env.example to .env and add your key.");
  if (!env.GEMINI_MODEL) throw new Error("Missing GEMINI_MODEL in .env");

  return new ChatGoogle({
    model: env.GEMINI_MODEL,
    apiKey: env.GEMINI_API_KEY,
    temperature: 0.3,
    maxRetries: 2,
  });
}

export function createTavily(env = process.env) {
  if (!env.TAVILY_API_KEY) throw new Error("Missing TAVILY_API_KEY in .env");

  return new TavilySearch({
    tavilyApiKey: env.TAVILY_API_KEY,
    maxResults: 5,
    topic: "general",
    searchDepth: "basic",
  });
}
