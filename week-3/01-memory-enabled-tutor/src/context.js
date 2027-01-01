// Builds the exact list of messages sent to the model:
//   1. the system prompt (kept separate, never stored in history)
//   2. earlier user/assistant messages of this conversation, oldest first
//   3. the current question, exactly once
export function buildModelMessages(systemPrompt, history, userMessage) {
  return [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: userMessage },
  ];
}

// LangChain returns an AIMessage. Newer versions expose .text, older ones
// only have .content (a string or an array of content parts).
export function extractText(result) {
  if (!result) return "";
  if (typeof result.text === "string") return result.text.trim();
  if (typeof result.content === "string") return result.content.trim();
  if (Array.isArray(result.content)) {
    return result.content
      .map((part) => (typeof part === "string" ? part : part?.text ?? ""))
      .join("")
      .trim();
  }
  return "";
}

// Safe trace: roles and lengths only, never message text or keys.
export function describeMessages(messages) {
  return messages.map((m) => `${m.role}(${m.content.length})`).join(" | ");
}
