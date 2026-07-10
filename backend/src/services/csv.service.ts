import { Readable } from "stream";
import csvParser from "csv-parser";

import { env } from "../config/env";
import { AppError } from "../utils/app-error";

type RawCsvRecord = Record<string, string>;
type RawCsvRow = { rowIndex: number; data: RawCsvRecord };

function normalizeCell(value: unknown) {
  return String(value ?? "").trim();
}

function createHeaderNormalizer() {
  const seenHeaders = new Map<string, number>();

  return (header: unknown, index: number) => {
    const baseHeader = normalizeCell(header) || `column_${index + 1}`;
    const seenCount = seenHeaders.get(baseHeader) ?? 0;
    seenHeaders.set(baseHeader, seenCount + 1);

    return seenCount === 0 ? baseHeader : `${baseHeader}_${seenCount + 1}`;
  };
}

function normalizeRow(row: Record<string, unknown>) {
  const normalized: RawCsvRecord = {};

  for (const [key, value] of Object.entries(row)) {
    normalized[normalizeCell(key)] = normalizeCell(value);
  }

  return normalized;
}

function isEmptyRow(row: RawCsvRecord) {
  return Object.values(row).every((value) => !value.trim());
}

export function assertCsvBuffer(buffer: Buffer) {
  if (!buffer.length) {
    throw new AppError(400, "CSV file is empty", "EMPTY_CSV");
  }
}

export async function parseCsvBuffer(buffer: Buffer): Promise<RawCsvRow[]> {
  assertCsvBuffer(buffer);

  return new Promise((resolve, reject) => {
    const rows: RawCsvRow[] = [];
    let hasHeaders = false;
    let settled = false;

    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    const normalizeHeader = createHeaderNormalizer();
    const parser = csvParser({
      mapHeaders: ({ header, index }) => normalizeHeader(header, index),
      mapValues: ({ value }) => normalizeCell(value),
      strict: false,
    });

    parser.on("headers", (headers: string[]) => {
      hasHeaders = headers.length > 0;
    });

    parser.on("data", (row: Record<string, unknown>) => {
      if (settled) return;

      const normalized = normalizeRow(row);
      if (isEmptyRow(normalized)) return;

      if (rows.length >= env.MAX_CSV_ROWS) {
        fail(
          new AppError(
            413,
            `CSV has more than ${env.MAX_CSV_ROWS} rows. Split the file and try again.`,
            "CSV_TOO_LARGE"
          )
        );
        return;
      }

      rows.push({
        rowIndex: rows.length + 2,
        data: normalized,
      });
    });

    parser.on("error", (error) => {
      fail(new AppError(400, "CSV is malformed or could not be parsed", "MALFORMED_CSV", error));
    });

    parser.on("end", () => {
      if (settled) return;
      settled = true;

      if (!hasHeaders) {
        reject(new AppError(400, "CSV headers are missing", "MISSING_CSV_HEADERS"));
        return;
      }

      if (!rows.length) {
        reject(new AppError(400, "CSV does not contain any data rows", "EMPTY_CSV"));
        return;
      }

      resolve(rows);
    });

    Readable.from([buffer]).pipe(parser);
  });
}
