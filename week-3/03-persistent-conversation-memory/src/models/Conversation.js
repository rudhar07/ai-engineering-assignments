import mongoose from "mongoose";

// _id is the client's conversation ID string (for example a UUID),
// so it matches Message.conversationId without any conversion.
const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { timestamps: true }
);

conversationSchema.index({ updatedAt: -1 });

export default mongoose.model("Conversation", conversationSchema);
