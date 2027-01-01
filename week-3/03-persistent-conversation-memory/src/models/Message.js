import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    // A plain reference. MongoDB does not enforce it like a SQL foreign key.
    conversationId: { type: String, ref: "Conversation", required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

// Matches the history query: filter by conversation, then sort by time and _id.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export default mongoose.model("Message", messageSchema);
