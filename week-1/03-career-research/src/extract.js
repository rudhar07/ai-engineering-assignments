export function messageText(message) {
  const content = message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part) => typeof part === "string" || part?.type === "text")
      .map((part) => (typeof part === "string" ? part : part.text ?? ""))
      .join("")
      .trim();
  }
  return "";
}

// The final answer is the last message of the run, and it must be an AI message
// that is not asking for more tool calls. Tool calls and tool results are never returned.
export function extractFinalText(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return "";
  const last = messages.at(-1);
  if (last?.type !== "ai" || last.tool_calls?.length) return "";
  return messageText(last);
}
