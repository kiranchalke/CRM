import path from "path";
import multer from "multer";

import { env } from "../config/env";
import { AppError } from "../utils/app-error";

const CSV_MIME_TYPES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain",
]);

export const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_CSV_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const looksLikeCsv = extension === ".csv" || CSV_MIME_TYPES.has(file.mimetype);

    if (!looksLikeCsv) {
      callback(new AppError(400, "Only CSV files are supported", "INVALID_FILE_TYPE"));
      return;
    }

    callback(null, true);
  },
}).fields([
  { name: "csv", maxCount: 1 },
  { name: "file", maxCount: 1 },
]);
