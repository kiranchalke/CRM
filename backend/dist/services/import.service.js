"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportService = void 0;
const env_1 = require("../config/env");
const csv_service_1 = require("./csv.service");
const gemini_service_1 = require("./gemini.service");
const import_types_1 = require("../types/import.types");
const app_error_1 = require("../utils/app-error");
const batch_1 = require("../utils/batch");
const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_CANDIDATE_REGEX = /\+?\d[\d\s().-]{6,}\d/g;
function asCleanString(value) {
    return String(value ?? "")
        .replace(/\r\n|\r|\n/g, "\\n")
        .trim();
}
function uniqueValues(values) {
    return Array.from(new Set(values.filter(Boolean)));
}
function extractEmails(value) {
    return uniqueValues(Array.from(value.matchAll(EMAIL_REGEX), ([match]) => match.toLowerCase()));
}
function extractPhoneCandidates(value) {
    const matches = value.match(PHONE_CANDIDATE_REGEX) ?? [];
    return uniqueValues(matches
        .map((match) => match.replace(/[^\d+]/g, ""))
        .map((match) => {
        const hasPrefix = match.startsWith("+");
        const digits = match.replace(/[^\d]/g, "");
        return hasPrefix ? `+${digits}` : digits;
    })
        .filter((match) => {
        const digitCount = match.replace(/[^\d]/g, "").length;
        return digitCount >= 7 && digitCount <= 15;
    }));
}
function sanitizeMobile(value) {
    return value.replace(/[^\d]/g, "");
}
function sanitizeCountryCode(value) {
    const cleaned = value.replace(/[^\d+]/g, "");
    if (!cleaned)
        return "";
    return cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
}
function appendNotes(...notes) {
    return notes.map((note) => asCleanString(note)).filter(Boolean).join(" | ");
}
function isCrmStatus(value) {
    return import_types_1.CRM_STATUSES.includes(value);
}
function isDataSource(value) {
    return import_types_1.DATA_SOURCES.includes(value);
}
function normalizeEmail(value) {
    const emails = extractEmails(value);
    return {
        email: emails[0] ?? "",
        extraEmails: emails.slice(1),
        unparsedEmail: !emails.length && value ? value : "",
    };
}
function normalizePhone(value, countryCode) {
    const candidates = extractPhoneCandidates(value);
    const primaryCandidate = candidates[0] ?? value;
    let normalizedCountryCode = sanitizeCountryCode(countryCode);
    let mobile = sanitizeMobile(primaryCandidate);
    if (normalizedCountryCode && mobile.startsWith(sanitizeMobile(normalizedCountryCode))) {
        mobile = mobile.slice(sanitizeMobile(normalizedCountryCode).length);
    }
    if (!normalizedCountryCode && primaryCandidate.trim().startsWith("+") && mobile.length > 10) {
        normalizedCountryCode = `+${mobile.slice(0, mobile.length - 10)}`;
        mobile = mobile.slice(-10);
    }
    return {
        countryCode: normalizedCountryCode,
        mobile,
        extraPhones: candidates.slice(1),
        unparsedPhone: !mobile && value ? value : "",
    };
}
function rowContainsContact(row) {
    const searchableText = Object.values(row.data).join(" ");
    return (extractEmails(searchableText).length > 0 ||
        extractPhoneCandidates(searchableText).length > 0);
}
function splitRowsByContact(rows) {
    const processableRows = [];
    const skippedRecords = [];
    for (const row of rows) {
        if (rowContainsContact(row)) {
            processableRows.push(row);
            continue;
        }
        skippedRecords.push(skippedFromRow(row, "Missing both email and mobile"));
    }
    return { processableRows, skippedRecords };
}
function sanitizeLead(record) {
    const emailInfo = normalizeEmail(asCleanString(record.email));
    const phoneInfo = normalizePhone(asCleanString(record.mobile_without_country_code), asCleanString(record.country_code));
    const extraNotes = [
        emailInfo.extraEmails.length
            ? `Additional emails: ${emailInfo.extraEmails.join(", ")}`
            : "",
        emailInfo.unparsedEmail ? `Unparsed email field: ${emailInfo.unparsedEmail}` : "",
        phoneInfo.extraPhones.length
            ? `Additional mobile numbers: ${phoneInfo.extraPhones.join(", ")}`
            : "",
        phoneInfo.unparsedPhone ? `Unparsed mobile field: ${phoneInfo.unparsedPhone}` : "",
    ];
    return {
        created_at: record.created_at && !Number.isNaN(Date.parse(record.created_at))
            ? new Date(record.created_at).toISOString()
            : "",
        name: asCleanString(record.name),
        email: emailInfo.email,
        country_code: phoneInfo.countryCode,
        mobile_without_country_code: phoneInfo.mobile,
        company: asCleanString(record.company),
        city: asCleanString(record.city),
        state: asCleanString(record.state),
        country: asCleanString(record.country),
        lead_owner: asCleanString(record.lead_owner),
        crm_status: isCrmStatus(record.crm_status)
            ? record.crm_status
            : "GOOD_LEAD_FOLLOW_UP",
        crm_note: appendNotes(record.crm_note, ...extraNotes),
        data_source: isDataSource(record.data_source) ? record.data_source : "",
        possession_time: asCleanString(record.possession_time),
        description: asCleanString(record.description),
    };
}
function hasContact(lead) {
    return Boolean(lead.email || lead.mobile_without_country_code);
}
function skippedFromRow(row, reason) {
    return {
        rowIndex: row.rowIndex,
        reason,
        raw: row.data,
    };
}
function keyBySourceRow(items) {
    const byRow = new Map();
    for (const item of items) {
        if (!byRow.has(item.sourceRowNumber)) {
            byRow.set(item.sourceRowNumber, item);
        }
    }
    return byRow;
}
function reconcileBatch(rows, aiResult) {
    const importedByRow = keyBySourceRow(aiResult.records);
    const skippedByRow = keyBySourceRow(aiResult.skippedRecords);
    const records = [];
    const skippedRecords = [];
    for (const row of rows) {
        const skipped = skippedByRow.get(row.rowIndex);
        if (skipped) {
            skippedRecords.push(skippedFromRow(row, skipped.reason));
            continue;
        }
        const imported = importedByRow.get(row.rowIndex);
        if (!imported) {
            skippedRecords.push(skippedFromRow(row, "AI did not return a mapping decision for this row"));
            continue;
        }
        const lead = sanitizeLead(imported);
        if (!hasContact(lead)) {
            skippedRecords.push(skippedFromRow(row, "Missing both email and mobile after AI mapping"));
            continue;
        }
        records.push(lead);
    }
    return { records, skippedRecords };
}
function getBatchFailureReason(error) {
    if (error instanceof Error && error.message) {
        return `AI batch failed: ${error.message}`;
    }
    return "AI batch failed";
}
class ImportService {
    geminiService;
    constructor(geminiService = new gemini_service_1.GeminiService()) {
        this.geminiService = geminiService;
    }
    async importCsv(buffer) {
        const startedAt = Date.now();
        const rows = await (0, csv_service_1.parseCsvBuffer)(buffer);
        const { processableRows, skippedRecords: preSkippedRecords } = splitRowsByContact(rows);
        const batches = (0, batch_1.chunkArray)(processableRows, env_1.env.AI_BATCH_SIZE);
        const results = await (0, batch_1.runWithConcurrency)(batches, env_1.env.AI_BATCH_CONCURRENCY, async (batch) => this.processBatch(batch));
        const records = results.flatMap((result) => result.records);
        const skippedRecords = [
            ...preSkippedRecords,
            ...results.flatMap((result) => result.skippedRecords),
        ];
        return {
            success: true,
            imported: records.length,
            skipped: skippedRecords.length,
            totalRows: rows.length,
            processingTimeMs: Date.now() - startedAt,
            records,
            skippedRecords,
        };
    }
    async processBatch(rows) {
        try {
            const aiResult = await this.geminiService.mapBatch(rows);
            return reconcileBatch(rows, aiResult);
        }
        catch (error) {
            if (error instanceof app_error_1.AppError && error.code === "GEMINI_NOT_CONFIGURED") {
                throw error;
            }
            return {
                records: [],
                skippedRecords: rows.map((row) => skippedFromRow(row, getBatchFailureReason(error))),
            };
        }
    }
}
exports.ImportService = ImportService;
