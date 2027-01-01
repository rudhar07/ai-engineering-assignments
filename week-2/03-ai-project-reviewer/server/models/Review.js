import mongoose from "mongoose";

export const MAX_FEEDBACK = 20000;

const schema = new mongoose.Schema(
  {
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true,
      index: true,
    },
    // What the model wrote. Never changed after creation.
    draftFeedback: { type: String, required: true, maxlength: MAX_FEEDBACK },
    // What the instructor released. Only set by the approve action.
    finalFeedback: { type: String, maxlength: MAX_FEEDBACK },
    status: { type: String, enum: ["draft", "approved"], default: "draft" },
    approvedAt: { type: Date },
  },
  { timestamps: true },
);

export default mongoose.model("Review", schema);
