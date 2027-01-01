import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    topics: {
      type: [String],
      validate: {
        validator: (v) => v.length > 0 && v.every((t) => t.trim().length > 0),
        message: "At least one non-empty topic is required",
      },
    },
    deadline: { type: Date, required: true },
    hoursPerDay: { type: Number, required: true, min: 0.5, max: 24 },
    proficiency: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Beginner",
    },
    status: { type: String, enum: ["active", "completed"], default: "active" },
  },
  { timestamps: true },
);

export default mongoose.model("StudyGoal", schema);
