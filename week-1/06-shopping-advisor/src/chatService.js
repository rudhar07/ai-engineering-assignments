import { extractFinalText } from "./extract.js";
import { summariseSearches, findUrls } from "./search.js";

export class UpstreamError extends Error {}

export async function askAgent(agent, prompt) {
  let result;
  try {
    result = await agent.invoke({ messages: [{ role: "user", content: prompt }] }, { recursionLimit: 20 });
  } catch (error) {
    throw new UpstreamError(`Agent run failed: ${error.message}`);
  }

  const text = extractFinalText(result?.messages);
  if (!text) throw new UpstreamError("Agent returned no final answer");

  // Any link in the answer must have come from the search tool in this run.
  const { urls } = summariseSearches(result.messages);
  const unverified = [...new Set(findUrls(text))].filter((url) => !urls.has(url));
  if (unverified.length) {
    return `${text}\n\nNote: these links were not returned by the search tool and could not be verified: ${unverified.join(", ")}`;
  }
  return text;
}
