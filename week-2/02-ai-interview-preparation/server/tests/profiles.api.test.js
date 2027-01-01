import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../app.js";
import InterviewProfile from "../models/InterviewProfile.js";
import { startDb, stopDb, clearDb } from "./helpers.js";

const app = createApp();

before(startDb);
after(stopDb);
beforeEach(clearDb);

test("creates a valid profile and lists it", async () => {
  const res = await request(app)
    .post("/api/profiles")
    .send({ role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "browser APIs"] })
    .expect(201);
  assert.equal(res.body.role, "Frontend Developer");
  assert.equal(await InterviewProfile.countDocuments(), 1);

  const list = await request(app).get("/api/profiles").expect(200);
  assert.equal(list.body.length, 1);
  assert.deepEqual(list.body[0].topics, ["JavaScript", "React", "browser APIs"]);
});

test("rejects bad profiles with 400", async () => {
  const bad = [
    { role: "Frontend Developer", experienceLevel: "Intermediate", topics: [] },
    { role: "Frontend Developer", experienceLevel: "Expert", topics: ["React"] },
    { role: "", experienceLevel: "Beginner", topics: ["React"] },
    { role: "Frontend Developer", experienceLevel: "Beginner", topics: "React" },
    { role: "Frontend Developer", experienceLevel: "Beginner", topics: ["  "] },
  ];
  for (const body of bad) {
    await request(app).post("/api/profiles").send(body).expect(400);
  }
  assert.equal(await InterviewProfile.countDocuments(), 0);
});

test("reviews route gives 400 for a bad ID and 404 for an unknown profile", async () => {
  await request(app).get("/api/profiles/not-an-id/reviews").expect(400);
  await request(app).get("/api/profiles/64b000000000000000000000/reviews").expect(404);
});
