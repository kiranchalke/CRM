"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.contactsRouter = void 0;
const express_1 = require("express");
exports.contactsRouter = (0, express_1.Router)();
exports.contactsRouter.get("/", (_req, res) => {
    res.json({ module: "contacts", status: "placeholder" });
});
