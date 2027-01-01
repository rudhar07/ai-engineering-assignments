import StudyGoal from "../models/StudyGoal.js";
import StudyPlan, { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";
import { generateStudyPlan } from "../services/planner.service.js";
import { budgetFor, checkPlanWindow } from "../utils/planDates.js";
import { isObjectId } from "../utils/validate.js";
import { HttpError } from "../utils/httpError.js";

// Shared by preview and confirm: load the goal and check the date rules.
async function loadPlannableGoal(goalId) {
  if (!isObjectId(goalId)) throw new HttpError(400, "A valid goal ID is required");
  const goal = await StudyGoal.findById(goalId);
  if (!goal) throw new HttpError(404, "Study goal not found");
  const { days, availableHours } = budgetFor(goal);
  const problem = checkPlanWindow(days);
  if (problem) throw new HttpError(400, problem);
  return { goal, days, availableHours };
}

// POST /api/plans/preview
// Generates a plan from the saved goal. Nothing is written to MongoDB.
export async function previewPlan(req, res) {
  const { goal, days, availableHours } = await loadPlannableGoal(req.body?.goalId);
  const generatedPlan = await generateStudyPlan(goal, days, availableHours);
  res.json({
    goalId: goal._id.toString(),
    days,
    availableHours,
    goalVersion: goal.updatedAt.toISOString(),
    generatedPlan,
  });
}

// POST /api/plans/confirm
// Saves the draft the student approved. The model is not called again.
export async function confirmPlan(req, res) {
  const { goalId, goalVersion, generatedPlan } = req.body ?? {};

  if (typeof goalVersion !== "string" || Number.isNaN(Date.parse(goalVersion))) {
    throw new HttpError(400, "goalVersion from the preview is required");
  }
  if (typeof generatedPlan !== "string" || !generatedPlan.trim()) {
    throw new HttpError(400, "The plan text cannot be empty");
  }
  if (generatedPlan.length > MAX_PLAN_LENGTH) {
    throw new HttpError(400, `The plan text must be at most ${MAX_PLAN_LENGTH} characters`);
  }

  const { goal } = await loadPlannableGoal(goalId);
  if (goal.updatedAt.toISOString() !== goalVersion) {
    throw new HttpError(409, "The goal changed after this preview. Generate a new preview.");
  }

  const plan = await StudyPlan.create({
    goalId: goal._id,
    title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
    generatedPlan: generatedPlan.trim(),
    source: "ai",
    tasks: [],
  });
  res.status(201).json(plan);
}
