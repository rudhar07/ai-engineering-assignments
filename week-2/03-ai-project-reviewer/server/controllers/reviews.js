import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review, { MAX_FEEDBACK } from "../models/Review.js";
import { draftReview } from "../services/review.service.js";
import { HttpError } from "../utils/httpError.js";
import { isObjectId } from "../utils/validate.js";
import { requireText } from "../utils/text.js";

async function findSubmission(id) {
  if (!isObjectId(id)) throw new HttpError(400, "A valid submission ID is required");
  const submission = await Submission.findById(id);
  if (!submission) throw new HttpError(404, "Submission not found");
  return submission;
}

// POST /api/submissions/:id/reviews
// Always creates a new draft, so an approved review is never overwritten.
export async function generateReview(req, res) {
  const submission = await findSubmission(req.params.id);
  const rubric = await Rubric.findById(submission.rubricId);
  if (!rubric) throw new HttpError(404, "Rubric for this submission not found");

  const draftFeedback = await draftReview(rubric, submission);
  const review = await Review.create({ submissionId: submission._id, draftFeedback });
  res.status(201).json(review);
}

// GET /api/submissions/:id/reviews
export async function listReviews(req, res) {
  const submission = await findSubmission(req.params.id);
  res.json(await Review.find({ submissionId: submission._id }).sort({ createdAt: -1 }));
}

// PATCH /api/reviews/:id/approve
export async function approveReview(req, res) {
  if (!isObjectId(req.params.id)) throw new HttpError(400, "A valid review ID is required");
  const finalFeedback = requireText(req.body?.finalFeedback, "finalFeedback", MAX_FEEDBACK);

  const review = await Review.findById(req.params.id);
  if (!review) throw new HttpError(404, "Review not found");
  if (review.status === "approved") throw new HttpError(409, "This review is already approved");
  if (await Review.exists({ submissionId: review.submissionId, status: "approved" })) {
    throw new HttpError(409, "Another review for this submission is already approved");
  }

  // The status filter makes this safe if two approve requests arrive together.
  const approved = await Review.findOneAndUpdate(
    { _id: review._id, status: "draft" },
    { status: "approved", finalFeedback, approvedAt: new Date() },
    { new: true, runValidators: true },
  );
  if (!approved) throw new HttpError(409, "This review is already approved");

  await Submission.updateOne({ _id: review.submissionId }, { status: "reviewed" });
  res.json(approved);
}
