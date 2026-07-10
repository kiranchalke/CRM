"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activitiesRouter = void 0;
const express_1 = require("express");
exports.activitiesRouter = (0, express_1.Router)();
exports.activitiesRouter.get("/", (_req, res) => {
    res.json({ module: "activities", status: "placeholder" });
});
