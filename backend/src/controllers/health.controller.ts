import type { Request, Response } from "express";

export function healthController(_req: Request, res: Response) {
  res.json({
    status: "ok",
    service: "groweasy-csv-importer",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
}
