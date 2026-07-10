import type { Request, Response } from "express";
import { aiMapHeaders } from "../../services/ai-mapping.service";
import type { CrmFieldKey } from "../../services/ai-mapping.service";
import { aiExtractRecords, aiExtractRecordsWithProgress } from "../../services/ai-extraction.service";
import type { GrowEasyRecord } from "../../services/ai-extraction.service";
import { asyncHandler } from "../../utils/async-handler";

// ── In-memory lead store (until Prisma is wired up) ───────────────────────────
type StoredLead = GrowEasyRecord & { id: string };
const leadStore = new Map<string, StoredLead>();
let idCounter = 200;
function nextId() {
  return `LD-${++idCounter}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/leads
// ─────────────────────────────────────────────────────────────────────────────
export const listLeads = asyncHandler(async (_req: Request, res: Response) => {
  const leads = Array.from(leadStore.values());
  res.json({ leads, total: leads.length });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/leads/ai-map
// Body: { headers: string[], samples?: Record<string, string> }
// Returns: { mapping, usedAi }
// ─────────────────────────────────────────────────────────────────────────────
export const aiMapLeadFields = asyncHandler(
  async (req: Request, res: Response) => {
    const { headers, samples = {} } = req.body as {
      headers: string[];
      samples?: Record<string, string>;
    };

    if (!Array.isArray(headers) || headers.length === 0) {
      res.status(400).json({ error: "headers must be a non-empty array" });
      return;
    }

    const { mapping, usedAi } = await aiMapHeaders(headers, samples);
    res.json({ mapping, usedAi });
  }
);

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
export const importLeads = asyncHandler(
  async (req: Request, res: Response) => {
    const { rows, mapping } = req.body as {
      rows: Record<string, string>[];
      mapping: Record<string, CrmFieldKey | "unmapped">;
    };

    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: "rows must be a non-empty array" });
      return;
    }
    if (!mapping || typeof mapping !== "object") {
      res.status(400).json({ error: "mapping is required" });
      return;
    }

    // AI batch extraction
    const { imported, skipped, usedAi } = await aiExtractRecords(rows, mapping);

    // Persist imported records
    const saved: StoredLead[] = imported.map((rec) => {
      const id = nextId();
      const lead: StoredLead = { ...rec, id };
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
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/leads/import-stream
//
// Server-Sent Events endpoint that streams batch progress during AI extraction.
// Each event is a JSON line:
//   { type: "progress", batch: number, totalBatches: number, imported: number }
//   { type: "done", imported: number, skipped: number, usedAi: boolean, leads: StoredLead[], skippedRecords: ... }
//   { type: "error", message: string }
// ─────────────────────────────────────────────────────────────────────────────
export const importLeadsStream = asyncHandler(
  async (req: Request, res: Response) => {
    const { rows, mapping } = req.body as {
      rows: Record<string, string>[];
      mapping: Record<string, CrmFieldKey | "unmapped">;
    };

    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: "rows must be a non-empty array" });
      return;
    }
    if (!mapping || typeof mapping !== "object") {
      res.status(400).json({ error: "mapping is required" });
      return;
    }

    // SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const send = (data: object) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const { imported, skipped, usedAi } = await aiExtractRecordsWithProgress(
        rows,
        mapping,
        (batch, totalBatches, importedSoFar) => {
          send({ type: "progress", batch, totalBatches, imported: importedSoFar });
        }
      );

      const saved: StoredLead[] = imported.map((rec) => {
        const id = nextId();
        const lead: StoredLead = { ...rec, id };
        leadStore.set(id, lead);
        return lead;
      });

      send({
        type: "done",
        imported: saved.length,
        skipped: skipped.length,
        usedAi,
        leads: saved,
        skippedRecords: skipped,
      });
    } catch (err) {
      send({ type: "error", message: err instanceof Error ? err.message : "Import failed" });
    } finally {
      res.end();
    }
  }
);
