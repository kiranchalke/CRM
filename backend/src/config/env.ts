import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  MAX_CSV_FILE_SIZE_MB: z.coerce.number().int().min(1).max(100).default(10),
  MAX_CSV_ROWS: z.coerce.number().int().min(1).default(5_000),
  GEMINI_API_KEY: z.string().default(""),
  GEMINI_MODEL: z.string().default("gemini-1.5-flash"),
  AI_BATCH_SIZE: z.coerce.number().int().min(1).default(100),
  AI_BATCH_CONCURRENCY: z.coerce.number().int().min(1).default(10),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).default(1),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60_000),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Invalid environment variables: ${JSON.stringify(
      parsed.error.flatten().fieldErrors
    )}`
  );
}

export const env = {
  ...parsed.data,
  MAX_CSV_FILE_SIZE_BYTES: parsed.data.MAX_CSV_FILE_SIZE_MB * 1024 * 1024,
};
