import { test } from "node:test";
import assert from "node:assert/strict";
import { getUniversityInformation, listTopics } from "../src/lookup.js";
import { universityInfoTool } from "../src/tools.js";
import { SYSTEM_PROMPT } from "../src/agent.js";

test("lookup finds an existing topic", () => {
  assert.deepEqual(getUniversityInformation("fees"), {
    found: true,
    topic: "fees",
    information: "The semester fee payment deadline is December 5.",
  });
});

test("lookup ignores case and extra spaces", () => {
  assert.equal(getUniversityInformation("  LIBRARY ").topic, "library");
  assert.equal(getUniversityInformation("Library   Hours").topic, "library");
});

test("lookup maps common aliases to existing topics", () => {
  assert.equal(getUniversityInformation("exams").topic, "examination");
  assert.equal(getUniversityInformation("late submission").topic, "assignments");
});

test("lookup tolerates paraphrases the model may send", () => {
  const cases = {
    "attendance policy": "attendance",
    "Minimum Attendance Requirement": "attendance",
    "scholarship eligibility": "scholarship",
    "Merit scholarship criteria for students": "scholarship",
    "fee payment deadline": "fees",
    "FEES?": "fees",
    "end-term examination": "examination",
    "End Term Exam Schedule": "examination",
    "library opening hours": "library",
    "assignment late submission penalty": "assignments",
    "end term": "examination",
  };
  for (const [input, topic] of Object.entries(cases)) {
    const result = getUniversityInformation(input);
    assert.equal(result.found, true, input);
    assert.equal(result.topic, topic, input);
  }
});

test("paraphrase matching still rejects unrelated input", () => {
  for (const input of ["hostel wifi", "canteen menu", "example", "placement statistics", "transport bus routes", "", "   ", "!!!"]) {
    assert.equal(getUniversityInformation(input).found, false, JSON.stringify(input));
  }
});

test("unknown topic returns a not-found result with the available topics", () => {
  const result = getUniversityInformation("hostel wifi");
  assert.equal(result.found, false);
  assert.equal(result.information, undefined);
  assert.deepEqual(result.availableTopics, listTopics());
});

test("lookup reads whatever data it is given (no answers hardcoded)", () => {
  const data = [{ topic: "library", information: "The library is open 24 hours." }];
  assert.equal(getUniversityInformation("library", data).information, "The library is open 24 hours.");
});

test("tool.invoke returns JSON and logs the execution", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const out = JSON.parse(await universityInfoTool.invoke({ topic: "attendance" }));

  assert.equal(out.information, "Students must maintain a minimum attendance of 75%.");
  assert.match(log.mock.calls[0].arguments[0], /\[tool\] get_university_information topic="attendance" -> found "attendance"/);
});

test("tool.invoke with an unknown topic gives the not-found result", async (t) => {
  t.mock.method(console, "log", () => {});
  const out = JSON.parse(await universityInfoTool.invoke({ topic: "hostel wifi password" }));
  assert.equal(out.found, false);
});

test("tool.invoke rejects invalid argument types (Zod)", async () => {
  await assert.rejects(() => universityInfoTool.invoke({ topic: 123 }));
  await assert.rejects(() => universityInfoTool.invoke({ topic: "   " }));
  await assert.rejects(() => universityInfoTool.invoke({}));
});

test("system prompt lists topics but does not contain the policy text", () => {
  assert.match(SYSTEM_PROMPT, /attendance, examination, fees, library, assignments, scholarship/);
  assert.ok(!SYSTEM_PROMPT.includes("75%"));
  assert.ok(!SYSTEM_PROMPT.includes("December"));
});
