import { invokeText } from "./llm.service.js";
import { INTERVIEWER_SYSTEM_PROMPT, buildQuestionPrompt } from "../prompts/interviewerPrompt.js";
import { EVALUATOR_SYSTEM_PROMPT, buildEvaluationPrompt } from "../prompts/evaluatorPrompt.js";

export function generateQuestions(profile, questionCount) {
  return invokeText(INTERVIEWER_SYSTEM_PROMPT, buildQuestionPrompt(profile, questionCount));
}

export function evaluateAnswer(profile, question, answer, rubric) {
  return invokeText(EVALUATOR_SYSTEM_PROMPT, buildEvaluationPrompt(profile, question, answer, rubric));
}
