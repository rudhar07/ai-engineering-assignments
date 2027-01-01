import InterviewProfile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";
import { isObjectId } from "../utils/validate.js";
import { HttpError } from "../utils/httpError.js";

export async function createProfile(req, res) {
  const { role, experienceLevel, topics } = req.body ?? {};
  if (!Array.isArray(topics) || !topics.every((t) => typeof t === "string")) {
    throw new HttpError(400, "topics must be an array of strings");
  }
  const profile = await InterviewProfile.create({ role, experienceLevel, topics });
  res.status(201).json(profile);
}

export async function listProfiles(req, res) {
  res.json(await InterviewProfile.find().sort({ createdAt: -1 }));
}

// Used by both history routes: 400 for a bad ID, 404 if the profile is gone.
export async function findProfileOr404(id) {
  if (!isObjectId(id)) throw new HttpError(400, "A valid profile ID is required");
  const profile = await InterviewProfile.findById(id);
  if (!profile) throw new HttpError(404, "Interview profile not found");
  return profile;
}

export async function listReviews(req, res) {
  const profile = await findProfileOr404(req.params.id);
  res.json(await AnswerReview.find({ profileId: profile._id }).sort({ createdAt: -1 }));
}

export async function listPracticeSets(req, res) {
  const profile = await findProfileOr404(req.params.id);
  res.json(await PracticeSet.find({ profileId: profile._id }).sort({ createdAt: -1 }));
}
