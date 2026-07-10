"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardRouter = void 0;
const express_1 = require("express");
exports.dashboardRouter = (0, express_1.Router)();
exports.dashboardRouter.get("/", (_req, res) => {
    res.json({ module: "dashboard", status: "placeholder" });
});
