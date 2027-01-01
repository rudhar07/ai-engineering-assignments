import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import { HttpError } from "../utils/httpError.js";
import { isObjectId } from "../utils/validate.js";
import { requireText } from "../utils/text.js";

export async function createSubmission(req, res) {
  const { rubricId, codeExcerpt = "" } = req.body ?? {};
  if (!isObjectId(rubricId)) throw new HttpError(400, "A valid rubric ID is required");
  const projectName = requireText(req.body?.projectName, "projectName", 120);
  const summary = requireText(req.body?.summary, "summary", 4000);
  if (typeof codeExcerpt !== "string" || codeExcerpt.length > 8000) {
    throw new HttpError(400, "codeExcerpt must be text of at most 8000 characters");
  }
  if (!(await Rubric.exists({ _id: rubricId }))) throw new HttpError(404, "Rubric not found");

  const submission = await Submission.create({ rubricId, projectName, summary, codeExcerpt });
  res.status(201).json(submission);
}

export async function listSubmissions(req, res) {
  res.json(await Submission.find().populate("rubricId", "title").sort({ createdAt: -1 }));
}
