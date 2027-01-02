import { test } from "node:test";
import assert from "node:assert/strict";
import { GoogleGenAI } from "@google/genai";
import { createGeminiClient } from "../src/gemini.js";

test("createGeminiClient reads GEMINI_API_KEY and GEMINI_MODEL and passes the key explicitly", () => {
  assert.throws(() => createGeminiClient({ GEMINI_MODEL: "m" }), /GEMINI_API_KEY/);
  assert.throws(() => createGeminiClient({ GEMINI_API_KEY: "k" }), /GEMINI_MODEL/);
  const { ai, model } = createGeminiClient({ GEMINI_API_KEY: "dummy-key", GEMINI_MODEL: "gemini-3.5-flash-lite" });
  assert.ok(ai instanceof GoogleGenAI);
  assert.equal(ai.apiKey, "dummy-key");
  assert.equal(model, "gemini-3.5-flash-lite");
});
