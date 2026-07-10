"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsRouter = void 0;
const express_1 = require("express");
exports.accountsRouter = (0, express_1.Router)();
exports.accountsRouter.get("/", (_req, res) => {
    res.json({ module: "accounts", status: "placeholder" });
});
