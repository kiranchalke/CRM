/**
 * Unit tests for frontend/lib/csv.ts
 *
 * Covers parseCsvPreview, leadsToCsv, and parseLeadCsv.
 */

import { describe, it, expect } from "vitest";
import { parseCsvPreview, leadsToCsv, parseLeadCsv, type CsvLeadRecord } from "../csv";

// ── parseCsvPreview ───────────────────────────────────────────────────────────

describe("parseCsvPreview", () => {
  it("parses a simple CSV", () => {
    const csv = "Name,Email\nAlice,alice@test.com\nBob,bob@test.com";
    const { headers, rows } = parseCsvPreview(csv);
    expect(headers).toEqual(["Name", "Email"]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ Name: "Alice", Email: "alice@test.com" });
    expect(rows[1]).toEqual({ Name: "Bob", Email: "bob@test.com" });
  });

  it("handles quoted values containing commas", () => {
    const csv = `Name,Address\n"Smith, John","123 Main St, Suite 4"`;
    const { headers, rows } = parseCsvPreview(csv);
    expect(headers).toEqual(["Name", "Address"]);
    expect(rows[0]["Name"]).toBe("Smith, John");
    expect(rows[0]["Address"]).toBe("123 Main St, Suite 4");
  });

  it("handles escaped double-quotes inside quoted fields", () => {
    const csv = `Name,Bio\n"Alice ""The Great""",Developer`;
    const { rows } = parseCsvPreview(csv);
    expect(rows[0]["Name"]).toBe('Alice "The Great"');
  });

  it("returns empty result for empty input", () => {
    const { headers, rows } = parseCsvPreview("");
    expect(headers).toHaveLength(0);
    expect(rows).toHaveLength(0);
  });

  it("handles Windows-style \\r\\n line endings", () => {
    const csv = "Name,Email\r\nAlice,a@test.com\r\nBob,b@test.com";
    const { rows } = parseCsvPreview(csv);
    expect(rows).toHaveLength(2);
  });

  it("skips blank lines", () => {
    const csv = "Name,Email\n\nAlice,a@test.com\n\n";
    const { rows } = parseCsvPreview(csv);
    expect(rows).toHaveLength(1);
  });
});

// ── leadsToCsv ────────────────────────────────────────────────────────────────

describe("leadsToCsv", () => {
  const sampleLead: CsvLeadRecord = {
    firstName: "Alice",
    lastName: "Smith",
    companyName: "Acme Corp",
    email: "alice@acme.com",
    phone: "9876543210",
    source: "Website",
    industry: "Tech",
    status: "New",
    leadScore: 85,
  };

  it("produces a CSV string with a header row", () => {
    const csv = leadsToCsv([sampleLead]);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("firstName");
    expect(lines[0]).toContain("email");
    expect(lines[0]).toContain("leadScore");
  });

  it("serialises lead data correctly", () => {
    const csv = leadsToCsv([sampleLead]);
    expect(csv).toContain("Alice");
    expect(csv).toContain("alice@acme.com");
    expect(csv).toContain("85");
  });

  it("escapes values that contain commas", () => {
    const lead: CsvLeadRecord = { ...sampleLead, companyName: "Smith, Jones & Co" };
    const csv = leadsToCsv([lead]);
    expect(csv).toContain('"Smith, Jones & Co"');
  });

  it("returns only the header row for an empty array", () => {
    const csv = leadsToCsv([]);
    const lines = csv.split("\n").filter(Boolean);
    expect(lines).toHaveLength(1);
  });
});

// ── parseLeadCsv ──────────────────────────────────────────────────────────────

describe("parseLeadCsv", () => {
  const HEADER =
    "firstName,lastName,companyName,email,phone,source,industry,status,leadScore";

  it("parses a valid CSV", () => {
    const csv = `${HEADER}\nAlice,Smith,Acme,alice@acme.com,9999999999,Website,Tech,New,90`;
    const { leads, errors } = parseLeadCsv(csv);
    expect(errors).toHaveLength(0);
    expect(leads).toHaveLength(1);
    expect(leads[0].firstName).toBe("Alice");
    expect(leads[0].leadScore).toBe(90);
  });

  it("returns an error for missing required columns", () => {
    const csv = "name,email\nAlice,alice@test.com";
    const { leads, errors } = parseLeadCsv(csv);
    expect(leads).toHaveLength(0);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toMatch(/missing required columns/i);
  });

  it("skips rows missing firstName or lastName and records errors", () => {
    const csv = `${HEADER}\n,Smith,Acme,x@x.com,111,Web,Tech,New,10\nAlice,,Acme,y@y.com,222,Web,Tech,New,20`;
    const { leads, errors } = parseLeadCsv(csv);
    expect(leads).toHaveLength(0);
    expect(errors).toHaveLength(2);
  });

  it("defaults leadScore to 0 for non-numeric values", () => {
    const csv = `${HEADER}\nAlice,Smith,Acme,a@a.com,111,Web,Tech,New,notanumber`;
    const { leads } = parseLeadCsv(csv);
    expect(leads[0].leadScore).toBe(0);
  });

  it("returns empty leads for an empty CSV", () => {
    const { leads, errors } = parseLeadCsv("");
    expect(leads).toHaveLength(0);
    expect(errors[0]).toMatch(/empty/i);
  });

  it("handles multiple valid rows", () => {
    const csv = [
      HEADER,
      "Alice,Smith,A,a@a.com,1,Web,Tech,New,10",
      "Bob,Jones,B,b@b.com,2,Web,Tech,New,20",
      "Carol,White,C,c@c.com,3,Web,Tech,New,30",
    ].join("\n");
    const { leads, errors } = parseLeadCsv(csv);
    expect(errors).toHaveLength(0);
    expect(leads).toHaveLength(3);
  });
});
