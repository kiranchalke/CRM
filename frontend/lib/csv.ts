export type CsvLeadRecord = {
  firstName: string;
  lastName: string;
  companyName: string;
  email: string;
  phone: string;
  source: string;
  industry: string;
  status: string;
  leadScore: number;
};

const LEAD_HEADERS = [
  "firstName",
  "lastName",
  "companyName",
  "email",
  "phone",
  "source",
  "industry",
  "status",
  "leadScore",
] as const;

function escapeCsvValue(value: string | number) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes("\"") || str.includes("\n")) {
    return `"${str.replaceAll("\"", "\"\"")}"`;
  }
  return str;
}

function splitCsvLine(line: string) {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];

    if (ch === "\"" && inQuotes && next === "\"") {
      current += "\"";
      i += 1;
      continue;
    }

    if (ch === "\"") {
      inQuotes = !inQuotes;
      continue;
    }

    if (ch === "," && !inQuotes) {
      out.push(current.trim());
      current = "";
      continue;
    }

    current += ch;
  }

  out.push(current.trim());
  return out;
}

export function parseCsvPreview(text: string) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim().length > 0);

  if (!lines.length) {
    return { headers: [] as string[], rows: [] as Record<string, string>[] };
  }

  const headers = splitCsvLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const cols = splitCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = cols[idx] ?? "";
    });
    return row;
  });

  return { headers, rows };
}

export function leadsToCsv(leads: CsvLeadRecord[]) {
  const headerRow = LEAD_HEADERS.join(",");
  const rows = leads.map((lead) =>
    LEAD_HEADERS.map((header) => escapeCsvValue(lead[header])).join(",")
  );
  return [headerRow, ...rows].join("\n");
}

export function parseLeadCsv(text: string) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return { leads: [] as CsvLeadRecord[], errors: ["CSV is empty"] };
  }

  const headerCols = splitCsvLine(lines[0]);
  const errors: string[] = [];

  const missing = LEAD_HEADERS.filter((h) => !headerCols.includes(h));
  if (missing.length) {
    errors.push(`Missing required columns: ${missing.join(", ")}`);
    return { leads: [] as CsvLeadRecord[], errors };
  }

  const indexByHeader = Object.fromEntries(
    headerCols.map((name, idx) => [name, idx])
  ) as Record<string, number>;

  const leads: CsvLeadRecord[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const score = Number(cols[indexByHeader.leadScore] ?? "0");

    const record: CsvLeadRecord = {
      firstName: cols[indexByHeader.firstName] ?? "",
      lastName: cols[indexByHeader.lastName] ?? "",
      companyName: cols[indexByHeader.companyName] ?? "",
      email: cols[indexByHeader.email] ?? "",
      phone: cols[indexByHeader.phone] ?? "",
      source: cols[indexByHeader.source] ?? "",
      industry: cols[indexByHeader.industry] ?? "",
      status: cols[indexByHeader.status] ?? "New",
      leadScore: Number.isFinite(score) ? score : 0,
    };

    if (!record.firstName || !record.lastName) {
      errors.push(`Row ${i + 1}: firstName and lastName are required`);
      continue;
    }

    leads.push(record);
  }

  return { leads, errors };
}

