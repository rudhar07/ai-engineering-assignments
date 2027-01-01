import { createGeminiModel } from "../config/model.js";
import { HttpError } from "../utils/httpError.js";

let model = null;

// Tests (or a different provider) can swap the model here.
export function setModel(newModel) {
  model = newModel;
}

function getModel() {
  if (!model) model = createGeminiModel();
  return model;
}

// LangChain can return content as a string or as an array of parts.
function extractText(result) {
  if (!result) return "";
  if (typeof result.content === "string") return result.content;
  if (Array.isArray(result.content)) {
    return result.content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("");
  }
  return typeof result.text === "string" ? result.text : "";
}

// Sends a system + user prompt and returns only the trimmed text.
// Any provider problem or an empty answer becomes a 502 for the controller.
export async function invokeText(systemPrompt, userPrompt) {
  let result;
  try {
    result = await getModel().invoke([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ]);
  } catch (err) {
    console.error("LLM call failed:", err.message);
    throw new HttpError(502, "The AI provider failed to respond. Try again.");
  }
  const text = extractText(result).trim();
  if (!text) throw new HttpError(502, "The AI returned an empty response.");
  return text;
}
