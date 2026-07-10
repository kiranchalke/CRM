/**
 * Unit tests for ai-extraction.service.ts
 *
 * Tests the rule-based extraction path (no AI key required) and all
 * normalisation helpers.
 */

import { describe, it, expect } from "vitest";
import {
  extractByMapping,
  type RawRow,
} from "../services/ai-extraction.service";

// ── extractByMapping ──────────────────────────────────────────────────────────

describe("extractByMapping", () => {
  const mapping = {
    "First Name": "name",
    "Email Address": "email",
    "Phone": "mobile_without_country_code",
    "Company": "company",
    "City": "city",
    "Status": "crm_status",
  } as const;

  it("maps a clean row to a GrowEasy record", () => {
    const rows: RawRow[] = [
      {
        "First Name": "Aisha Sharma",
        "Email Address": "aisha@example.com",
        "Phone": "9820011223",
        "Company": "Acme Ltd",
        "City": "Mumbai",
        "Status": "Qualified",
      },
    ];

    const { imported, skipped } = extractByMapping(rows, mapping);

    expect(imported).toHaveLength(1);
    expect(skipped).toHaveLength(0);

    const record = imported[0];
    expect(record.name).toBe("Aisha Sharma");
    expect(record.email).toBe("aisha@example.com");
    expect(record.mobile_without_country_code).toBe("9820011223");
    expect(record.company).toBe("Acme Ltd");
    expect(record.city).toBe("Mumbai");
    expect(record.crm_status).toBe("Qualified");
  });

  it("skips rows with no name", () => {
    const rows: RawRow[] = [
      {
        "First Name": "",
        "Email Address": "noname@example.com",
        "Phone": "1234567890",
        "Company": "",
        "City": "",
        "Status": "New",
      },
    ];

    const { imported, skipped } = extractByMapping(rows, mapping);

    expect(imported).toHaveLength(0);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].reason).toMatch(/name/i);
    expect(skipped[0].rowIndex).toBe(2);
  });

  it("normalises 'Open' status to 'New'", () => {
    const rows: RawRow[] = [
      {
        "First Name": "Rohan Mehta",
        "Email Address": "rohan@example.com",
        "Phone": "9876543210",
        "Company": "",
        "City": "",
        "Status": "Open",
      },
    ];

    const { imported } = extractByMapping(rows, mapping);
    expect(imported[0].crm_status).toBe("New");
  });

  it("normalises lowercase status values", () => {
    const statuses: Array<[string, string]> = [
      ["new",         "New"],
      ["contacted",   "Contacted"],
      ["qualified",   "Qualified"],
      ["negotiation", "Negotiation"],
      ["negotiating", "Negotiation"],
      ["won",         "Won"],
      ["lost",        "Lost"],
    ];

    for (const [input, expected] of statuses) {
      const rows: RawRow[] = [
        { "First Name": "Test Lead", "Email Address": "", "Phone": "", "Company": "", "City": "", "Status": input },
      ];
      const { imported } = extractByMapping(rows, mapping);
      expect(imported[0].crm_status, `Status "${input}" should normalise to "${expected}"`).toBe(expected);
    }
  });

  it("defaults unknown status to 'New'", () => {
    const rows: RawRow[] = [
      { "First Name": "Test", "Email Address": "", "Phone": "", "Company": "", "City": "", "Status": "garbage_value" },
    ];
    const { imported } = extractByMapping(rows, mapping);
    expect(imported[0].crm_status).toBe("New");
  });

  it("handles multiple rows — mix of valid and skipped", () => {
    const rows: RawRow[] = [
      { "First Name": "Alice", "Email Address": "alice@test.com", "Phone": "", "Company": "", "City": "", "Status": "New" },
      { "First Name": "",      "Email Address": "nobody@test.com", "Phone": "", "Company": "", "City": "", "Status": "New" },
      { "First Name": "Bob",   "Email Address": "bob@test.com",   "Phone": "", "Company": "", "City": "", "Status": "Won" },
    ];

    const { imported, skipped } = extractByMapping(rows, mapping);
    expect(imported).toHaveLength(2);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].rowIndex).toBe(3); // row 2 (0-indexed) → rowIndex = 2+2 = 3? offset 2 = header row, so row 2 in CSV = rowIndex 3
  });

  it("uses default values for missing fields", () => {
    const rows: RawRow[] = [
      { "First Name": "Minimal Lead", "Email Address": "", "Phone": "", "Company": "", "City": "", "Status": "" },
    ];
    const { imported } = extractByMapping(rows, mapping);
    const rec = imported[0];
    expect(rec.country_code).toBe("+91");
    expect(rec.country).toBe("India");
    expect(rec.crm_status).toBe("New");
  });

  it("handles unmapped columns gracefully", () => {
    const partialMapping = { "Name": "name" } as const;
    const rows: RawRow[] = [
      { "Name": "Test User", "UnmappedCol": "some data" },
    ];
    const { imported, skipped } = extractByMapping(rows, partialMapping);
    expect(imported).toHaveLength(1);
    expect(skipped).toHaveLength(0);
  });

  it("handles empty rows array", () => {
    const { imported, skipped } = extractByMapping([], mapping);
    expect(imported).toHaveLength(0);
    expect(skipped).toHaveLength(0);
  });

  it("trims whitespace from values", () => {
    const rows: RawRow[] = [
      { "First Name": "  Spaced Name  ", "Email Address": "  email@test.com  ", "Phone": " 9999999999 ", "Company": "", "City": "", "Status": "" },
    ];
    const { imported } = extractByMapping(rows, mapping);
    expect(imported[0].name).toBe("Spaced Name");
    expect(imported[0].email).toBe("email@test.com");
    expect(imported[0].mobile_without_country_code).toBe("9999999999");
  });
});
