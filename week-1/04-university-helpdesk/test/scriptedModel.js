import { BaseChatModel } from "@langchain/core/language_models/chat_models";

// A fake chat model for tests. It replies with a fixed list of AIMessages in order,
// so a real createAgent() loop runs (including real tool execution) without any API key.
export class ScriptedChatModel extends BaseChatModel {
  constructor(replies) {
    super({});
    this.replies = replies;
    this.seen = [];
  }

  _llmType() {
    return "scripted";
  }

  bindTools() {
    return this;
  }

  async _generate(messages) {
    this.seen.push(messages);
    const message = this.replies[this.seen.length - 1];
    if (!message) throw new Error("ScriptedChatModel ran out of replies");
    if (message instanceof Error) throw message;
    return { generations: [{ text: "", message }] };
  }
}
