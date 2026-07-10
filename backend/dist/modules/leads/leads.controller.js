"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.importLeads = exports.aiMapLeadFields = exports.listLeads = void 0;
const ai_mapping_service_1 = require("../../services/ai-mapping.service");
const ai_extraction_service_1 = require("../../services/ai-extraction.service");
const async_handler_1 = require("../../utils/async-handler");
const leadStore = new Map();
let idCounter = 200;
function nextId() {
    return `LD-${++idCounter}`;
}
// ─────────────────────────────────────────────────────────────────────────────
// GET /api/leads
// ─────────────────────────────────────────────────────────────────────────────
exports.listLeads = (0, async_handler_1.asyncHandler)(async (_req, res) => {
    const leads = Array.from(leadStore.values());
    res.json({ leads, total: leads.length });
});
// ─────────────────────────────────────────────────────────────────────────────
// POST /api/leads/ai-map
// Body: { headers: string[], samples?: Record<string, string> }
// Returns: { mapping, usedAi }
// ─────────────────────────────────────────────────────────────────────────────
exports.aiMapLeadFields = (0, async_handler_1.asyncHandler)(async (req, res) => {
    const { headers, samples = {} } = req.body;
    if (!Array.isArray(headers) || headers.length === 0) {
        res.status(400).json({ error: "headers must be a non-empty array" });
        return;
    }
    const { mapping, usedAi } = await (0, ai_mapping_service_1.aiMapHeaders)(headers, samples);
    res.json({ mapping, usedAi });
});
// ─────────────────────────────────────────────────────────────────────────────
// POST /api/leads/import
//
// Body: {
//   rows: Record<string, string>[],         ← raw CSV rows
//   mapping: Record<string, string>,        ← header→CRM field mapping
// }
//
// Returns: {
//   imported:  number,
//   skipped:   number,
//   usedAi:    boolean,
//   leads:     StoredLead[],
//   skippedRecords: { rowIndex, reason, raw }[]
// }
// ─────────────────────────────────────────────────────────────────────────────
exports.importLeads = (0, async_handler_1.asyncHandler)(async (req, res) => {
    const { rows, mapping } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: "rows must be a non-empty array" });
        return;
    }
    if (!mapping || typeof mapping !== "object") {
        res.status(400).json({ error: "mapping is required" });
        return;
    }
    // AI batch extraction
    const { imported, skipped, usedAi } = await (0, ai_extraction_service_1.aiExtractRecords)(rows, mapping);
    // Persist imported records
    const saved = imported.map((rec) => {
        const id = nextId();
        const lead = { ...rec, id };
        leadStore.set(id, lead);
        return lead;
    });
    res.json({
        imported: saved.length,
        skipped: skipped.length,
        usedAi,
        leads: saved,
        skippedRecords: skipped,
    });
});
