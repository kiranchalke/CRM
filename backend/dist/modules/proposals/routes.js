"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.proposalsRouter = void 0;
const express_1 = require("express");
exports.proposalsRouter = (0, express_1.Router)();
exports.proposalsRouter.get("/", (_req, res) => {
    res.json({ module: "proposals", status: "placeholder" });
});
