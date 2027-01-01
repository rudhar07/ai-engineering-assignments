// An AIMessage's content can be a plain string or an array of content parts.
// We only keep text parts and ignore anything else (e.g. thinking blocks).
export function extractText(message) {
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
