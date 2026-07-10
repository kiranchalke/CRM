/**
 * Shared lead validation helpers.
 * Extracted so they can be imported by both the UI component and unit tests.
 */

export function isEmailValid(email: string): boolean {
  return !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isPhoneValid(phone: string): boolean {
  return !phone || /^\d{7,12}$/.test(phone.trim());
}

export type LeadValidationInput = {
  name: string;
  email: string;
  mobile_without_country_code: string;
};

/**
 * Returns an array of human-readable issue strings.
 * Empty array means the lead is valid.
 */
export function validateLeadFields(lead: LeadValidationInput): string[] {
  const issues: string[] = [];
  if (!lead.name.trim()) issues.push("Missing lead name");
  if (!isEmailValid(lead.email)) issues.push("Invalid email");
  if (!isPhoneValid(lead.mobile_without_country_code)) issues.push("Invalid phone number");
  return issues;
}
