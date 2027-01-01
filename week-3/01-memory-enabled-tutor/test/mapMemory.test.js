import { test } from "node:test";
import assert from "node:assert/strict";
import { createMapMemory } from "../src/memory/mapMemory.js";

test("unseen conversation IDs have an empty history", () => {
  const memory = createMapMemory();
  assert.deepEqual(memory.getHistory("never-used"), []);
  assert.equal(memory.has("never-used"), false);
});

test("saveTurn stores the user and assistant messages in order", () => {
  const memory = createMapMemory();
  memory.saveTurn("chat-1", "What is a closure?", "A function that remembers its scope.");
  memory.saveTurn("chat-1", "Show an example", "function counter() { ... }");

  assert.deepEqual(memory.getHistory("chat-1"), [
    { role: "user", content: "What is a closure?" },
    { role: "assistant", content: "A function that remembers its scope." },
    { role: "user", content: "Show an example" },
    { role: "assistant", content: "function counter() { ... }" },
  ]);
});

test("getHistory returns a copy, not the stored array", () => {
  const memory = createMapMemory();
  memory.saveTurn("chat-1", "hi", "hello");

  const copy = memory.getHistory("chat-1");
  copy.push({ role: "user", content: "injected" });
  copy[0].content = "changed";

  assert.deepEqual(memory.getHistory("chat-1"), [
    { role: "user", content: "hi" },
    { role: "assistant", content: "hello" },
  ]);
});

test("clear removes one conversation and leaves the others", () => {
  const memory = createMapMemory();
  memory.saveTurn("chat-a", "A question", "A answer");
  memory.saveTurn("chat-b", "B question", "B answer");

  assert.equal(memory.clear("chat-a"), true);
  assert.deepEqual(memory.getHistory("chat-a"), []);
  assert.equal(memory.getHistory("chat-b").length, 2);
  assert.equal(memory.size(), 1);
});
