"use strict";
/**
 * AI-powered CSV field mapping using Google Gemini.
 *
 * Given CSV column headers (and optional sample values), this service asks
 * Gemini to determine which GrowEasy CRM field each column best maps to.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CRM_FIELD_KEYS = void 0;
exports.fallbackMapHeaders = fallbackMapHeaders;
exports.aiMapHeaders = aiMapHeaders;
const generative_ai_1 = require("@google/generative-ai");
const env_1 = require("../config/env");
// ── GrowEasy CRM target fields ────────────────────────────────────────────────
exports.CRM_FIELD_KEYS = [
    "name",
    "email",
    "country_code",
    "mobile_without_country_code",
    "company",
    "city",
    "state",
    "country",
    "lead_owner",
    "crm_status",
    "crm_note",
    "data_source",
    "possession_time",
    "description",
    "created_at",
];
// ── Prompt construction ───────────────────────────────────────────────────────
function buildPrompt(headers, samples) {
    const fieldList = exports.CRM_FIELD_KEYS.join(", ");
    const rows = headers
        .map((h) => {
        const sample = samples[h] ? ` (sample: "${samples[h]}")` : "";
        return `  - "${h}"${sample}`;
    })
        .join("\n");
    return `You are a CRM data migration expert. Map CSV column headers to GrowEasy CRM field keys EXACTLY.

AVAILABLE CRM FIELD KEYS (use these exact strings only):
${fieldList}

FIELD DEFINITIONS:
- name: The lead's full name. Map columns like "Name", "Full Name", "Contact Name", "First Name", "Last Name", "Student Name", "Client Name"
- email: Email address. Map "Email", "Email Address", "E-mail"
- country_code: Phone country code only (e.g. +91). Map "Country Code", "ISD Code"
- mobile_without_country_code: Phone number digits without country code. Map "Phone", "Mobile", "Contact No", "WhatsApp", "Cell"
- company: Organisation/company name. Map "Company", "Organisation", "School", "Institute", "Firm"
- city: City only. Map "City". Do NOT map "Address" to city.
- state: State/province. Map "State", "Province"
- country: Country. Map "Country", "Nation"
- lead_owner: The salesperson/agent assigned. Map "Lead Owner", "Owner", "Assigned To", "Agent", "Sales Rep"
- crm_status: Lead pipeline status. Map ONLY ONE status column — prefer "Status" over "Lead Stage". Values like New/Open/Qualified/Won/Lost
- crm_note: Notes about the lead. Map "Notes", "Comments", "Remarks", "Description"
- data_source: Where the lead came from. Map "Source", "Lead Source", "Channel", "Medium", "Campaign Source"
- possession_time: Property possession/handover timeline. Map "Possession", "Handover Date", "Ready By"
- description: Extra description/info. Map "Description", "Details", "Additional Info"
- created_at: When the lead was created. Map "Created", "Created At", "Date", "Submitted On"

RULES:
1. Return ONLY a valid JSON object — no markdown, no explanation, no extra text
2. Each header must appear exactly once as a key in the JSON
3. Use "unmapped" for columns that don't match any CRM field (e.g. IDs, scores, zip codes, board names, internal codes)
4. If there are BOTH "Status" and "Lead Stage" columns, map "Status" → crm_status and "Lead Stage" → unmapped
5. Map "Name" → name (the lead's personal name, NOT a column called "Lead Name" referring to a deal name)
6. Do NOT map score columns, quality columns, zone columns, board columns, or address columns to any CRM field
7. For columns like "Contact 1", "Contact 2" — map to mobile_without_country_code or email depending on the sample value

CSV COLUMNS TO MAP:
${rows}

Respond with JSON only:`;
}
// ── Fallback: rule-based mapper (used when AI is unavailable) ─────────────────
function normalize(value) {
    return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}
const FUZZY_MAP = [
    // name — high priority, exact patterns only
    { patterns: [/^name$/, /^fullname$/, /^contactname$/, /^leadname$/, /^clientname$/, /^studentname$/], field: "name", priority: 10 },
    { patterns: [/^firstname$/, /^fname$/], field: "name", priority: 8 },
    { patterns: [/^lastname$/, /^lname$/], field: "name", priority: 8 },
    // email
    { patterns: [/^email$/, /^emailaddress$/, /^email1$/], field: "email", priority: 10 },
    { patterns: [/email/], field: "email", priority: 5 },
    // country code
    { patterns: [/countrycode/, /isdcode/], field: "country_code", priority: 10 },
    // phone — exact first, then broad
    { patterns: [/^mobile$/, /^phone$/, /^contactno$/, /^cell$/, /^whatsapp$/], field: "mobile_without_country_code", priority: 10 },
    { patterns: [/mobile|whatsapp/], field: "mobile_without_country_code", priority: 5 },
    { patterns: [/^phone/, /^contact\d?$/], field: "mobile_without_country_code", priority: 4 },
    // company
    { patterns: [/^company$/, /^organisation$/, /^organization$/, /^school$/, /^institute$/, /^firm$/], field: "company", priority: 10 },
    { patterns: [/company|organisation|organization/], field: "company", priority: 5 },
    // city — exact only, "Address" must NOT map here
    { patterns: [/^city$/], field: "city", priority: 10 },
    // state
    { patterns: [/^state$/, /^province$/], field: "state", priority: 10 },
    // country
    { patterns: [/^country$/, /^nation$/], field: "country", priority: 10 },
    // lead owner
    { patterns: [/^leadowner$/, /^owner$/, /^assignedto$/, /^agent$/, /^salesrep$/], field: "lead_owner", priority: 10 },
    { patterns: [/owner|assignedto|agentname/], field: "lead_owner", priority: 5 },
    // crm_status — "Status" beats "Lead Stage"
    { patterns: [/^status$/], field: "crm_status", priority: 10 },
    { patterns: [/^leadstage$/, /^stage$/, /^pipeline$/], field: "crm_status", priority: 6 },
    // notes
    { patterns: [/^notes$/, /^comments$/, /^remarks$/], field: "crm_note", priority: 10 },
    { patterns: [/note|comment|remark/], field: "crm_note", priority: 5 },
    // data source
    { patterns: [/^source$/, /^leadsource$/, /^channel$/, /^medium$/], field: "data_source", priority: 10 },
    { patterns: [/source|channel|medium/], field: "data_source", priority: 5 },
    // possession time
    { patterns: [/possession|handover|readyby/], field: "possession_time", priority: 10 },
    // description
    { patterns: [/^description$/, /^details$/, /^additionalinfo$/], field: "description", priority: 10 },
    // created_at
    { patterns: [/^createdat$/, /^created$/, /^submittedon$/, /^date$/], field: "created_at", priority: 10 },
    { patterns: [/created|submitted|timestamp/], field: "created_at", priority: 5 },
];
function fallbackMapHeaders(headers) {
    // Track which CRM fields are already claimed and at what priority
    const claimedAt = {};
    const result = {};
    for (const header of headers) {
        const normalized = normalize(header);
        let bestField = "unmapped";
        let bestPriority = -1;
        for (const { patterns, field, priority } of FUZZY_MAP) {
            if (patterns.some((p) => p.test(normalized))) {
                if (priority > bestPriority) {
                    bestPriority = priority;
                    bestField = field;
                }
            }
        }
        // Resolve conflicts: if this CRM field is already taken by a higher-priority column, skip
        if (bestField !== "unmapped") {
            const existing = claimedAt[bestField] ?? -1;
            if (bestPriority >= existing) {
                // Evict the previous winner if we're strictly better
                if (bestPriority > existing) {
                    // Find the previous header that claimed this field and reset it
                    for (const [h, f] of Object.entries(result)) {
                        if (f === bestField) {
                            result[h] = "unmapped";
                            break;
                        }
                    }
                }
                claimedAt[bestField] = bestPriority;
                result[header] = bestField;
            }
            else {
                result[header] = "unmapped";
            }
        }
        else {
            result[header] = "unmapped";
        }
    }
    return result;
}
// ── Gemini-powered mapper ─────────────────────────────────────────────────────
function parseGeminiResponse(text) {
    // Strip markdown code fences if present
    const cleaned = text
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .trim();
    // Extract the first JSON object
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch)
        return null;
    try {
        const parsed = JSON.parse(jsonMatch[0]);
        const result = {};
        for (const [key, value] of Object.entries(parsed)) {
            if (typeof value === "string" &&
                (exports.CRM_FIELD_KEYS.includes(value) || value === "unmapped")) {
                result[key] = value;
            }
            else {
                result[key] = "unmapped";
            }
        }
        return result;
    }
    catch {
        return null;
    }
}
/**
 * Use Gemini to map CSV column headers to GrowEasy CRM field keys.
 * Falls back to a rule-based mapper if AI is unavailable or fails.
 */
async function aiMapHeaders(headers, samples = {}) {
    if (!env_1.env.GEMINI_API_KEY) {
        return { mapping: fallbackMapHeaders(headers), usedAi: false };
    }
    const genAI = new generative_ai_1.GoogleGenerativeAI(env_1.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: env_1.env.GEMINI_MODEL });
    const prompt = buildPrompt(headers, samples);
    let lastError;
    for (let attempt = 0; attempt <= env_1.env.AI_MAX_RETRIES; attempt++) {
        try {
            const result = await model.generateContent(prompt);
            const text = result.response.text();
            const parsed = parseGeminiResponse(text);
            if (!parsed) {
                throw new Error("Gemini returned unparseable JSON");
            }
            // Ensure every header has a mapping entry
            const complete = {};
            for (const header of headers) {
                complete[header] = parsed[header] ?? "unmapped";
            }
            return { mapping: complete, usedAi: true };
        }
        catch (err) {
            lastError = err;
            if (attempt < env_1.env.AI_MAX_RETRIES) {
                await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
            }
        }
    }
    console.warn("[ai-mapping] Gemini failed, falling back to rule-based mapper:", lastError);
    return { mapping: fallbackMapHeaders(headers), usedAi: false };
}
