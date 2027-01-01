import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";

// Only the messages of this conversation, oldest first. _id breaks ties
// when two messages have the same createdAt (the user/assistant pair is
// usually inserted in the same millisecond).
export async function getHistory(conversationId) {
  const messages = await Message.find({ conversationId }, { role: 1, content: 1 })
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  return messages.map(({ role, content }) => ({ role, content }));
}

// Called after the model answered. Not atomic: if the insert fails after the
// upsert, the conversation exists with fewer messages. A transaction would
// need a replica set, which this local setup does not use.
export async function saveTurn(conversationId, userText, assistantText) {
  await Conversation.updateOne(
    { _id: conversationId },
    // $setOnInsert keeps the first title; timestamps update updatedAt every turn.
    { $setOnInsert: { title: userText.slice(0, 100) } },
    { upsert: true }
  );

  await Message.insertMany([
    { conversationId, role: "user", content: userText },
    { conversationId, role: "assistant", content: assistantText },
  ]);
}

export async function listConversations() {
  const conversations = await Conversation.find({}, { title: 1, updatedAt: 1 })
    .sort({ updatedAt: -1, _id: 1 })
    .lean();

  return conversations.map((c) => ({ id: c._id, title: c.title, updatedAt: c.updatedAt }));
}

export async function conversationExists(conversationId) {
  return (await Conversation.exists({ _id: conversationId })) !== null;
}

export const mongoStore = { getHistory, saveTurn, listConversations, conversationExists };
