"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiBatchResponseSchema = exports.aiSkippedRecordSchema = exports.aiImportedRecordSchema = exports.dataSourceSchema = exports.crmStatusSchema = void 0;
const zod_1 = require("zod");
const import_types_1 = require("../types/import.types");
exports.crmStatusSchema = zod_1.z.enum(import_types_1.CRM_STATUSES);
exports.dataSourceSchema = zod_1.z.union([zod_1.z.enum(import_types_1.DATA_SOURCES), zod_1.z.literal("")]);
const textField = zod_1.z.preprocess((value) => (value === null || value === undefined ? "" : String(value)), zod_1.z.string());
exports.aiImportedRecordSchema = zod_1.z
    .object({
    sourceRowNumber: zod_1.z.coerce.number().int().positive(),
    created_at: textField.default(""),
    name: textField.default(""),
    email: textField.default(""),
    country_code: textField.default(""),
    mobile_without_country_code: textField.default(""),
    company: textField.default(""),
    city: textField.default(""),
    state: textField.default(""),
    country: textField.default(""),
    lead_owner: textField.default(""),
    crm_status: exports.crmStatusSchema.catch("GOOD_LEAD_FOLLOW_UP"),
    crm_note: textField.default(""),
    data_source: exports.dataSourceSchema.catch(""),
    possession_time: textField.default(""),
    description: textField.default(""),
})
    .strip();
exports.aiSkippedRecordSchema = zod_1.z
    .object({
    sourceRowNumber: zod_1.z.coerce.number().int().positive(),
    reason: textField.default("Skipped by AI mapping"),
})
    .strip();
exports.aiBatchResponseSchema = zod_1.z
    .object({
    records: zod_1.z.array(exports.aiImportedRecordSchema).default([]),
    skippedRecords: zod_1.z.array(exports.aiSkippedRecordSchema).default([]),
})
    .strip();
