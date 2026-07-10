"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.leadsRouter = void 0;
const express_1 = require("express");
const leads_controller_1 = require("./leads.controller");
exports.leadsRouter = (0, express_1.Router)();
/** GET /api/leads - list all leads */
exports.leadsRouter.get("/", leads_controller_1.listLeads);
/** POST /api/leads/ai-map - AI field mapping */
exports.leadsRouter.post("/ai-map", leads_controller_1.aiMapLeadFields);
/** POST /api/leads/import - bulk import leads */
exports.leadsRouter.post("/import", leads_controller_1.importLeads);
