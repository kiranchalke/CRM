"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const routes_1 = require("./routes");
const env_1 = require("./config/env");
const error_middleware_1 = require("./middlewares/error.middleware");
const health_controller_1 = require("./controllers/health.controller");
function getAllowedOrigins() {
    return env_1.env.CORS_ORIGIN.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
}
function createApp() {
    const app = (0, express_1.default)();
    const allowedOrigins = getAllowedOrigins();
    app.use((0, helmet_1.default)());
    const corsOptions = {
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
    app.use((0, cors_1.default)(corsOptions));
    app.use(express_1.default.json({ limit: "10mb" }));
    app.use((0, morgan_1.default)("dev"));
    app.get("/health", health_controller_1.healthController);
    app.use("/api", routes_1.apiRouter);
    app.use(error_middleware_1.errorHandler);
    return app;
}
