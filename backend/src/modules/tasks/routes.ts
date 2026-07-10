import { Router } from "express";

export const tasksRouter = Router();

tasksRouter.get("/", (_req, res) => {
  res.json({ module: "tasks", status: "placeholder" });
});

