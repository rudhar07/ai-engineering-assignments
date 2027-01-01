// Stage 1: no memory at all. Every request only sees the system prompt
// and the current question, so follow-ups like "the previous example" fail.
export function createStatelessMemory() {
  return {
    kind: "stateless",
    getHistory() {
      return [];
    },
    saveTurn() {
      // nothing is stored
    },
    clear() {
      return false;
    },
  };
}
