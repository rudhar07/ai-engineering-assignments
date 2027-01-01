// Seeds a mock rubric and two synthetic submissions (one with code, one summary only).
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";

await connectDB();
const rubric = await Rubric.create({
  title: "Todo API mini project",
  assignmentInstructions:
    "Build an Express API for todos with create, list and delete. Validate input and return proper status codes.",
  criteria: [
    { name: "Functionality", description: "Required endpoints exist and behave as described." },
    { name: "Validation", description: "Bad input is rejected before it reaches the database." },
    { name: "Error handling", description: "Errors return clear messages and correct HTTP status codes." },
    { name: "Code organization", description: "Routes, controllers and models are separated and readable." },
  ],
});
await Submission.insertMany([
  {
    rubricId: rubric._id,
    projectName: "todo-api (sample A)",
    summary: "Express API with POST /todos, GET /todos and DELETE /todos/:id. Titles are validated.",
    codeExcerpt: `router.post("/todos", async (req, res) => {
  const title = req.body.title?.trim();
  if (!title) return res.status(400).json({ error: "title is required" });
  const todo = await Todo.create({ title });
  res.status(201).json(todo);
});`,
  },
  {
    rubricId: rubric._id,
    projectName: "todo-api (sample B)",
    summary: "I built all the endpoints and it works well. Used MongoDB.",
  },
]);
console.log("Seeded rubric", rubric.id, "and 2 submissions");
await mongoose.disconnect();
