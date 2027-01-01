import { extractFinalText } from "./extract.js";

export class UpstreamError extends Error {}

export async function askAgent(agent, prompt, { allowChanges = false } = {}) {
  let result;
  try {
    result = await agent.invoke(
      { messages: [{ role: "user", content: prompt }] },
      { recursionLimit: 15, configurable: { allowChanges } }
    );
  } catch (error) {
    throw new UpstreamError(`Agent run failed: ${error.message}`);
  }

  const text = extractFinalText(result?.messages);
  if (!text) throw new UpstreamError("Agent returned no final answer");
  return text;
}
