import { Router } from "express";
import { createSubmission, listSubmissions } from "../controllers/submissions.js";
import { generateReview, listReviews } from "../controllers/reviews.js";

const router = Router();
router.route("/").get(listSubmissions).post(createSubmission);
router.route("/:id/reviews").get(listReviews).post(generateReview);
export default router;
