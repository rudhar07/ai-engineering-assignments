import { extractFinalText } from "./extract.js";

export class UpstreamError extends Error {}

export async function askAgent(agent, prompt) {
  let result;
  try {
    result = await agent.invoke({ messages: [{ role: "user", content: prompt }] }, { recursionLimit: 12 });
  } catch (error) {
    throw new UpstreamError(`Agent run failed: ${error.message}`);
  }

  const text = extractFinalText(result?.messages);
  if (!text) throw new UpstreamError("Agent returned no final answer");
  return text;
}
