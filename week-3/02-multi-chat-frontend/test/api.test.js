import { test } from "node:test";
import assert from "node:assert/strict";
import { sendChat } from "../src/api.js";

function fakeFetch(status, body) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (body === undefined) throw new SyntaxError("no json");
        return body;
      },
    };
  };
  return { calls, fetchImpl };
}

const ID = "11111111-1111-4111-8111-111111111111";

test("sends only conversationId and prompt to /api/tutor/chat", async () => {
  const { calls, fetchImpl } = fakeFetch(200, { conversationId: ID, response: "Hi" });
  const data = await sendChat(ID, "What is a Map?", { fetchImpl });

  assert.equal(data.response, "Hi");
  assert.equal(calls[0].url, "/api/tutor/chat");
  assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[0].options.body), { conversationId: ID, prompt: "What is a Map?" });
});

test("502 from the backend becomes an error with the server message", async () => {
  const { fetchImpl } = fakeFetch(502, { error: "The AI provider failed to answer. Please try again." });
  await assert.rejects(sendChat(ID, "q", { fetchImpl }), /AI provider failed/);
});

test("non-JSON error bodies and network failures are reported", async () => {
  const { fetchImpl } = fakeFetch(500, undefined);
  await assert.rejects(sendChat(ID, "q", { fetchImpl }), /status 500/);

  const offline = async () => {
    throw new TypeError("fetch failed");
  };
  await assert.rejects(sendChat(ID, "q", { fetchImpl: offline }), /Could not reach the server/);
});

test("empty answer or wrong conversationId is not treated as success", async () => {
  const empty = fakeFetch(200, { conversationId: ID, response: "  " });
  await assert.rejects(sendChat(ID, "q", { fetchImpl: empty.fetchImpl }), /no answer/);

  const other = fakeFetch(200, { conversationId: "someone-else", response: "Hi" });
  await assert.rejects(sendChat(ID, "q", { fetchImpl: other.fetchImpl }), /different conversation/);
});
