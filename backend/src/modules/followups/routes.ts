import { Router } from "express";

export const followupsRouter = Router();

followupsRouter.get("/", (_req, res) => {
  res.json({ module: "followups", status: "placeholder" });
});

