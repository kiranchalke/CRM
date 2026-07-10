"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseCsvRows = parseCsvRows;
exports.processSimpleCsvImport = processSimpleCsvImport;
const sync_1 = require("csv-parse/sync");
const env_1 = require("../../config/env");
const leads_types_1 = require("./leads.types");
const EXPECTED_FIELDS = [
    "created_at",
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
];
function normalizeHeader(header) {
    return header
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "");
}
function firstNonEmpty(...values) {
    for (const v of values) {
        if (typeof v === "string" && v.trim().length > 0)
            return v.trim();
    }
    return "";
}
function extractEmails(input) {
    return (input.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []);
}
function extractPhones(input) {
    // Very forgiving phone extraction; we keep digits + optional leading '+'.
    const matches = input.match(/(?:\+?\d[\d\s\-()]{7,}\d)/g) ?? [];
    return matches.map((v) => v.replace(/[^\d+]/g, ""));
}
function normalizeStatus(raw) {
    const v = normalizeHeader(raw);
    const allowed = leads_types_1.ALLOWED_CRM_STATUS;
    for (const status of allowed) {
        const n = normalizeHeader(status);
        if (v.includes(n))
            return status;
        // friendly synonyms
        if (n === "sale_done" && (v.includes("sale") || v.includes("won"))) {
            return "SALE_DONE";
        }
        if (n === "bad_lead" && (v.includes("bad") || v.includes("lost"))) {
            return "BAD_LEAD";
        }
        if (n === "did_not_connect" && (v.includes("noanswer") || v.includes("busy") || v.includes("notconnect"))) {
            return "DID_NOT_CONNECT";
        }
        if (n === "good_lead_follow_up" && (v.includes("good") || v.includes("followup") || v.includes("follow_up"))) {
            return "GOOD_LEAD_FOLLOW_UP";
        }
    }
    // Default if not confidently matched.
    return "GOOD_LEAD_FOLLOW_UP";
}
function normalizeDataSource(raw) {
    const v = normalizeHeader(raw);
    for (const source of leads_types_1.ALLOWED_DATA_SOURCES) {
        const n = normalizeHeader(source);
        if (!v)
            return "";
        if (v.includes(n))
            return source;
    }
    return "";
}
function sanitizeCreatedAt(raw) {
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime()))
        return "";
    // Keep it ISO; frontend can still display it easily.
    return dt.toISOString();
}
function mapRecord(raw, rowIndex) {
    // Build normalized header lookup for this row.
    const normalizedMap = Object.fromEntries(Object.entries(raw).map(([k, v]) => [normalizeHeader(k), String(v ?? "")]));
    const get = (field) => {
        const n = normalizeHeader(field);
        return normalizedMap[n] ?? "";
    };
    const emails = extractEmails(get("email") || "");
    const phones = extractPhones(get("mobile_without_country_code") || "");
    // Skip if neither email nor mobile exists.
    if (!emails.length && !phones.length) {
        return {
            lead: {
                created_at: "",
                name: "",
                email: "",
                country_code: "",
                mobile_without_country_code: "",
                company: "",
                city: "",
                state: "",
                country: "",
                lead_owner: "",
                crm_status: "GOOD_LEAD_FOLLOW_UP",
                crm_note: "",
                data_source: "",
                possession_time: "",
                description: "",
            },
            skipped: true,
            skipReason: "Missing both email and mobile number",
        };
    }
    const firstEmail = emails[0] ?? "";
    const extraEmails = emails.slice(1);
    const firstPhone = phones[0] ?? "";
    // country_code + mobile_without_country_code splitting is heuristic;
    // if it begins with '+', we treat the last 10 digits as local number.
    const onlyDigits = firstPhone.replace(/[^\d]/g, "");
    const countryCode = firstPhone.startsWith("+")
        ? onlyDigits.slice(0, Math.max(0, onlyDigits.length - 10))
        : "";
    const mobileWithoutCountryCode = firstPhone.startsWith("+")
        ? onlyDigits.slice(Math.max(0, onlyDigits.length - 10))
        : onlyDigits;
    const extraPhones = phones.slice(1);
    const baseCrmNote = firstNonEmpty(get("crm_note"));
    const crm_note = [
        baseCrmNote,
        extraEmails.length ? `Extra emails: ${extraEmails.join(", ")}` : "",
        extraPhones.length ? `Extra phones: ${extraPhones.join(", ")}` : "",
    ]
        .filter(Boolean)
        .join(" | ");
    const crm_status = normalizeStatus(get("crm_status"));
    const data_source = normalizeDataSource(get("data_source"));
    const lead = {
        created_at: sanitizeCreatedAt(get("created_at")),
        name: firstNonEmpty(get("name")),
        email: firstNonEmpty(firstEmail),
        country_code: firstNonEmpty(get("country_code"), countryCode),
        mobile_without_country_code: firstNonEmpty(get("mobile_without_country_code"), mobileWithoutCountryCode),
        company: firstNonEmpty(get("company")),
        city: firstNonEmpty(get("city")),
        state: firstNonEmpty(get("state")),
        country: firstNonEmpty(get("country")),
        lead_owner: firstNonEmpty(get("lead_owner")),
        crm_status,
        crm_note,
        data_source,
        possession_time: firstNonEmpty(get("possession_time")),
        description: firstNonEmpty(get("description")),
    };
    // Guarantee allowed status values.
    if (!leads_types_1.ALLOWED_CRM_STATUS.includes(lead.crm_status)) {
        lead.crm_status = "GOOD_LEAD_FOLLOW_UP";
    }
    if (lead.data_source &&
        !leads_types_1.ALLOWED_DATA_SOURCES.includes(lead.data_source)) {
        lead.data_source = "";
    }
    return { lead, skipped: false };
}
function parseCsvRows(content) {
    const rows = (0, sync_1.parse)(content, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        trim: true,
        relax_column_count: true,
    });
    const rawRecords = rows.map((row) => {
        const out = {};
        Object.entries(row).forEach(([k, v]) => {
            out[k] = String(v ?? "");
        });
        return out;
    });
    return rawRecords;
}
async function processSimpleCsvImport(csvContent) {
    // env is unused here but kept for parity/extensibility.
    void env_1.env;
    const rawRecords = parseCsvRows(csvContent);
    const parsedRecords = [];
    const skippedRecords = [];
    rawRecords.forEach((raw, idx) => {
        const rowIndex = idx + 1;
        const mapped = mapRecord(raw, rowIndex);
        if (mapped.skipped) {
            skippedRecords.push({
                rowIndex,
                reason: mapped.skipReason ?? "Invalid record",
                raw,
            });
            return;
        }
        parsedRecords.push(mapped.lead);
    });
    return {
        totalRows: rawRecords.length,
        totalImported: parsedRecords.length,
        totalSkipped: skippedRecords.length,
        parsedRecords,
        skippedRecords,
    };
}
