import { Router } from "express";
import { createTutorController } from "../controllers/tutor.js";

export function createTutorRouter(options) {
  const controller = createTutorController(options);
  const router = Router();

  router.post("/chat", controller.chat);
  router.delete("/conversations/:id", controller.clearConversation);

  return router;
}
