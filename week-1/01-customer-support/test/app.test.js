import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

// Fake Gemini client with the same shape as GoogleGenAI: ai.models.generateContent().
function fakeAi(handler) {
  const calls = [];
  return {
    calls,
    models: {
      generateContent: async (req) => {
        calls.push(req);
        return handler(req);
      },
    },
  };
}

const validBody = {
  customerName: "Rahul",
  complaint: "I received a damaged product yesterday.",
  tone: "professional",
};

test("200: returns only the generated text in the response field", async () => {
  const ai = fakeAi(() => ({
    text: "  Dear Rahul, damaged products are eligible for replacement after verification.  ",
    candidates: [{ some: "sdk internals" }],
  }));
  const res = await request(createApp({ ai, model: "test-model" }))
    .post("/support/reply")
    .send(validBody);

  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body), ["response"]);
  assert.equal(
    res.body.response,
    "Dear Rahul, damaged products are eligible for replacement after verification."
  );
});

test("200: prompt carries policy, tone, name and complaint in labelled sections", async () => {
  const ai = fakeAi(() => ({ text: "ok" }));
  await request(createApp({ ai, model: "test-model" }))
    .post("/support/reply")
    .send({ ...validBody, tone: "Apologetic" });

  assert.equal(ai.calls.length, 1);
  const { model, contents, config } = ai.calls[0];
  assert.equal(model, "test-model");
  assert.match(contents, /### COMPANY POLICY/);
  assert.match(contents, /Returns are accepted within seven days of delivery/);
  assert.match(contents, /Orders may be cancelled only before shipment/);
  assert.match(contents, /### REQUESTED TONE\napologetic/);
  assert.match(contents, /I received a damaged product yesterday\./);
  assert.match(config.systemInstruction, /Never invent new policies/);
});

test("400: empty complaint never reaches the model", async () => {
  const ai = fakeAi(() => ({ text: "should not be called" }));
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .send({ ...validBody, complaint: "   " });

  assert.equal(res.status, 400);
  assert.ok(res.body.details.includes("complaint must be a non-empty string"));
  assert.equal(ai.calls.length, 0);
});

test("400: unsupported tone is rejected", async () => {
  const ai = fakeAi(() => ({ text: "x" }));
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .send({ ...validBody, tone: "angry" });

  assert.equal(res.status, 400);
  assert.match(res.body.details[0], /tone must be one of: professional, friendly, apologetic/);
  assert.equal(ai.calls.length, 0);
});

test("400: missing and non-string fields are all reported", async () => {
  const ai = fakeAi(() => ({ text: "x" }));
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .send({ customerName: 42 });

  assert.equal(res.status, 400);
  assert.equal(res.body.details.length, 3);
  assert.equal(ai.calls.length, 0);
});

test("400: malformed JSON body", async () => {
  const ai = fakeAi(() => ({ text: "x" }));
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .set("Content-Type", "application/json")
    .send('{"customerName": "Rahul",');

  assert.equal(res.status, 400);
  assert.equal(res.body.error, "Request body must be valid JSON");
});

test("502: upstream Gemini failure returns a generic error", async () => {
  const ai = fakeAi(() => {
    throw new Error("network down");
  });
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .send(validBody);

  assert.equal(res.status, 502);
  assert.equal(res.body.error, "AI service failed to generate a reply");
  assert.ok(!JSON.stringify(res.body).includes("network down"));
});

test("502: empty model answer is treated as a failure", async () => {
  const ai = fakeAi(() => ({ text: "   " }));
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .send(validBody);

  assert.equal(res.status, 502);
});

test("502: missing text field in SDK result", async () => {
  const ai = fakeAi(() => ({ candidates: [] }));
  const res = await request(createApp({ ai, model: "m" }))
    .post("/support/reply")
    .send(validBody);

  assert.equal(res.status, 502);
});
