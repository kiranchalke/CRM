"use strict";
/**
 * AI batch extraction service.
 *
 * Takes raw CSV rows + a field mapping and uses Gemini to intelligently
 * extract and normalise each record into GrowEasy CRM format.
 * Processes rows in configurable batches to stay within token limits.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractByMapping = extractByMapping;
exports.aiExtractRecords = aiExtractRecords;
const generative_ai_1 = require("@google/generative-ai");
const env_1 = require("../config/env");
// ── Helpers ───────────────────────────────────────────────────────────────────
function emptyRecord() {
    return {
        name: "",
        email: "",
        country_code: "+91",
        mobile_without_country_code: "",
        company: "",
        city: "",
        state: "",
        country: "India",
        lead_owner: "",
        crm_status: "New",
        crm_note: "",
        data_source: "",
        possession_time: "",
        description: "",
        created_at: new Date().toISOString().slice(0, 10),
    };
}
const VALID_STATUSES = new Set([
    "New", "Contacted", "Qualified", "Negotiation", "Won", "Lost",
    "new", "contacted", "qualified", "negotiation", "won", "lost",
    "open", "Open", "OPEN",
]);
function normaliseStatus(raw) {
    const lower = raw.trim().toLowerCase();
    if (lower === "open")
        return "New";
    if (lower === "won")
        return "Won";
    if (lower === "lost")
        return "Lost";
    if (lower === "contacted")
        return "Contacted";
    if (lower === "qualified")
        return "Qualified";
    if (lower === "negotiation" || lower === "negotiating")
        return "Negotiation";
    // Check STATUSES list
    const found = ["New", "Contacted", "Qualified", "Negotiation", "Won", "Lost"]
        .find(s => s.toLowerCase() === lower);
    return found ?? "New";
}
// ── Rule-based extraction (no AI) ─────────────────────────────────────────────
function extractByMapping(rows, mapping) {
    const imported = [];
    const skipped = [];
    rows.forEach((row, idx) => {
        const rec = emptyRecord();
        const nameParts = [];
        // Build normalized key map for resilient lookups
        const normKeyMap = {};
        for (const k of Object.keys(row)) {
            normKeyMap[k.trim().toLowerCase()] = k;
        }
        for (const [col, field] of Object.entries(mapping)) {
            if (field === "unmapped")
                continue;
            let val = row[col];
            if (val === undefined) {
                const actualKey = normKeyMap[col.trim().toLowerCase()];
                if (actualKey)
                    val = row[actualKey];
            }
            const v = String(val ?? "").trim();
            if (!v)
                continue;
            if (field === "name") {
                nameParts.push(v);
            }
            else if (field === "crm_status") {
                rec.crm_status = normaliseStatus(v);
            }
            else {
                rec[field] = v;
            }
        }
        if (nameParts.length)
            rec.name = nameParts.join(" ").trim();
        if (!rec.name) {
            skipped.push({ rowIndex: idx + 2, reason: "Missing lead name", raw: row });
        }
        else {
            imported.push(rec);
        }
    });
    return { imported, skipped };
}
// ── AI batch extraction ───────────────────────────────────────────────────────
function buildExtractionPrompt(rows, mapping) {
    const mappedFields = Object.entries(mapping)
        .filter(([, f]) => f !== "unmapped")
        .map(([col, field]) => `"${col}" → ${field}`)
        .join(", ");
    const rowsJson = JSON.stringify(rows);
    return `You are a CRM data extraction assistant for GrowEasy CRM.

Field mapping (CSV column → CRM field):
${mappedFields}

CRM field rules:
- name: Lead's full name. If first_name + last_name columns exist, concatenate them.
- email: Valid email address. Leave empty if invalid.
- mobile_without_country_code: Digits only, no spaces/dashes, no country code.
- country_code: Country dial code like "+91". Default to "+91" if not present.
- crm_status: MUST be one of: New, Contacted, Qualified, Negotiation, Won, Lost. Map "Open" → "New".
- company: Organisation name. Use empty string if not available.
- city, state, country: Location fields. Extract only the relevant part.
- lead_owner: Salesperson name.
- data_source: Lead origin (Facebook Ads, Google Ads, Website, etc.)
- crm_note, description: Free text notes.
- possession_time: Property timeline.
- created_at: ISO date YYYY-MM-DD. Use today if not present.

Raw rows to extract (array of row objects):
${rowsJson}

Instructions:
1. For each row, produce a GrowEasy CRM record using the field mapping above.
2. If a row cannot produce a valid lead (no name at all), mark it as skipped.
3. Return a JSON object with two arrays:
   - "imported": array of extracted GrowEasy records
   - "skipped": array of objects with { rowIndex, reason } (rowIndex is 1-based within this batch)
4. Do not include markdown, explanations, or any text outside the JSON.

Respond with JSON only:`;
}
function parseExtractionResponse(text, batchRows, batchOffset) {
    const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch)
        return { imported: [], skipped: [] };
    try {
        const parsed = JSON.parse(jsonMatch[0]);
        const imported = (parsed.imported ?? []).map((r) => {
            const base = emptyRecord();
            if (typeof r === "object" && r !== null) {
                const rec = r;
                for (const key of Object.keys(base)) {
                    if (typeof rec[key] === "string") {
                        base[key] = rec[key];
                    }
                }
                // Normalise status
                if (typeof rec.crm_status === "string") {
                    base.crm_status = normaliseStatus(rec.crm_status);
                }
            }
            return base;
        });
        const skipped = (parsed.skipped ?? []).map((s) => ({
            rowIndex: batchOffset + (s.rowIndex ?? 1),
            reason: s.reason ?? "Unknown reason",
            raw: batchRows[(s.rowIndex ?? 1) - 1] ?? {},
        }));
        return { imported, skipped };
    }
    catch {
        return { imported: [], skipped: [] };
    }
}
/**
 * Extract CRM records from raw CSV rows using Gemini AI in batches.
 * Falls back to rule-based extraction if AI is unavailable.
 */
async function aiExtractRecords(rows, mapping) {
    if (!env_1.env.GEMINI_API_KEY) {
        return { ...extractByMapping(rows, mapping), usedAi: false };
    }
    const genAI = new generative_ai_1.GoogleGenerativeAI(env_1.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: env_1.env.GEMINI_MODEL });
    const batchSize = env_1.env.AI_BATCH_SIZE;
    const allImported = [];
    const allSkipped = [];
    // Split rows into batches
    for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        const prompt = buildExtractionPrompt(batch, mapping);
        let succeeded = false;
        for (let attempt = 0; attempt <= env_1.env.AI_MAX_RETRIES; attempt++) {
            try {
                const result = await model.generateContent(prompt);
                const text = result.response.text();
                const { imported, skipped } = parseExtractionResponse(text, batch, i + 2);
                allImported.push(...imported);
                allSkipped.push(...skipped);
                succeeded = true;
                break;
            }
            catch {
                if (attempt < env_1.env.AI_MAX_RETRIES) {
                    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
                }
            }
        }
        if (!succeeded) {
            // Fall back to rule-based for this batch
            const fallback = extractByMapping(batch, mapping);
            allImported.push(...fallback.imported);
            allSkipped.push(...fallback.skipped.map((s) => ({ ...s, rowIndex: s.rowIndex + i })));
        }
    }
    return { imported: allImported, skipped: allSkipped, usedAi: true };
}
