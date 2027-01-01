import { test } from "node:test";
import assert from "node:assert/strict";
import { extractText } from "../src/extractText.js";
import { validateEvaluationRequest } from "../src/validate.js";
import { createChatModel } from "../src/llm.js";

test("extractText handles strings, part arrays and junk", () => {
  assert.equal(extractText({ content: "  hi " }), "hi");
  assert.equal(extractText({ content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] }), "ab");
  assert.equal(extractText({ content: [{ type: "image_url", image_url: "x" }] }), "");
  assert.equal(extractText(undefined), "");
});

test("validation trims values and keeps the optional reference answer", () => {
  const { value } = validateEvaluationRequest({
    topic: " JS ",
    difficulty: "beginner",
    question: "Q?",
    candidateAnswer: " A ",
    referenceAnswer: " R ",
  });
  assert.deepEqual(value, { topic: "JS", difficulty: "beginner", question: "Q?", candidateAnswer: "A", referenceAnswer: "R" });
});

test("createChatModel refuses to start without an API key", () => {
  assert.throws(() => createChatModel({ GEMINI_MODEL: "m" }), /GOOGLE_API_KEY/);
  assert.throws(() => createChatModel({ GOOGLE_API_KEY: "k" }), /GEMINI_MODEL/);
});
