import { buildEvaluationMessages } from "./prompt.js";
import { extractText } from "./extractText.js";

export class UpstreamError extends Error {}

// llm is any LangChain chat model (ChatGoogleGenerativeAI in production, a fake in tests).
export async function evaluateAnswer(llm, input) {
  let message;
  try {
    message = await llm.invoke(buildEvaluationMessages(input));
  } catch (error) {
    throw new UpstreamError(`LLM call failed: ${error.message}`);
  }

  const text = extractText(message);
  if (!text) throw new UpstreamError("LLM returned an empty answer");
  return text;
}
