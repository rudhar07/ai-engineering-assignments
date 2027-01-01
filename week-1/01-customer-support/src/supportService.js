import { SYSTEM_INSTRUCTION, buildSupportPrompt } from "./prompt.js";

export class UpstreamError extends Error {}

// ai is a GoogleGenAI client (or a fake with the same models.generateContent shape in tests).
export async function draftSupportReply({ ai, model }, input) {
  let result;
  try {
    result = await ai.models.generateContent({
      model,
      contents: buildSupportPrompt(input),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.4,
      },
    });
  } catch (error) {
    throw new UpstreamError(`Gemini call failed: ${error.message}`);
  }

  const text = typeof result?.text === "string" ? result.text.trim() : "";
  if (!text) {
    throw new UpstreamError("Gemini returned an empty answer");
  }
  return text;
}
