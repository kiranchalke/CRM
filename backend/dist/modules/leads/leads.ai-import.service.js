"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.processAiCsvImport = processAiCsvImport;
exports.parseCsvForPreview = parseCsvForPreview;
const openai_1 = __importDefault(require("openai"));
const sync_1 = require("csv-parse/sync");
const env_1 = require("../../config/env");
const leads_types_1 = require("./leads.types");
const HEADER_CANDIDATES = {
    created_at: ["created_at", "createdat", "date", "created date", "lead date", "timestamp"],
    name: ["name", "full name", "lead name", "customer name", "client name"],
    email: ["email", "email address", "mail", "primary email"],
    country_code: ["country_code", "country code", "isd", "isd code"],
    mobile_without_country_code: [
        "mobile_without_country_code",
        "phone",
        "mobile",
        "mobile number",
        "contact",
        "contact number",
        "whatsapp",
    ],
    company: ["company", "company name", "organization", "business name"],
    city: ["city", "town"],
    state: ["state", "province", "region"],
    country: ["country", "nation"],
    lead_owner: ["lead owner", "owner", "assigned to", "assignee", "sales owner"],
    crm_status: ["crm status", "status", "lead status", "stage"],
    crm_note: ["crm note", "notes", "remarks", "comment", "description note"],
    data_source: ["source", "data source", "campaign source", "channel"],
    possession_time: ["possession time", "possession", "move in", "handover"],
    description: ["description", "details", "message", "query"],
};
function normalize(value) {
    return value
        .toLowerCase()
        .replace(/[_-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
function firstNonEmpty(...values) {
    for (const value of values) {
        if (typeof value === "string" && value.trim()) {
            return value.trim();
        }
    }
    return "";
}
function extractEmails(input) {
    return input.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
}
function extractPhones(input) {
    return input
        .match(/(?:\+?\d[\d\s\-()]{7,}\d)/g)
        ?.map((v) => v.replace(/[^\d+]/g, "")) ?? [];
}
function mapStatus(raw) {
    const v = normalize(raw);
    if (v.includes("sale") || v.includes("won") || v.includes("closed"))
        return "SALE_DONE";
    if (v.includes("bad") || v.includes("junk") || v.includes("lost"))
        return "BAD_LEAD";
    if (v.includes("connect") || v.includes("busy") || v.includes("no answer"))
        return "DID_NOT_CONNECT";
    return "GOOD_LEAD_FOLLOW_UP";
}
function mapDataSource(raw) {
    const v = normalize(raw);
    for (const source of leads_types_1.ALLOWED_DATA_SOURCES) {
        if (v.includes(normalize(source)))
            return source;
    }
    return "";
}
function parseRawCsv(content) {
    const rows = (0, sync_1.parse)(content, {
        columns: true,
        skip_empty_lines: true,
        relax_column_count: true,
        bom: true,
        trim: true,
    });
    return rows.map((row) => {
        const out = {};
        for (const [key, value] of Object.entries(row)) {
            out[key] = String(value ?? "").trim();
        }
        return out;
    });
}
function toHeuristicLead(raw) {
    const normalizedEntryList = Object.entries(raw).map(([k, v]) => [normalize(k), v]);
    const lookup = (field) => {
        const candidates = HEADER_CANDIDATES[field];
        for (const [header, value] of normalizedEntryList) {
            if (candidates.some((candidate) => header.includes(normalize(candidate)))) {
                return value;
            }
        }
        return "";
    };
    const joinedText = Object.values(raw).join(" | ");
    const emails = extractEmails(firstNonEmpty(lookup("email"), joinedText));
    const phones = extractPhones(firstNonEmpty(lookup("mobile_without_country_code"), joinedText));
    const primaryPhone = phones[0] ?? "";
    const countryCode = primaryPhone.startsWith("+")
        ? primaryPhone.slice(0, Math.max(0, primaryPhone.length - 10))
        : "";
    const mobileWithoutCode = primaryPhone.startsWith("+")
        ? primaryPhone.slice(countryCode.length).replace(/\D/g, "")
        : primaryPhone.replace(/\D/g, "");
    const noteParts = [
        lookup("crm_note"),
        emails.length > 1 ? `Extra emails: ${emails.slice(1).join(", ")}` : "",
        phones.length > 1 ? `Extra phones: ${phones.slice(1).join(", ")}` : "",
    ].filter(Boolean);
    return {
        created_at: firstNonEmpty(lookup("created_at"), new Date().toISOString()),
        name: firstNonEmpty(lookup("name")),
        email: emails[0] ?? "",
        country_code: firstNonEmpty(lookup("country_code"), countryCode),
        mobile_without_country_code: mobileWithoutCode,
        company: firstNonEmpty(lookup("company")),
        city: firstNonEmpty(lookup("city")),
        state: firstNonEmpty(lookup("state")),
        country: firstNonEmpty(lookup("country")),
        lead_owner: firstNonEmpty(lookup("lead_owner")),
        crm_status: mapStatus(firstNonEmpty(lookup("crm_status"))),
        crm_note: noteParts.join(" | "),
        data_source: mapDataSource(firstNonEmpty(lookup("data_source"))),
        possession_time: firstNonEmpty(lookup("possession_time")),
        description: firstNonEmpty(lookup("description")),
    };
}
function sanitizeLead(input) {
    const status = leads_types_1.ALLOWED_CRM_STATUS.includes(input.crm_status)
        ? input.crm_status
        : "GOOD_LEAD_FOLLOW_UP";
    const dataSource = leads_types_1.ALLOWED_DATA_SOURCES.includes(input.data_source)
        ? input.data_source
        : "";
    const createdAt = input.created_at && !Number.isNaN(Date.parse(input.created_at))
        ? input.created_at
        : new Date().toISOString();
    return {
        created_at: createdAt,
        name: (input.name ?? "").trim(),
        email: (input.email ?? "").trim(),
        country_code: (input.country_code ?? "").trim(),
        mobile_without_country_code: (input.mobile_without_country_code ?? "").trim(),
        company: (input.company ?? "").trim(),
        city: (input.city ?? "").trim(),
        state: (input.state ?? "").trim(),
        country: (input.country ?? "").trim(),
        lead_owner: (input.lead_owner ?? "").trim(),
        crm_status: status,
        crm_note: (input.crm_note ?? "").trim(),
        data_source: dataSource,
        possession_time: (input.possession_time ?? "").trim(),
        description: (input.description ?? "").trim(),
    };
}
function needsSkip(lead) {
    return !lead.email && !lead.mobile_without_country_code;
}
async function mapBatchWithAi(records) {
    if (!env_1.env.OPENAI_API_KEY) {
        return records.map((raw) => toHeuristicLead(raw));
    }
    const client = new openai_1.default({ apiKey: env_1.env.OPENAI_API_KEY });
    const prompt = `
Map each input record into GrowEasy CRM fields.
Rules:
- Output JSON with shape: { "records": GrowEasyLead[] }
- Keep records array size same as input.
- Allowed crm_status only: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE.
- Allowed data_source only: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots. Else "".
- created_at must be JS Date parseable.
- If multiple emails or phones, keep first in respective field and append rest in crm_note.
- If field missing, use empty string.
- Never add markdown.

Input records JSON:
${JSON.stringify(records)}
`;
    const completion = await client.chat.completions.create({
        model: env_1.env.OPENAI_MODEL,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
    });
    const rawText = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(rawText);
    const mapped = parsed.records ?? [];
    if (mapped.length !== records.length) {
        return records.map((raw) => toHeuristicLead(raw));
    }
    return mapped.map((entry) => sanitizeLead(entry));
}
function batchArray(items, size) {
    const out = [];
    for (let i = 0; i < items.length; i += size) {
        out.push(items.slice(i, i + size));
    }
    return out;
}
async function processAiCsvImport(csvContent) {
    const rawRecords = parseRawCsv(csvContent);
    const batches = batchArray(rawRecords, Math.max(1, env_1.env.AI_BATCH_SIZE));
    const parsedRecords = [];
    const skippedRecords = [];
    let baseRow = 0;
    for (const batch of batches) {
        const mapped = await mapBatchWithAi(batch);
        mapped.forEach((lead, idx) => {
            const rowIndex = baseRow + idx + 1;
            const normalizedLead = sanitizeLead(lead);
            if (needsSkip(normalizedLead)) {
                skippedRecords.push({
                    rowIndex,
                    reason: "Missing both email and mobile number",
                    raw: batch[idx],
                });
            }
            else {
                parsedRecords.push(normalizedLead);
            }
        });
        baseRow += batch.length;
    }
    return {
        totalRows: rawRecords.length,
        totalImported: parsedRecords.length,
        totalSkipped: skippedRecords.length,
        parsedRecords,
        skippedRecords,
    };
}
function parseCsvForPreview(csvContent) {
    return parseRawCsv(csvContent);
}
