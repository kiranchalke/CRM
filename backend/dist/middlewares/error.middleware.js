"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const multer_1 = require("multer");
const zod_1 = require("zod");
const app_error_1 = require("../utils/app-error");
function errorHandler(err, _req, res, _next) {
    if (err instanceof app_error_1.AppError) {
        return res.status(err.statusCode).json({
            success: false,
            error: err.message,
            code: err.code,
            details: err.details,
        });
    }
    if (err instanceof multer_1.MulterError) {
        const isTooLarge = err.code === "LIMIT_FILE_SIZE";
        return res.status(isTooLarge ? 413 : 400).json({
            success: false,
            error: isTooLarge ? "CSV file is too large" : "File upload failed",
            code: err.code,
        });
    }
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            success: false,
            error: "Validation error",
            details: err.flatten(),
        });
    }
    console.error(err);
    return res.status(500).json({
        success: false,
        error: "Internal server error",
        code: "INTERNAL_SERVER_ERROR",
    });
}
