"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.followupsRouter = void 0;
const express_1 = require("express");
exports.followupsRouter = (0, express_1.Router)();
exports.followupsRouter.get("/", (_req, res) => {
    res.json({ module: "followups", status: "placeholder" });
});
