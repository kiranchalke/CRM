/**
 * Unit tests for frontend/lib/lead-validation.ts
 */

import { describe, it, expect } from "vitest";
import { isEmailValid, isPhoneValid, validateLeadFields } from "../lead-validation";

// ── isEmailValid ──────────────────────────────────────────────────────────────

describe("isEmailValid", () => {
  it("accepts a standard email", () => {
    expect(isEmailValid("user@example.com")).toBe(true);
  });

  it("accepts email with subdomain", () => {
    expect(isEmailValid("user@mail.example.co.in")).toBe(true);
  });

  it("accepts empty string (optional field)", () => {
    expect(isEmailValid("")).toBe(true);
  });

  it("trims whitespace before validating", () => {
    expect(isEmailValid("  user@example.com  ")).toBe(true);
  });

  it("rejects email with no @", () => {
    expect(isEmailValid("notanemail")).toBe(false);
  });

  it("rejects email with no domain", () => {
    expect(isEmailValid("user@")).toBe(false);
  });

  it("rejects email with spaces inside", () => {
    expect(isEmailValid("user @example.com")).toBe(false);
  });

  it("rejects email with double @", () => {
    expect(isEmailValid("user@@example.com")).toBe(false);
  });
});

// ── isPhoneValid ──────────────────────────────────────────────────────────────

describe("isPhoneValid", () => {
  it("accepts a 10-digit phone number", () => {
    expect(isPhoneValid("9876543210")).toBe(true);
  });

  it("accepts 7-digit minimum", () => {
    expect(isPhoneValid("1234567")).toBe(true);
  });

  it("accepts 12-digit maximum", () => {
    expect(isPhoneValid("123456789012")).toBe(true);
  });

  it("accepts empty string (optional field)", () => {
    expect(isPhoneValid("")).toBe(true);
  });

  it("rejects phone with dashes", () => {
    expect(isPhoneValid("98765-43210")).toBe(false);
  });

  it("rejects phone with spaces", () => {
    expect(isPhoneValid("9876 543210")).toBe(false);
  });

  it("rejects phone with letters", () => {
    expect(isPhoneValid("98765abc10")).toBe(false);
  });

  it("rejects phone that is too short (under 7 digits)", () => {
    expect(isPhoneValid("12345")).toBe(false);
  });

  it("rejects phone that is too long (over 12 digits)", () => {
    expect(isPhoneValid("9999999999999")).toBe(false);
  });
});

// ── validateLeadFields ────────────────────────────────────────────────────────

describe("validateLeadFields", () => {
  const validLead = {
    name: "Aisha Sharma",
    email: "aisha@example.com",
    mobile_without_country_code: "9820011223",
  };

  it("returns empty array for a fully valid lead", () => {
    expect(validateLeadFields(validLead)).toHaveLength(0);
  });

  it("flags missing name", () => {
    const issues = validateLeadFields({ ...validLead, name: "" });
    expect(issues).toContain("Missing lead name");
  });

  it("flags name that is only whitespace", () => {
    const issues = validateLeadFields({ ...validLead, name: "   " });
    expect(issues).toContain("Missing lead name");
  });

  it("flags invalid email", () => {
    const issues = validateLeadFields({ ...validLead, email: "notanemail" });
    expect(issues).toContain("Invalid email");
  });

  it("allows empty email (optional)", () => {
    const issues = validateLeadFields({ ...validLead, email: "" });
    expect(issues).not.toContain("Invalid email");
  });

  it("flags invalid phone", () => {
    const issues = validateLeadFields({ ...validLead, mobile_without_country_code: "123-456" });
    expect(issues).toContain("Invalid phone number");
  });

  it("allows empty phone (optional)", () => {
    const issues = validateLeadFields({ ...validLead, mobile_without_country_code: "" });
    expect(issues).not.toContain("Invalid phone number");
  });

  it("reports multiple issues at once", () => {
    const issues = validateLeadFields({
      name: "",
      email: "bad-email",
      mobile_without_country_code: "abc",
    });
    expect(issues).toContain("Missing lead name");
    expect(issues).toContain("Invalid email");
    expect(issues).toContain("Invalid phone number");
    expect(issues).toHaveLength(3);
  });
});
