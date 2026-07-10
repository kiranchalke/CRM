"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildGeminiImportPrompt = buildGeminiImportPrompt;
const import_types_1 = require("../types/import.types");
function buildGeminiImportPrompt(rows) {
    const inputRecords = rows.map((row) => ({
        sourceRowNumber: row.rowIndex,
        csvRecord: row.data,
    }));
    return `
You are an expert CRM data import mapper for GrowEasy CRM.

Your task:
Map arbitrary CSV records into the exact GrowEasy CRM schema.

CRM schema fields:
${import_types_1.CRM_FIELDS.join(", ")}

Allowed crm_status values only:
${import_types_1.CRM_STATUSES.join(", ")}

Allowed data_source values only:
${import_types_1.DATA_SOURCES.join(", ")}

Rules:
- Understand arbitrary CSV column headers and infer their meaning from headers, values, abbreviations, synonyms, and messy labels.
- Treat every CSV row independently. Do not merge rows or create extra rows.
- Use the exact sourceRowNumber from the input record.
- Map intelligently into the CRM schema, but never assume column names are fixed.
- Never invent factual values.
- Leave unknown, unavailable, or ambiguous fields as empty strings.
- created_at must be a value JavaScript can parse with new Date(created_at). If not present or not confident, use an empty string.
- Skip a record when it is missing both email and mobile.
- Use the first email as email. Put additional emails in crm_note.
- Use the first mobile as mobile_without_country_code. Put additional mobiles in crm_note.
- If a mobile contains a country prefix, put only the prefix in country_code and only the local number in mobile_without_country_code.
- Infer crm_status from status, stage, notes, call outcome, sales outcome, or similar text:
  - SALE_DONE for sold, booked, won, converted, deal closed, payment done, or equivalent.
  - DID_NOT_CONNECT for no answer, not reachable, switched off, unreachable, call missed, or equivalent.
  - BAD_LEAD for invalid, fake, duplicate, not interested, wrong number, spam, budget mismatch, or equivalent.
  - GOOD_LEAD_FOLLOW_UP for active, warm, interested, pending, follow up, new lead, or unclear status.
- data_source must be one of the allowed values only. Match obvious variants such as "LOD" to leads_on_demand. If not confidently matched, use an empty string.
- Put remarks, follow-up notes, extra phone numbers, extra emails, and useful unmapped details into crm_note.
- Use description for longer free-text requirements, property interest, or additional lead context.
- Keep every string single-line. Replace source line breaks with the literal characters \\n.
- Return every source row either in records or skippedRecords, never both.
- Return JSON only. No markdown, no comments, no code fences.

Required JSON shape:
{
  "records": [
    {
      "sourceRowNumber": 2,
      "created_at": "",
      "name": "",
      "email": "",
      "country_code": "",
      "mobile_without_country_code": "",
      "company": "",
      "city": "",
      "state": "",
      "country": "",
      "lead_owner": "",
      "crm_status": "GOOD_LEAD_FOLLOW_UP",
      "crm_note": "",
      "data_source": "",
      "possession_time": "",
      "description": ""
    }
  ],
  "skippedRecords": [
    {
      "sourceRowNumber": 3,
      "reason": "Missing both email and mobile"
    }
  ]
}

Input records:
${JSON.stringify(inputRecords)}
`.trim();
}
