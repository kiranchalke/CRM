"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertCsvBuffer = assertCsvBuffer;
exports.parseCsvBuffer = parseCsvBuffer;
const stream_1 = require("stream");
const csv_parser_1 = __importDefault(require("csv-parser"));
const env_1 = require("../config/env");
const app_error_1 = require("../utils/app-error");
function normalizeCell(value) {
    return String(value ?? "").trim();
}
function createHeaderNormalizer() {
    const seenHeaders = new Map();
    return (header, index) => {
        const baseHeader = normalizeCell(header) || `column_${index + 1}`;
        const seenCount = seenHeaders.get(baseHeader) ?? 0;
        seenHeaders.set(baseHeader, seenCount + 1);
        return seenCount === 0 ? baseHeader : `${baseHeader}_${seenCount + 1}`;
    };
}
function normalizeRow(row) {
    const normalized = {};
    for (const [key, value] of Object.entries(row)) {
        normalized[normalizeCell(key)] = normalizeCell(value);
    }
    return normalized;
}
function isEmptyRow(row) {
    return Object.values(row).every((value) => !value.trim());
}
function assertCsvBuffer(buffer) {
    if (!buffer.length) {
        throw new app_error_1.AppError(400, "CSV file is empty", "EMPTY_CSV");
    }
}
async function parseCsvBuffer(buffer) {
    assertCsvBuffer(buffer);
    return new Promise((resolve, reject) => {
        const rows = [];
        let hasHeaders = false;
        let settled = false;
        const fail = (error) => {
            if (settled)
                return;
            settled = true;
            reject(error);
        };
        const normalizeHeader = createHeaderNormalizer();
        const parser = (0, csv_parser_1.default)({
            mapHeaders: ({ header, index }) => normalizeHeader(header, index),
            mapValues: ({ value }) => normalizeCell(value),
            strict: false,
        });
        parser.on("headers", (headers) => {
            hasHeaders = headers.length > 0;
        });
        parser.on("data", (row) => {
            if (settled)
                return;
            const normalized = normalizeRow(row);
            if (isEmptyRow(normalized))
                return;
            if (rows.length >= env_1.env.MAX_CSV_ROWS) {
                fail(new app_error_1.AppError(413, `CSV has more than ${env_1.env.MAX_CSV_ROWS} rows. Split the file and try again.`, "CSV_TOO_LARGE"));
                return;
            }
            rows.push({
                rowIndex: rows.length + 2,
                data: normalized,
            });
        });
        parser.on("error", (error) => {
            fail(new app_error_1.AppError(400, "CSV is malformed or could not be parsed", "MALFORMED_CSV", error));
        });
        parser.on("end", () => {
            if (settled)
                return;
            settled = true;
            if (!hasHeaders) {
                reject(new app_error_1.AppError(400, "CSV headers are missing", "MISSING_CSV_HEADERS"));
                return;
            }
            if (!rows.length) {
                reject(new app_error_1.AppError(400, "CSV does not contain any data rows", "EMPTY_CSV"));
                return;
            }
            resolve(rows);
        });
        stream_1.Readable.from([buffer]).pipe(parser);
    });
}
