/**
 * Unit tests for ai-mapping.service.ts
 *
 * Tests the rule-based fallback mapper (fallbackMapHeaders) directly,
 * and aiMapHeaders in no-AI mode.
 */

import { describe, it, expect, vi } from "vitest";

// Mock env before importing the service so GEMINI_API_KEY is empty,
// which forces the rule-based path inside aiMapHeaders.
vi.mock("../config/env", () => ({
  env: {
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "gemini-1.5-flash",
    AI_MAX_RETRIES: 2,
    AI_TIMEOUT_MS: 60_000,
  },
}));

const { fallbackMapHeaders, aiMapHeaders } = await import("../services/ai-mapping.service");

// ── fallbackMapHeaders ────────────────────────────────────────────────────────

describe("fallbackMapHeaders", () => {
  it("maps exact canonical field names", () => {
    const result = fallbackMapHeaders(["name", "email", "company", "city", "state", "country"]);
    expect(result["name"]).toBe("name");
    expect(result["email"]).toBe("email");
    expect(result["company"]).toBe("company");
    expect(result["city"]).toBe("city");
    expect(result["state"]).toBe("state");
    expect(result["country"]).toBe("country");
  });

  it("is case-insensitive", () => {
    const result = fallbackMapHeaders(["Name", "Email", "Company"]);
    expect(result["Name"]).toBe("name");
    expect(result["Email"]).toBe("email");
    expect(result["Company"]).toBe("company");
  });

  it("maps phone/mobile aliases", () => {
    const result = fallbackMapHeaders(["Phone", "Mobile"]);
    expect(result["Phone"]).toBe("mobile_without_country_code");
    expect(result["Mobile"]).toBe("mobile_without_country_code");
  });

  it("maps 'Status' to crm_status", () => {
    const result = fallbackMapHeaders(["Status"]);
    expect(result["Status"]).toBe("crm_status");
  });

  it("maps 'Lead Owner' / 'Owner' to lead_owner", () => {
    // 'leadowner' matches /^leadowner$/ → lead_owner
    const result = fallbackMapHeaders(["LeadOwner", "Owner"]);
    expect(result["LeadOwner"]).toBe("lead_owner");
    expect(result["Owner"]).toBe("lead_owner");
  });

  it("maps 'Source' to data_source", () => {
    const result = fallbackMapHeaders(["Source"]);
    expect(result["Source"]).toBe("data_source");
  });

  it("maps 'Notes' / 'Comments' to crm_note", () => {
    const result = fallbackMapHeaders(["Notes", "Comments"]);
    expect(result["Notes"]).toBe("crm_note");
    expect(result["Comments"]).toBe("crm_note");
  });

  it("marks unrecognised columns as unmapped", () => {
    const result = fallbackMapHeaders(["Foobar", "ZZZRandom", "XYZ123"]);
    expect(result["Foobar"]).toBe("unmapped");
    expect(result["ZZZRandom"]).toBe("unmapped");
    expect(result["XYZ123"]).toBe("unmapped");
  });

  it("returns an entry for every header", () => {
    const headers = ["Name", "Email", "RandomX", "AnotherRandom", "City"];
    const result = fallbackMapHeaders(headers);
    for (const h of headers) {
      expect(result).toHaveProperty(h);
    }
    expect(Object.keys(result)).toHaveLength(headers.length);
  });

  it("handles an empty headers array", () => {
    const result = fallbackMapHeaders([]);
    expect(Object.keys(result)).toHaveLength(0);
  });

  it("resolves conflicts — a higher-priority header evicts a lower-priority one", () => {
    // 'name' matches /^name$/ at priority 10
    // 'firstname' matches /^firstname$/ at priority 8
    // Both want the "name" CRM field; the priority-10 winner should hold it
    const result = fallbackMapHeaders(["firstname", "name"]);
    expect(result["name"]).toBe("name");
    expect(result["firstname"]).toBe("unmapped");
  });

  it("maps 'Description' and 'Details' to description", () => {
    const result = fallbackMapHeaders(["Description", "Details"]);
    expect(result["Description"]).toBe("description");
    expect(result["Details"]).toBe("description");
  });

  it("maps 'created_at', 'Date', 'CreatedAt' to created_at", () => {
    const result = fallbackMapHeaders(["Date", "CreatedAt"]);
    expect(result["Date"]).toBe("created_at");
    expect(result["CreatedAt"]).toBe("created_at");
  });

  it("maps 'Province' to state", () => {
    const result = fallbackMapHeaders(["Province"]);
    expect(result["Province"]).toBe("state");
  });
});

// ── aiMapHeaders (no-AI path) ─────────────────────────────────────────────────

describe("aiMapHeaders — rule-based fallback (no API key)", () => {
  it("returns usedAi: false when GEMINI_API_KEY is empty", async () => {
    const { usedAi } = await aiMapHeaders(["name", "email"], {});
    expect(usedAi).toBe(false);
  });

  it("still maps headers correctly via fallback", async () => {
    const { mapping } = await aiMapHeaders(["name", "email", "Phone", "Status"], {});
    expect(mapping["name"]).toBe("name");
    expect(mapping["email"]).toBe("email");
    expect(mapping["Phone"]).toBe("mobile_without_country_code");
    expect(mapping["Status"]).toBe("crm_status");
  });

  it("returns a mapping entry for every header passed", async () => {
    const headers = ["Name", "Email", "Junk1", "Junk2"];
    const { mapping } = await aiMapHeaders(headers, {});
    for (const h of headers) {
      expect(mapping).toHaveProperty(h);
    }
  });
});
