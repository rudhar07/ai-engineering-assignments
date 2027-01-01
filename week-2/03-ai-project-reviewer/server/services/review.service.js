import { invokeText } from "./llm.service.js";
import { REVIEWER_SYSTEM_PROMPT, buildReviewPrompt } from "../prompts/reviewPrompt.js";

export function draftReview(rubric, submission) {
  return invokeText(REVIEWER_SYSTEM_PROMPT, buildReviewPrompt(rubric, submission));
}
