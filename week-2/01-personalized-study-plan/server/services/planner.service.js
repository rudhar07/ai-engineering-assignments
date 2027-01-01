import { invokeText } from "./llm.service.js";
import {
  STUDY_PLANNER_SYSTEM_PROMPT,
  buildStudyPlannerPrompt,
} from "../prompts/PlanGenerationPrompt.js";

// Generation only. Saving is a separate step after the student approves the text.
export async function generateStudyPlan(goal, days, availableHours) {
  const prompt = buildStudyPlannerPrompt(goal, days, availableHours);
  return invokeText(STUDY_PLANNER_SYSTEM_PROMPT, prompt);
}
