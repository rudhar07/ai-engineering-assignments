// Stage 3: a Map keyed by conversation ID. Each ID gets its own array of
// { role, content } messages. Everything lives in RAM and is lost on restart.
export function createMapMemory() {
  const conversations = new Map();

  return {
    kind: "map",

    // Unseen IDs simply have an empty history. Return a copy so callers
    // cannot change the stored array by accident.
    getHistory(conversationId) {
      const messages = conversations.get(conversationId) ?? [];
      return messages.map((message) => ({ ...message }));
    },

    // Called only after the model returned a non-empty answer.
    saveTurn(conversationId, userText, assistantText) {
      if (!conversations.has(conversationId)) {
        conversations.set(conversationId, []);
      }
      conversations.get(conversationId).push(
        { role: "user", content: userText },
        { role: "assistant", content: assistantText }
      );
    },

    clear(conversationId) {
      return conversations.delete(conversationId);
    },

    has(conversationId) {
      return conversations.has(conversationId);
    },

    size() {
      return conversations.size;
    },
  };
}
