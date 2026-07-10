"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.opportunitiesRouter = void 0;
const express_1 = require("express");
exports.opportunitiesRouter = (0, express_1.Router)();
exports.opportunitiesRouter.get("/", (_req, res) => {
    res.json({ module: "opportunities", status: "placeholder" });
});
