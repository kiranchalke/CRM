"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.settingsRouter = void 0;
const express_1 = require("express");
exports.settingsRouter = (0, express_1.Router)();
exports.settingsRouter.get("/", (_req, res) => {
    res.json({ module: "settings", status: "placeholder" });
});
