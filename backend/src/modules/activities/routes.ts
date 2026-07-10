import { Router } from "express";

export const activitiesRouter = Router();

activitiesRouter.get("/", (_req, res) => {
  res.json({ module: "activities", status: "placeholder" });
});

