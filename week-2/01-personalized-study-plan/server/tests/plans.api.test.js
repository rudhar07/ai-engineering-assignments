import { test, before, after, beforeEach, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../app.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { startDb, stopDb, clearDb, useFakeModel, userPrompt, utcDate, wait } from "./helpers.js";

const app = createApp();

before(startDb);
after(stopDb);
beforeEach(clearDb);

function seedReactGoal(overrides = {}) {
  return StudyGoal.create({
    subject: "React",
    topics: ["Hooks", "Routing", "Redux"],
    deadline: utcDate(4),
    hoursPerDay: 1.5,
    proficiency: "Beginner",
    ...overrides,
  });
}

describe("POST /api/plans/preview", () => {
  test("uses the saved goal for a 5 day, 7.5 hour plan and saves nothing", async () => {
    const fake = useFakeModel("Day 1: Hooks basics (1.5 h)\nDay 5: Revision");
    const goal = await seedReactGoal();

    // hoursPerDay and deadline in the body must be ignored
    const res = await request(app)
      .post("/api/plans/preview")
      .send({ goalId: goal.id, hoursPerDay: 10, deadline: "2099-01-01" })
      .expect(200);

    assert.equal(res.body.goalId, goal.id);
    assert.equal(res.body.days, 5);
    assert.equal(res.body.availableHours, 7.5);
    assert.equal(res.body.goalVersion, goal.updatedAt.toISOString());
    assert.match(res.body.generatedPlan, /Day 1/);

    const prompt = userPrompt(fake);
    assert.match(prompt, /Topics: Hooks, Routing, Redux/);
    assert.match(prompt, /Proficiency: Beginner/);
    assert.match(prompt, /Hours per day: 1.5/);
    assert.match(prompt, /Total available hours: 7.5/);
    assert.match(prompt, new RegExp(`Deadline \\(UTC date\\): ${utcDate(4).toISOString().slice(0, 10)}`));
    assert.doesNotMatch(prompt, /2099/);

    assert.equal(await StudyPlan.countDocuments(), 0);
  });

  test("deadline today gives a one day plan", async () => {
    const fake = useFakeModel("Day 1: everything");
    const goal = await seedReactGoal({ deadline: utcDate(0) });
    const res = await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(200);
    assert.equal(res.body.days, 1);
    assert.equal(res.body.availableHours, 1.5);
    assert.match(userPrompt(fake), /Study days, today and the deadline included: 1/);
  });

  test("past deadline is rejected with 400 before the model is called", async () => {
    const fake = useFakeModel();
    const goal = await seedReactGoal({ deadline: utcDate(-1) });
    const res = await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(400);
    assert.match(res.body.error, /passed/);
    assert.equal(fake.calls.length, 0);
  });

  test("deadline more than 30 days away is rejected with 400 and no model call", async () => {
    const fake = useFakeModel();
    const goal = await seedReactGoal({ deadline: utcDate(30) }); // 31 inclusive days
    await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(400);
    assert.equal(fake.calls.length, 0);
  });

  test("regenerating twice still creates no StudyPlan documents", async () => {
    const fake = useFakeModel("Day 1: draft");
    const goal = await seedReactGoal();
    await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(200);
    await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(200);
    assert.equal(fake.calls.length, 2);
    assert.equal(await StudyPlan.countDocuments(), 0);
  });

  test("invalid ID gives 400 and unknown ID gives 404, no model call", async () => {
    const fake = useFakeModel();
    await request(app).post("/api/plans/preview").send({ goalId: "abc" }).expect(400);
    await request(app).post("/api/plans/preview").send({}).expect(400);
    await request(app)
      .post("/api/plans/preview")
      .send({ goalId: "64b000000000000000000000" })
      .expect(404);
    assert.equal(fake.calls.length, 0);
  });

  test("empty model answer gives 502", async () => {
    useFakeModel("   ");
    const goal = await seedReactGoal();
    const res = await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(502);
    assert.match(res.body.error, /empty/);
  });

  test("provider error gives 502", async () => {
    useFakeModel(new Error("quota exceeded"));
    const goal = await seedReactGoal();
    const res = await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(502);
    assert.doesNotMatch(res.body.error, /quota/);
  });

  test("database failure gives 500", async (t) => {
    useFakeModel();
    t.mock.method(StudyGoal, "findById", () => Promise.reject(new Error("connection lost")));
    const res = await request(app)
      .post("/api/plans/preview")
      .send({ goalId: "64b000000000000000000000" })
      .expect(500);
    assert.equal(res.body.error, "Server or database error");
  });
});

describe("POST /api/plans/confirm", () => {
  async function previewFor(goal) {
    const res = await request(app).post("/api/plans/preview").send({ goalId: goal.id }).expect(200);
    return res.body;
  }

  test("saves one AI plan with the approved text and does not call the model again", async () => {
    const fake = useFakeModel("Day 1: Hooks (1.5 h)");
    const goal = await seedReactGoal();
    const preview = await previewFor(goal);
    const edited = preview.generatedPlan + "\nMy own note: revise useEffect.";

    const res = await request(app)
      .post("/api/plans/confirm")
      .send({ goalId: goal.id, goalVersion: preview.goalVersion, generatedPlan: edited })
      .expect(201);

    assert.equal(res.body.source, "ai");
    assert.equal(res.body.goalId, goal.id);
    assert.equal(res.body.generatedPlan, edited);
    assert.equal(fake.calls.length, 1);

    const saved = await StudyPlan.find();
    assert.equal(saved.length, 1);
    assert.equal(saved[0].goalId.toString(), goal.id);
    assert.equal(saved[0].generatedPlan, edited);
    assert.equal(saved[0].title, "AI Study Plan: React");
  });

  test("goal edited after preview gives 409 and saves nothing", async () => {
    useFakeModel("Day 1: Hooks");
    const goal = await seedReactGoal();
    const preview = await previewFor(goal);
    await wait(5);
    await request(app).patch(`/api/goals/${goal.id}`).send({ hoursPerDay: 3 }).expect(200);

    const res = await request(app)
      .post("/api/plans/confirm")
      .send({ goalId: goal.id, goalVersion: preview.goalVersion, generatedPlan: preview.generatedPlan })
      .expect(409);
    assert.match(res.body.error, /new preview/);
    assert.equal(await StudyPlan.countDocuments(), 0);
  });

  test("blank text, oversized text or missing version gives 400", async () => {
    useFakeModel();
    const goal = await seedReactGoal();
    const version = goal.updatedAt.toISOString();
    const send = (body) => request(app).post("/api/plans/confirm").send(body);

    await send({ goalId: goal.id, goalVersion: version, generatedPlan: "   " }).expect(400);
    await send({ goalId: goal.id, goalVersion: version, generatedPlan: "x".repeat(50001) }).expect(400);
    await send({ goalId: goal.id, generatedPlan: "Day 1: ok" }).expect(400);
    await send({ goalId: "nope", goalVersion: version, generatedPlan: "Day 1: ok" }).expect(400);
    assert.equal(await StudyPlan.countDocuments(), 0);
  });

  test("unknown goal gives 404 on confirm", async () => {
    await request(app)
      .post("/api/plans/confirm")
      .send({
        goalId: "64b000000000000000000000",
        goalVersion: new Date().toISOString(),
        generatedPlan: "Day 1: ok",
      })
      .expect(404);
  });

  test("confirm re-checks the date rules against the database", async () => {
    useFakeModel();
    // Simulates a preview made yesterday for a goal whose deadline was yesterday.
    const goal = await seedReactGoal({ deadline: utcDate(-1) });
    await request(app)
      .post("/api/plans/confirm")
      .send({ goalId: goal.id, goalVersion: goal.updatedAt.toISOString(), generatedPlan: "Day 1: ok" })
      .expect(400);
    assert.equal(await StudyPlan.countDocuments(), 0);
  });
});
