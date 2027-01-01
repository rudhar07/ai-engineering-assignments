// A stand-in for the Gemini model. It records a copy of every message list
// it receives so tests can check exactly what the model would have seen.
export function createFakeModel(reply = (messages, callNumber) => `Fake answer ${callNumber}`) {
  const calls = [];

  return {
    calls,
    async invoke(messages) {
      calls.push(structuredClone(messages));
      const text = typeof reply === "function" ? reply(messages, calls.length) : reply;
      return { content: text, text };
    },
  };
}

export function createFailingModel(error = new Error("provider unavailable")) {
  const calls = [];
  return {
    calls,
    async invoke(messages) {
      calls.push(structuredClone(messages));
      throw error;
    },
  };
}

// Answers "which language" questions only if an earlier message in the
// request mentions a preferred language. It has no memory of its own,
// so it can only "remember" what the app sends it.
export function languageRecallReply(messages) {
  const question = messages.at(-1).content;
  if (!/which language/i.test(question)) return "Noted.";

  const earlier = messages.slice(1, -1);
  for (const message of earlier) {
    const match = message.content.match(/preferred language is (\w+)/i);
    if (match) return `Your preferred language is ${match[1]}.`;
  }
  return "You have not told me a preferred language yet.";
}
