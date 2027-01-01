import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { AIMessage } from "@langchain/core/messages";
import { createApp } from "../src/app.js";
import { buildHelpdeskAgent } from "../src/agent.js";
import { ScriptedChatModel } from "./scriptedModel.js";

function lookup(...topics) {
  return new AIMessage({
    content: "",
    tool_calls: topics.map((topic, i) => ({ id: `call_${i}`, name: "get_university_information", args: { topic } })),
  });
}

function appWith(replies) {
  const model = new ScriptedChatModel(replies);
  return { app: createApp({ agent: buildHelpdeskAgent({ model }) }), model };
}

function toolMessages(model, turn) {
  return model.seen[turn].filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));
}

test("200: attendance question runs the tool and returns only the final answer", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const answer = "The university requires at least 75% attendance, so 70% is below the requirement. Please contact academic administration.";
  const { app, model } = appWith([lookup("attendance"), new AIMessage(answer)]);

  const res = await request(app).post("/helpdesk/chat").send({ prompt: "What happens if my attendance is 70%?" });

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { response: answer });
  // The model actually received the record from our tool.
  assert.equal(toolMessages(model, 1)[0].information, "Students must maintain a minimum attendance of 75%.");
  assert.match(log.mock.calls.map((c) => c.arguments[0]).join("\n"), /get_university_information topic="attendance"/);
  // No raw tool traffic in the HTTP body.
  assert.ok(!JSON.stringify(res.body).includes("get_university_information"));
  assert.ok(!JSON.stringify(res.body).includes("tool_calls"));
});

test("200: multi-topic question triggers one tool call per topic", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const { app, model } = appWith([
    lookup("examination", "fees"),
    new AIMessage("End-term exams begin on December 15 and the fee deadline is December 5."),
  ]);

  const res = await request(app).post("/helpdesk/chat").send({ prompt: "When are exams and fees due?" });

  assert.equal(res.status, 200);
  const results = toolMessages(model, 1);
  assert.deepEqual(results.map((r) => r.topic), ["examination", "fees"]);
  assert.equal(log.mock.calls.length, 2);
});

test("200: missing information is reported by the tool as not found", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app, model } = appWith([
    lookup("hostel wifi"),
    new AIMessage("That information is not available in the university records. Please contact the administration office."),
  ]);

  const res = await request(app).post("/helpdesk/chat").send({ prompt: "What is the hostel Wi-Fi password?" });

  assert.equal(res.status, 200);
  assert.equal(toolMessages(model, 1)[0].found, false);
});

test("400: blank or missing prompt never reaches the agent", async () => {
  const agent = { invoke: async () => assert.fail("agent should not run") };
  const app = createApp({ agent });

  for (const body of [{}, { prompt: "" }, { prompt: "   " }, { prompt: 12 }, { prompt: "x".repeat(1001) }]) {
    const res = await request(app).post("/helpdesk/chat").send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("400: malformed JSON", async () => {
  const res = await request(createApp({ agent: {} }))
    .post("/helpdesk/chat")
    .set("Content-Type", "application/json")
    .send("{bad json");
  assert.equal(res.status, 400);
});

test("502: agent throws", async () => {
  const agent = { invoke: async () => { throw new Error("API key not valid"); } };
  const res = await request(createApp({ agent })).post("/helpdesk/chat").send({ prompt: "Library hours?" });

  assert.equal(res.status, 502);
  assert.deepEqual(res.body, { error: "AI service failed to answer" });
});

test("502: empty final answer after a tool call", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app } = appWith([lookup("library"), new AIMessage({ content: [] })]);
  const res = await request(app).post("/helpdesk/chat").send({ prompt: "Can I enter the library at 9 PM?" });

  assert.equal(res.status, 502);
});
