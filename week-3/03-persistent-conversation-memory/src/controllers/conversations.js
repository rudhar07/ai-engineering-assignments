import { isValidConversationId } from "../validation.js";

// Plain database reads. No model call happens here.
export function createConversationsController({ store }) {
  async function list(req, res) {
    try {
      const conversations = await store.listConversations();
      res.set("Cache-Control", "no-store");
      return res.status(200).json(conversations);
    } catch (err) {
      console.error("Database read error:", err.name);
      return res.status(500).json({ error: "Could not load conversations." });
    }
  }

  async function messages(req, res) {
    const { id } = req.params;
    if (!isValidConversationId(id)) {
      return res.status(400).json({
        error: "conversationId must be 1-100 letters, digits, hyphens or underscores",
      });
    }

    try {
      if (!(await store.conversationExists(id))) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const history = await store.getHistory(id);
      res.set("Cache-Control", "no-store");
      return res.status(200).json({ conversationId: id, messages: history });
    } catch (err) {
      console.error("Database read error:", err.name);
      return res.status(500).json({ error: "Could not load messages." });
    }
  }

  return { list, messages };
}
