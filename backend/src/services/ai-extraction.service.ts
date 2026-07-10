/**
 * AI batch extraction service.
 *
 * Takes raw CSV rows + a field mapping and uses Gemini to intelligently
 * extract and normalise each record into GrowEasy CRM format.
 * Processes rows in concurrent batches to stay within token limits.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../config/env";
import type { CrmFieldKey } from "./ai-mapping.service";
import { chunkArray, runWithConcurrency } from "../utils/batch";

// ── Types ─────────────────────────────────────────────────────────────────────

export type RawRow = Record<string, string>;

export type GrowEasyRecord = {
  name: string;
  email: string;
  country_code: string;
  mobile_without_country_code: string;
  company: string;
  city: string;
  state: string;
  country: string;
  lead_owner: string;
  crm_status: string;
  crm_note: string;
  data_source: string;
  possession_time: string;
  description: string;
  created_at: string;
};

export type ExtractionResult = {
  imported: GrowEasyRecord[];
  skipped: Array<{ rowIndex: number; reason: string; raw: RawRow }>;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

// Compute today's date once per process — not per record
const TODAY = new Date().toISOString().slice(0, 10);

function emptyRecord(): GrowEasyRecord {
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
    created_at: TODAY,
  };
}

function normaliseStatus(raw: string): string {
  switch (raw.trim().toLowerCase()) {
    case "open":        return "New";
    case "new":         return "New";
    case "contacted":   return "Contacted";
    case "qualified":   return "Qualified";
    case "negotiation":
    case "negotiating": return "Negotiation";
    case "won":         return "Won";
    case "lost":        return "Lost";
    default:            return "New";
  }
}

// ── Rule-based extraction (no AI) ─────────────────────────────────────────────

export function extractByMapping(
  rows: RawRow[],
  mapping: Record<string, CrmFieldKey | "unmapped">
): ExtractionResult {
  const imported: GrowEasyRecord[] = [];
  const skipped: ExtractionResult["skipped"] = [];

  // Pre-build the active mapping entries once
  const activePairs = Object.entries(mapping).filter(([, f]) => f !== "unmapped");

  rows.forEach((row, idx) => {
    const rec = emptyRecord();
    const nameParts: string[] = [];

    // Build normalized key map for resilient lookups
    const normKeyMap: Record<string, string> = {};
    for (const k of Object.keys(row)) {
      normKeyMap[k.trim().toLowerCase()] = k;
    }

    for (const [col, field] of activePairs) {
      let val = row[col];
      if (val === undefined) {
        const actualKey = normKeyMap[col.trim().toLowerCase()];
        if (actualKey) val = row[actualKey];
      }
      const v = String(val ?? "").trim();
      if (!v) continue;

      if (field === "name") {
        nameParts.push(v);
      } else if (field === "crm_status") {
        rec.crm_status = normaliseStatus(v);
      } else {
        (rec as Record<string, string>)[field] = v;
      }
    }

    if (nameParts.length) rec.name = nameParts.join(" ").trim();

    if (!rec.name) {
      skipped.push({ rowIndex: idx + 2, reason: "Missing lead name", raw: row });
    } else {
      imported.push(rec);
    }
  });

  return { imported, skipped };
}

// ── AI batch extraction ───────────────────────────────────────────────────────

/**
 * Build the static part of the prompt once — reused across all batches.
 * Keeping it short reduces tokens → faster responses.
 */
function buildStaticPromptHeader(
  mapping: Record<string, CrmFieldKey | "unmapped">
): string {
  const mappedFields = Object.entries(mapping)
    .filter(([, f]) => f !== "unmapped")
    .map(([col, field]) => `"${col}"→${field}`)
    .join(",");

  return `Extract CRM leads. Mapping: ${mappedFields}
Rules: name=full name (concat first+last if split); email=valid or ""; mobile_without_country_code=digits only; country_code=dial code default "+91"; crm_status=New|Contacted|Qualified|Negotiation|Won|Lost (Open→New); created_at=YYYY-MM-DD default "${TODAY}"; other fields=as-is.
Return JSON only: {"imported":[{...}],"skipped":[{"rowIndex":N,"reason":"..."}]}
rowIndex is 1-based within this batch. Omit rows with no name from imported, add to skipped.
Rows:`;
}

