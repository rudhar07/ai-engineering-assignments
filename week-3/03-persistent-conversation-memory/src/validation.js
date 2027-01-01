// Conversation IDs only partition history. They are not a login or an access check.
const CONVERSATION_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

export const MAX_PROMPT_LENGTH = 4000;

export function isValidConversationId(id) {
  return typeof id === "string" && CONVERSATION_ID_PATTERN.test(id);
}

// Returns an error message, or null when the body is valid.
export function validateChatBody(body) {
  const { conversationId, prompt } = body ?? {};

  if (!isValidConversationId(conversationId)) {
    return "conversationId must be 1-100 letters, digits, hyphens or underscores";
  }
  if (typeof prompt !== "string" || !prompt.trim()) {
    return "prompt must be a non-empty string";
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return `prompt must be at most ${MAX_PROMPT_LENGTH} characters`;
  }
  return null;
}
