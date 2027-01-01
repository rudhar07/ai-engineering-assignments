// Stage 2: one module-level array shared by the whole server.
// This is intentionally unsafe: the conversation ID is ignored, so chat B
// receives everything chat A said. Kept only to demonstrate the problem.
const history = [];

export const arrayMemory = {
  kind: "array",

  getHistory() {
    return history.map((message) => ({ ...message }));
  },

  saveTurn(_conversationId, userText, assistantText) {
    history.push({ role: "user", content: userText });
    history.push({ role: "assistant", content: assistantText });
  },

  // The array cannot clear one conversation, so clearing wipes everyone's history.
  clear() {
    history.length = 0;
    return true;
  },
};

// Used by tests so each test starts from an empty array.
export function resetArrayMemory() {
  history.length = 0;
}