function parseExtractionResponse(
  text: string,
  batchRows: RawRow[],
  batchOffset: number
): { imported: GrowEasyRecord[]; skipped: ExtractionResult["skipped"] } {
  const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return { imported: [], skipped: [] };

  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      imported?: unknown[];
      skipped?: Array<{ rowIndex?: number; reason?: string }>;
    };

    const imported: GrowEasyRecord[] = (parsed.imported ?? []).map((r) => {
      const base = emptyRecord();
      if (typeof r === "object" && r !== null) {
        const rec = r as Record<string, unknown>;
        for (const key of Object.keys(base) as (keyof GrowEasyRecord)[]) {
          if (typeof rec[key] === "string") {
            (base as Record<string, string>)[key] = rec[key] as string;
          }
        }
        if (typeof rec.crm_status === "string") {
          base.crm_status = normaliseStatus(rec.crm_status);
        }
      }
      return base;
    });

    const skipped: ExtractionResult["skipped"] = (parsed.skipped ?? []).map((s) => ({
      rowIndex: batchOffset + (s.rowIndex ?? 1),
      reason: s.reason ?? "Unknown reason",
      raw: batchRows[(s.rowIndex ?? 1) - 1] ?? {},
    }));

    return { imported, skipped };
  } catch {
    return { imported: [], skipped: [] };
  }
}

/**
 * Extract CRM records from raw CSV rows using Gemini AI in batches.
 * Falls back to rule-based extraction if AI is unavailable.
 */
export async function aiExtractRecords(
  rows: RawRow[],
  mapping: Record<string, CrmFieldKey | "unmapped">
): Promise<ExtractionResult & { usedAi: boolean }> {
  return aiExtractRecordsWithProgress(rows, mapping);
}

/**
 * Extract CRM records with optional progress callback.
 * Callback receives (completedBatches, totalBatches, importedSoFar).
 *
 * Batches run concurrently (up to AI_BATCH_CONCURRENCY in parallel)
 * to maximise throughput against the Gemini API.
 */
export async function aiExtractRecordsWithProgress(
  rows: RawRow[],
  mapping: Record<string, CrmFieldKey | "unmapped">,
  onProgress?: (batch: number, totalBatches: number, importedSoFar: number) => void
): Promise<ExtractionResult & { usedAi: boolean }> {
  if (!env.GEMINI_API_KEY) {
    return { ...extractByMapping(rows, mapping), usedAi: false };
  }

  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  // Use a single shared model instance — no re-init per batch
  const model = genAI.getGenerativeModel({ model: env.GEMINI_MODEL });

  const batchSize = env.AI_BATCH_SIZE;
  const batches = chunkArray(rows, batchSize);
  const totalBatches = batches.length;

  // Build the static prompt header once — reused by every batch worker
  const staticHeader = buildStaticPromptHeader(mapping);

  // Shared mutable counters (safe: JS is single-threaded)
  let completedBatches = 0;
  let totalImportedSoFar = 0;

  type BatchResult = { imported: GrowEasyRecord[]; skipped: ExtractionResult["skipped"] };

  const batchResults = await runWithConcurrency<RawRow[], BatchResult>(
    batches,
    env.AI_BATCH_CONCURRENCY,
    async (batch, batchIdx) => {
      const rowOffset = batchIdx * batchSize;
      // Only the rows payload changes per batch — static header is pre-built
      const prompt = `${staticHeader}\n${JSON.stringify(batch)}`;

      let result: BatchResult = { imported: [], skipped: [] };

      for (let attempt = 0; attempt <= env.AI_MAX_RETRIES; attempt++) {
        try {
          const aiResult = await model.generateContent(prompt);
          const text = aiResult.response.text();
          result = parseExtractionResponse(text, batch, rowOffset + 2);
          break;
        } catch {
          if (attempt < env.AI_MAX_RETRIES) {
            // Short exponential back-off: 200ms, 400ms
            await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
          } else {
            // All retries exhausted — fall back to rule-based for this batch
            const fallback = extractByMapping(batch, mapping);
            result = {
              imported: fallback.imported,
              skipped: fallback.skipped.map((s) => ({ ...s, rowIndex: s.rowIndex + rowOffset })),
            };
          }
        }
      }

      completedBatches += 1;
      totalImportedSoFar += result.imported.length;
      onProgress?.(completedBatches, totalBatches, totalImportedSoFar);

      return result;
    }
  );

  // Merge results preserving original row order
  const allImported: GrowEasyRecord[] = [];
  const allSkipped: ExtractionResult["skipped"] = [];
  for (const { imported, skipped } of batchResults) {
    allImported.push(...imported);
    allSkipped.push(...skipped);
  }

  return { imported: allImported, skipped: allSkipped, usedAi: true };
}
