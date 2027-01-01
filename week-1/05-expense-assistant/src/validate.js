const MAX_PROMPT_LENGTH = 1000;

export function validateChatRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const { prompt, allowChanges } = body;
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    return { error: "prompt must be a non-empty string" };
  }
  if (prompt.trim().length > MAX_PROMPT_LENGTH) {
    return { error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters` };
  }
  if (allowChanges !== undefined && typeof allowChanges !== "boolean") {
    return { error: "allowChanges must be a boolean if provided" };
  }
  return { prompt: prompt.trim(), allowChanges: allowChanges === true };
}
