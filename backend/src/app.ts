import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import { apiRouter } from "./routes";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import { healthController } from "./controllers/health.controller";

function getAllowedOrigins() {
  return env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.use(helmet());

  const corsOptions: cors.CorsOptions = {
    origin(origin, callback) {
      // Allow requests with no origin (curl, Postman, server-to-server)
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS: origin '${origin}' not allowed`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    optionsSuccessStatus: 204,
  };

  // Handle preflight OPTIONS for every route
  app.use(cors(corsOptions));

  app.use(express.json({ limit: "10mb" }));
  app.use(morgan("dev"));

  app.get("/health", healthController);
  app.use("/api", apiRouter);

  app.use(errorHandler);

  return app;
}
