import { Router } from "express";

export const proposalsRouter = Router();

proposalsRouter.get("/", (_req, res) => {
  res.json({ module: "proposals", status: "placeholder" });
});

