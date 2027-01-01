import PracticeSet from "../models/PracticeSet.js";
import AnswerReview, { MAX_ANSWER, MAX_QUESTION, RUBRIC_TYPES } from "../models/AnswerReview.js";
import { generateQuestions, evaluateAnswer } from "../services/interview.service.js";
import { findProfileOr404 } from "./profiles.js";
import { HttpError } from "../utils/httpError.js";

function requireText(value, name, max) {
  if (typeof value !== "string" || !value.trim()) throw new HttpError(400, `${name} is required`);
  if (value.length > max) throw new HttpError(400, `${name} must be at most ${max} characters`);
  return value.trim();
}

// POST /api/practice/generate
export async function generatePractice(req, res) {
  const { profileId, questionCount = 5 } = req.body ?? {};
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
    throw new HttpError(400, "questionCount must be a whole number from 1 to 10");
  }
  const profile = await findProfileOr404(profileId);

  // The model call happens before any write, so a failure leaves no document behind.
  const questionsText = await generateQuestions(profile, questionCount);
  const set = await PracticeSet.create({ profileId: profile._id, questionCount, questionsText });
  res.status(201).json(set);
}

// POST /api/practice/review
export async function reviewAnswer(req, res) {
  const { profileId, rubric = "conceptual" } = req.body ?? {};
  const question = requireText(req.body?.question, "question", MAX_QUESTION);
  const answer = requireText(req.body?.answer, "answer", MAX_ANSWER);
  if (!RUBRIC_TYPES.includes(rubric)) {
    throw new HttpError(400, `rubric must be one of: ${RUBRIC_TYPES.join(", ")}`);
  }
  const profile = await findProfileOr404(profileId);

  const feedback = await evaluateAnswer(profile, question, answer, rubric);
  const review = await AnswerReview.create({
    profileId: profile._id,
    rubric,
    question,
    answer,
    feedback,
  });
  res.status(201).json(review);
}
