import Rubric from "../models/Rubric.js";
import { HttpError } from "../utils/httpError.js";
import { requireText } from "../utils/text.js";

export async function createRubric(req, res) {
  const { criteria } = req.body ?? {};
  const title = requireText(req.body?.title, "title", 120);
  const assignmentInstructions = requireText(req.body?.assignmentInstructions, "assignmentInstructions", 5000);

  if (!Array.isArray(criteria) || criteria.length < 1 || criteria.length > 10) {
    throw new HttpError(400, "criteria must be an array of 1 to 10 items");
  }
  const cleaned = criteria.map((c, i) => ({
    name: requireText(c?.name, `criteria[${i}].name`, 80),
    description: requireText(c?.description, `criteria[${i}].description`, 500),
  }));

  const rubric = await Rubric.create({ title, assignmentInstructions, criteria: cleaned });
  res.status(201).json(rubric);
}

export async function listRubrics(req, res) {
  res.json(await Rubric.find().sort({ createdAt: -1 }));
}
