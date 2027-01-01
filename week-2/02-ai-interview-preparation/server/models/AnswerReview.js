import mongoose from "mongoose";

export const MAX_QUESTION = 1000;
export const MAX_ANSWER = 5000;
export const RUBRIC_TYPES = ["conceptual", "coding"];

const schema = new mongoose.Schema(
  {
    profileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InterviewProfile",
      required: true,
      index: true,
    },
    rubric: { type: String, enum: RUBRIC_TYPES, default: "conceptual" },
    question: { type: String, required: true, trim: true, maxlength: MAX_QUESTION },
    answer: { type: String, required: true, trim: true, maxlength: MAX_ANSWER },
    feedback: { type: String, required: true, maxlength: 20000 },
  },
  { timestamps: true },
);

export default mongoose.model("AnswerReview", schema);
