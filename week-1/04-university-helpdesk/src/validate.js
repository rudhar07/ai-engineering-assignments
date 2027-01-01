const MAX_PROMPT_LENGTH = 1000;

export function validatePrompt(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const { prompt } = body;
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    return { error: "prompt must be a non-empty string" };
  }
  if (prompt.trim().length > MAX_PROMPT_LENGTH) {
    return { error: `prompt must be at most ${MAX_PROMPT_LENGTH} characters` };
  }
  return { prompt: prompt.trim() };
}
