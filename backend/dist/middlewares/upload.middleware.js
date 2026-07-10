"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.csvUpload = void 0;
const path_1 = __importDefault(require("path"));
const multer_1 = __importDefault(require("multer"));
const env_1 = require("../config/env");
const app_error_1 = require("../utils/app-error");
const CSV_MIME_TYPES = new Set([
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "text/plain",
]);
exports.csvUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: {
        fileSize: env_1.env.MAX_CSV_FILE_SIZE_BYTES,
        files: 1,
    },
    fileFilter: (_req, file, callback) => {
        const extension = path_1.default.extname(file.originalname).toLowerCase();
        const looksLikeCsv = extension === ".csv" || CSV_MIME_TYPES.has(file.mimetype);
        if (!looksLikeCsv) {
            callback(new app_error_1.AppError(400, "Only CSV files are supported", "INVALID_FILE_TYPE"));
            return;
        }
        callback(null, true);
    },
}).fields([
    { name: "csv", maxCount: 1 },
    { name: "file", maxCount: 1 },
]);
