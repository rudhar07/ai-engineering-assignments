import { TUTOR_SYSTEM_PROMPT } from "../prompts/tutorPrompt.js";
import { validateChatBody } from "../validation.js";
import { buildModelMessages, describeMessages, extractText } from "../context.js";

export function createTutorController({ model, store, systemPrompt = TUTOR_SYSTEM_PROMPT, trace = false }) {
  async function chat(req, res) {
    const error = validateChatBody(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const { conversationId } = req.body;
    const userMessage = req.body.prompt.trim();

    // 1. Read this conversation's saved messages from MongoDB.
    let history;
    try {
      history = await store.getHistory(conversationId);
    } catch (err) {
      console.error("Database read error:", err.name);
      return res.status(500).json({ error: "Could not load conversation history." });
    }

    // 2. system prompt + saved history + current question (once).
    const messages = buildModelMessages(systemPrompt, history, userMessage);
    if (trace) {
      console.log(`[trace] ${conversationId}: ${describeMessages(messages)}`);
    }

    // 3. Ask the model. Provider problems are 502, not 500.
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

    // 4. Save the successful turn and wait for it before reporting success.
    try {
      await store.saveTurn(conversationId, userMessage, response);
    } catch (err) {
      console.error("Database write error:", err.name);
      return res.status(500).json({ error: "Could not save the conversation." });
    }

    return res.status(200).json({ conversationId, response });
  }

  return { chat };
}
