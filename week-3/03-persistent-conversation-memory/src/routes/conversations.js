import { Router } from "express";
import { createConversationsController } from "../controllers/conversations.js";

export function createConversationsRouter(options) {
  const controller = createConversationsController(options);
  const router = Router();
  router.get("/", controller.list);
  router.get("/:id/messages", controller.messages);
  return router;
}
