import { Router } from "express";
import { aiMapLeadFields, importLeads, importLeadsStream, listLeads } from "./leads.controller";

export const leadsRouter = Router();

/** GET /api/leads - list all leads */
leadsRouter.get("/", listLeads);

/** POST /api/leads/ai-map - AI field mapping */
leadsRouter.post("/ai-map", aiMapLeadFields);

/** POST /api/leads/import - bulk import leads */
leadsRouter.post("/import", importLeads);

/** POST /api/leads/import-stream - bulk import with SSE batch progress */
leadsRouter.post("/import-stream", importLeadsStream);
