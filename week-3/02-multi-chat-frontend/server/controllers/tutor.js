import { TUTOR_SYSTEM_PROMPT } from "../prompts/tutorPrompt.js";
import { isValidConversationId, validateChatBody } from "../validation.js";
import { buildModelMessages, describeMessages, extractText } from "../context.js";

export function createTutorController({
  model,
  memory,
  systemPrompt = TUTOR_SYSTEM_PROMPT,
  trace = false,
}) {
  async function chat(req, res) {
    const error = validateChatBody(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const { conversationId } = req.body;
    const userMessage = req.body.prompt.trim();

    // The current prompt is NOT in memory yet, so it appears only once below.
    const history = memory.getHistory(conversationId);
    const messages = buildModelMessages(systemPrompt, history, userMessage);

    if (trace) {
      console.log(`[trace] ${memory.kind} ${conversationId}: ${describeMessages(messages)}`);
    }

    let result;
    try {
      result = await model.invoke(messages);
    } catch (err) {
      console.error("Model error:", err.name);
      return res.status(502).json({ error: "The AI provider failed to answer. Please try again." });
    }

    const response = extractText(result);
    if (!response) {
      return res.status(502).json({ error: "The AI provider returned an empty answer." });
    }

    // Save both messages only after a successful, non-empty answer.
    memory.saveTurn(conversationId, userMessage, response);

    return res.status(200).json({ conversationId, response });
  }

  function clearConversation(req, res) {
    const { id } = req.params;
    if (!isValidConversationId(id)) {
      return res.status(400).json({
        error: "conversationId must be 1-100 letters, digits, hyphens or underscores",
      });
    }
    memory.clear(id);
    return res.status(204).end();
  }

  return { chat, clearConversation };
}
