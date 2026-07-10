import { Router } from "express";

export const opportunitiesRouter = Router();

opportunitiesRouter.get("/", (_req, res) => {
  res.json({ module: "opportunities", status: "placeholder" });
});

