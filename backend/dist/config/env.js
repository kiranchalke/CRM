"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const EnvSchema = zod_1.z.object({
    NODE_ENV: zod_1.z
        .enum(["development", "test", "production"])
        .default("development"),
    PORT: zod_1.z.coerce.number().default(4000),
    CORS_ORIGIN: zod_1.z.string().default("http://localhost:3000"),
    MAX_CSV_FILE_SIZE_MB: zod_1.z.coerce.number().int().min(1).max(100).default(10),
    MAX_CSV_ROWS: zod_1.z.coerce.number().int().min(1).default(5_000),
    GEMINI_API_KEY: zod_1.z.string().default(""),
    GEMINI_MODEL: zod_1.z.string().default("gemini-1.5-flash"),
    AI_BATCH_SIZE: zod_1.z.coerce.number().int().min(1).default(20),
    AI_BATCH_CONCURRENCY: zod_1.z.coerce.number().int().min(1).default(2),
    AI_MAX_RETRIES: zod_1.z.coerce.number().int().min(0).default(2),
    AI_TIMEOUT_MS: zod_1.z.coerce.number().int().min(1000).default(60_000),
});
const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
    throw new Error(`Invalid environment variables: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`);
}
exports.env = {
    ...parsed.data,
    MAX_CSV_FILE_SIZE_BYTES: parsed.data.MAX_CSV_FILE_SIZE_MB * 1024 * 1024,
};
