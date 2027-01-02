import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import { validateCareerRequest } from "../src/validate.js";
import { extractFinalText } from "../src/extract.js";
import { createSearchTool, summariseSearches, findUrls } from "../src/search.js";
import { addEvidenceNotes } from "../src/careerService.js";
import { SYSTEM_PROMPT } from "../src/agent.js";

test("validation accepts an empty skills array and defaults to 4 weeks", () => {
  const { value } = validateCareerRequest({ targetRole: "AI Engineer", currentSkills: [], experienceLevel: "Fresher", location: "Pune" });
  assert.deepEqual(value.currentSkills, []);
  assert.equal(value.weeksAvailable, 4);
});

test("system prompt says an empty currentSkills array means a beginner", () => {
  assert.match(SYSTEM_PROMPT, /currentSkills is an empty array/);
  assert.match(SYSTEM_PROMPT, /complete beginner/);
});

test("validation trims and de-duplicates skills", () => {
  const { value } = validateCareerRequest({ targetRole: "x", currentSkills: [" React ", "React"], experienceLevel: "y", location: "z" });
  assert.deepEqual(value.currentSkills, ["React"]);
});

test("extractFinalText returns the last AI text and ignores tool traffic", () => {
  const messages = [
    new HumanMessage("q"),
    new AIMessage({ content: "", tool_calls: [{ id: "1", name: "tavily_search", args: { query: "x" } }] }),
    new ToolMessage({ content: '{"results":[]}', tool_call_id: "1", name: "tavily_search" }),
    new AIMessage({ content: [{ type: "text", text: "Final " }, { type: "text", text: "answer" }] }),
  ];
  assert.equal(extractFinalText(messages), "Final answer");
  assert.equal(extractFinalText(messages.slice(0, 3)), "");
  assert.equal(extractFinalText(messages.slice(0, 2)), "");
  assert.equal(extractFinalText([]), "");
});

test("search tool returns compact results and logs the query", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const searchTool = createSearchTool({
    invoke: async () => ({ results: [{ title: "T", url: "https://a.example/x", content: "y".repeat(900), score: 0.9 }] }),
  });

  const out = JSON.parse(await searchTool.invoke({ query: "node jobs" }));

  assert.equal(out.status, "ok");
  assert.deepEqual(Object.keys(out.results[0]), ["title", "url", "snippet"]);
  assert.equal(out.results[0].snippet.length, 500);
  assert.match(log.mock.calls[0].arguments[0], /tavily_search called with query: "node jobs"/);
});

test("search tool turns a thrown error into a failed result", async (t) => {
  t.mock.method(console, "log", () => {});
  const searchTool = createSearchTool({ invoke: async () => { throw new Error("timeout"); } });
  const out = JSON.parse(await searchTool.invoke({ query: "node jobs" }));
  assert.equal(out.status, "failed");
});

test("search tool rejects invalid input through its Zod schema", async () => {
  const searchTool = createSearchTool({ invoke: async () => ({ results: [] }) });
  await assert.rejects(() => searchTool.invoke({ query: 42 }));
});

test("summariseSearches and evidence notes", () => {
  const messages = [
    new ToolMessage({ content: JSON.stringify({ status: "ok", results: [{ url: "https://a.example/x/" }] }), tool_call_id: "1", name: "tavily_search" }),
  ];
  const summary = summariseSearches(messages);
  assert.equal(summary.calls, 1);
  assert.ok(summary.urls.has("https://a.example/x"));

  assert.deepEqual(findUrls("see (https://a.example/x)."), ["https://a.example/x"]);
  assert.equal(addEvidenceNotes("Read https://a.example/x.", summary), "Read https://a.example/x.");
});
