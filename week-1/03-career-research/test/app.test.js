import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { AIMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import { createApp } from "../src/app.js";
import { buildCareerAgent } from "../src/agent.js";
import { ScriptedChatModel } from "./scriptedModel.js";

const profile = {
  targetRole: "Backend Developer",
  currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"],
  experienceLevel: "Fresher",
  location: "India",
};

const searchResults = {
  results: [
    { title: "Backend Developer jobs", url: "https://jobs.example.com/backend-india", content: "Node.js, SQL, Docker, REST APIs" },
    { title: "Fresher backend roles", url: "https://careers.example.org/freshers/", content: "Git, testing, cloud basics" },
  ],
};

function fakeTavily(response) {
  const queries = [];
  return {
    queries,
    invoke: async ({ query }) => {
      queries.push(query);
      if (response instanceof Error) throw response;
      return response;
    },
  };
}

function searchCall(query, id = "call_1") {
  return new AIMessage({ content: "", tool_calls: [{ id, name: "tavily_search", args: { query } }] });
}

const finalReport = `1. Current market requirements (from search)
Postings ask for Node.js, SQL, Docker and REST APIs.
2. Your existing strengths
JavaScript, Node.js, Express, MongoDB.
3. Skill gaps and priorities
SQL, Docker, testing.
4. Learning roadmap (week by week)
Week 1: SQL. Week 2: Docker. Week 3: testing. Week 4: deploy a project.
5. Project recommendations
A REST API with auth and tests.
6. Sources
https://jobs.example.com/backend-india
https://careers.example.org/freshers/`;

function appWith(replies, tavily) {
  const model = new ScriptedChatModel(replies);
  const agent = buildCareerAgent({ model, tavily });
  return { app: createApp({ agent }), model };
}

test("200: agent searches, tool is logged and only the final text is returned", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  const tavily = fakeTavily(searchResults);
  const { app } = appWith([searchCall("backend developer fresher requirements India"), new AIMessage(finalReport)], tavily);

  const res = await request(app).post("/career/analyze").send(profile);

  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body), ["response"]);
  assert.equal(res.body.response, finalReport);
  assert.deepEqual(tavily.queries, ["backend developer fresher requirements India"]);
  // Raw tool traffic must not leak to the client.
  const body = JSON.stringify(res.body);
  assert.ok(!body.includes("tool_calls"));
  assert.ok(!body.includes('"status":"ok"'));
  assert.ok(!body.includes("cloud basics"));
  // Tool execution shows up in the terminal.
  const logged = log.mock.calls.map((c) => c.arguments.join(" ")).join("\n");
  assert.match(logged, /\[tool\] tavily_search called with query: "backend developer fresher requirements India"/);
});

test("200: profile is sent as data with the requested roadmap length (bonus weeksAvailable)", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app, model } = appWith([searchCall("frontend developer jobs Germany"), new AIMessage("Report")], fakeTavily(searchResults));

  const res = await request(app)
    .post("/career/analyze")
    .send({ targetRole: "Frontend Developer", currentSkills: ["React"], experienceLevel: "Junior", location: "Germany", weeksAvailable: 6 });

  assert.equal(res.status, 200);
  const userMessage = model.seen[0].find((m) => m.type === "human").content;
  assert.match(userMessage, /6-week roadmap/);
  assert.match(userMessage, /"location": "Germany"/);
  assert.match(userMessage, /"React"/);
});

test("200: search failure is disclosed, not hidden", async (t) => {
  t.mock.method(console, "log", () => {});
  const tavily = fakeTavily({ error: "Unauthorized: missing or invalid API key" });
  const { app, model } = appWith(
    [searchCall("ai engineer fresher India"), new AIMessage("I could not retrieve current postings, so this plan is general.")],
    tavily
  );

  const res = await request(app)
    .post("/career/analyze")
    .send({ ...profile, targetRole: "AI Engineer", currentSkills: [] });

  assert.equal(res.status, 200);
  assert.match(res.body.response, /Note: the web search failed/);
  // The model was told the search failed.
  const toolMsg = model.seen[1].find((m) => m.type === "tool");
  assert.match(toolMsg.content, /"status":"failed"/);
});

test("200: answer without any search gets a disclosure note", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app } = appWith([new AIMessage("Learn SQL and Docker.")], fakeTavily(searchResults));

  const res = await request(app).post("/career/analyze").send(profile);

  assert.equal(res.status, 200);
  assert.match(res.body.response, /no web search was run/);
});

test("200: links that were not in the search results are flagged", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app } = appWith(
    [searchCall("backend jobs India"), new AIMessage("See https://jobs.example.com/backend-india and https://made-up.example.net/job.")],
    fakeTavily(searchResults)
  );

  const res = await request(app).post("/career/analyze").send(profile);

  assert.equal(res.status, 200);
  assert.match(res.body.response, /could not be verified: https:\/\/made-up\.example\.net\/job$/);
  assert.ok(!res.body.response.includes("verified: https://jobs.example.com"));
});

test("400: missing target role never invokes the agent", async () => {
  let invoked = false;
  const agent = { invoke: async () => { invoked = true; } };
  const { targetRole, ...rest } = profile;

  const res = await request(createApp({ agent })).post("/career/analyze").send(rest);

  assert.equal(res.status, 400);
  assert.deepEqual(res.body.details, ["targetRole must be a non-empty string"]);
  assert.equal(invoked, false);
});

test("400: currentSkills must be an array of strings", async () => {
  const agent = { invoke: async () => assert.fail("should not run") };
  const app = createApp({ agent });

  const notArray = await request(app).post("/career/analyze").send({ ...profile, currentSkills: "React" });
  const badItem = await request(app).post("/career/analyze").send({ ...profile, currentSkills: ["React", 3] });
  const badWeeks = await request(app).post("/career/analyze").send({ ...profile, weeksAvailable: 0 });

  assert.equal(notArray.status, 400);
  assert.equal(badItem.status, 400);
  assert.equal(badWeeks.status, 400);
});

test("502: agent run throws (e.g. Gemini down)", async () => {
  const agent = { invoke: async () => { throw new Error("503 from Gemini"); } };
  const res = await request(createApp({ agent })).post("/career/analyze").send(profile);

  assert.equal(res.status, 502);
  assert.equal(res.body.error, "AI service failed to produce an analysis");
});

test("502: empty final answer", async (t) => {
  t.mock.method(console, "log", () => {});
  const { app } = appWith([searchCall("q backend"), new AIMessage("")], fakeTavily(searchResults));
  const res = await request(app).post("/career/analyze").send(profile);

  assert.equal(res.status, 502);
});

test("502: run that ends on a tool call or tool result is not returned", async () => {
  const agent = {
    invoke: async () => ({
      messages: [new HumanMessage("hi"), searchCall("x"), new ToolMessage({ content: "{}", tool_call_id: "call_1", name: "tavily_search" })],
    }),
  };
  const res = await request(createApp({ agent })).post("/career/analyze").send(profile);

  assert.equal(res.status, 502);
  assert.ok(!JSON.stringify(res.body).includes("tavily_search"));
});
