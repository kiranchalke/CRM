"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyticsRouter = void 0;
const express_1 = require("express");
exports.analyticsRouter = (0, express_1.Router)();
exports.analyticsRouter.get("/", (_req, res) => {
    res.json({ module: "analytics", status: "placeholder" });
});
