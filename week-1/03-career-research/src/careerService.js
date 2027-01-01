import { buildUserMessage } from "./agent.js";
import { extractFinalText } from "./extract.js";
import { summariseSearches, findUrls } from "./search.js";

export class UpstreamError extends Error {}

export async function analyzeCareer(agent, profile) {
  let result;
  try {
    result = await agent.invoke(
      { messages: [{ role: "user", content: buildUserMessage(profile) }] },
      { recursionLimit: 15 }
    );
  } catch (error) {
    throw new UpstreamError(`Agent run failed: ${error.message}`);
  }

  const text = extractFinalText(result?.messages);
  if (!text) throw new UpstreamError("Agent returned no final answer");

  return addEvidenceNotes(text, summariseSearches(result.messages));
}

// Code-level checks on top of the prompt rules, so a missing search or a made-up link is disclosed.
export function addEvidenceNotes(text, { calls, failures, urls }) {
  const notes = [];

  if (calls === 0) {
    notes.push("Note: no web search was run for this answer, so the market requirements above are not backed by retrieved sources.");
  } else if (failures === calls) {
    notes.push("Note: the web search failed, so current market requirements could not be verified.");
  }

  const unverified = [...new Set(findUrls(text))].filter((url) => !urls.has(url));
  if (unverified.length > 0) {
    notes.push(`Note: these links were not returned by the search tool and could not be verified: ${unverified.join(", ")}`);
  }

  return notes.length ? `${text}\n\n${notes.join("\n")}` : text;
}
