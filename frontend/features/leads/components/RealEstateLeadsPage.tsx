"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  MoreVertical,
  Phone,
  Plus,
  Search,
  Settings2,
  StickyNote,
  Target,
  Trash2,
  Upload,
  UploadCloud,
  User,
  UserCog,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { isEmailValid, isPhoneValid, validateLeadFields } from "@/lib/lead-validation";

// ─── Types ────────────────────────────────────────────────────────────────────

type LeadStatus = "New" | "Contacted" | "Qualified" | "Negotiation" | "Won" | "Lost";

type ActivityItem = { id: number; note: string; at: string };
type TaskItem = { id: number; title: string; due: string; done: boolean };
type FollowupItem = { id: number; date: string; note: string };

type Lead = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  country_code: string;
  mobile_without_country_code: string;
  company: string;
  city: string;
  state: string;
  country: string;
  lead_owner: string;
  crm_status: LeadStatus;
  crm_note: string;
  data_source: string;
  possession_time: string;
  description: string;
  needsReview: boolean;
  issues: string[];
  activity: ActivityItem[];
  tasks: TaskItem[];
  followups: FollowupItem[];
};

type CsvFieldKey =
  | "name" | "email" | "country_code" | "mobile_without_country_code"
  | "company" | "city" | "state" | "country" | "lead_owner"
  | "crm_status" | "crm_note" | "data_source" | "possession_time"
  | "description" | "created_at";

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUSES = ["New", "Contacted", "Qualified", "Negotiation", "Won", "Lost"] as const;

const STATUS_STYLES: Record<LeadStatus, { bg: string; text: string }> = {
  New:         { bg: "#E6F1FB", text: "#0C447C" },
  Contacted:   { bg: "#FAEEDA", text: "#633806" },
  Qualified:   { bg: "#EAF3DE", text: "#27500A" },
  Negotiation: { bg: "#EEEDFE", text: "#3C3489" },
  Won:         { bg: "#EAF3DE", text: "#173404" },
  Lost:        { bg: "#FCEBEB", text: "#791F1F" },
};

const CRM_FIELDS: { key: CsvFieldKey; label: string }[] = [
  { key: "name",                         label: "Lead name" },
  { key: "email",                        label: "Email" },
  { key: "country_code",                 label: "Country code" },
  { key: "mobile_without_country_code",  label: "Mobile number" },
  { key: "company",                      label: "Company" },
  { key: "city",                         label: "City" },
  { key: "state",                        label: "State" },
  { key: "country",                      label: "Country" },
  { key: "lead_owner",                   label: "Lead owner" },
  { key: "crm_status",                   label: "Status" },
  { key: "crm_note",                     label: "Notes" },
  { key: "data_source",                  label: "Source" },
  { key: "possession_time",              label: "Possession time" },
  { key: "description",                  label: "Description" },
  { key: "created_at",                   label: "Created date" },
];

const OWNERS  = ["Aisha Sharma", "Rohan Mehta", "Priya Nair", "Karan Verma"];
const SOURCES = ["Website", "Facebook Ads", "99acres", "MagicBricks", "Referral", "Walk-in", "Google Ads"];

let leadCounter = 106;

// ─── Seed data ────────────────────────────────────────────────────────────────

const INITIAL_LEADS: Lead[] = [
  {
    id: "LD-101", created_at: "2026-06-28", name: "Vikram Anand",
    email: "vikram.anand@gmail.com", country_code: "+91", mobile_without_country_code: "9820011223",
    company: "Anand Textiles", city: "Mumbai", state: "Maharashtra", country: "India",
    lead_owner: "Aisha Sharma", crm_status: "Qualified", crm_note: "Looking for 3BHK in Andheri West",
    data_source: "99acres", possession_time: "Ready to move", description: "",
    needsReview: false, issues: [],
    activity: [{ id: 1, note: "Spoke about budget, interested in Andheri West", at: "2026-06-29 11:20" }],
    tasks: [{ id: 1, title: "Send Andheri West brochure", due: "2026-07-10", done: false }],
    followups: [{ id: 1, date: "2026-07-12", note: "Site visit confirmation call" }],
  },
  {
    id: "LD-102", created_at: "2026-07-01", name: "Sneha Kulkarni",
    email: "sneha.k@yahoo.com", country_code: "+91", mobile_without_country_code: "9765432109",
    company: "", city: "Pune", state: "Maharashtra", country: "India",
    lead_owner: "Rohan Mehta", crm_status: "New", crm_note: "First-time buyer",
    data_source: "Facebook Ads", possession_time: "Dec 2026", description: "",
    needsReview: false, issues: [], activity: [], tasks: [], followups: [],
  },
  {
    id: "LD-103", created_at: "2026-06-20", name: "Arjun Reddy",
    email: "arjun.reddy@outlook.com", country_code: "+91", mobile_without_country_code: "9902345671",
    company: "Reddy Constructions", city: "Hyderabad", state: "Telangana", country: "India",
    lead_owner: "Priya Nair", crm_status: "Contacted", crm_note: "Wants villa, budget 2.5Cr",
    data_source: "Referral", possession_time: "Ready to move", description: "",
    needsReview: false, issues: [], activity: [], tasks: [], followups: [],
  },
  {
    id: "LD-104", created_at: "2026-06-15", name: "Meera Iyer",
    email: "meera.iyer@gmail.com", country_code: "+91", mobile_without_country_code: "9845123456",
    company: "", city: "Bengaluru", state: "Karnataka", country: "India",
    lead_owner: "Karan Verma", crm_status: "Negotiation", crm_note: "Finalizing 2BHK in Whitefield",
    data_source: "MagicBricks", possession_time: "Under construction", description: "",
    needsReview: false, issues: [], activity: [], tasks: [], followups: [],
  },
  {
    id: "LD-105", created_at: "2026-05-30", name: "Rahul Deshpande",
    email: "rahul.d@proton.me", country_code: "+91", mobile_without_country_code: "9922334455",
    company: "Deshpande & Co", city: "Nagpur", state: "Maharashtra", country: "India",
    lead_owner: "Aisha Sharma", crm_status: "Won", crm_note: "Deal closed, 3BHK Civil Lines",
    data_source: "Walk-in", possession_time: "Ready to move", description: "",
    needsReview: false, issues: [], activity: [], tasks: [], followups: [],
  },
  {
    id: "LD-106", created_at: "2026-05-18", name: "Neha Kapoor",
    email: "neha.kapoor@gmail.com", country_code: "+91", mobile_without_country_code: "9871234560",
    company: "", city: "Delhi", state: "Delhi", country: "India",
    lead_owner: "Rohan Mehta", crm_status: "Lost", crm_note: "Went with competitor",
    data_source: "Google Ads", possession_time: "2027", description: "",
    needsReview: false, issues: [], activity: [], tasks: [], followups: [],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function createLead(overrides: Partial<Lead>): Lead {
  return {
    id: `LD-${++leadCounter}`,
    created_at: new Date().toISOString().slice(0, 10),
    name: "", email: "", country_code: "+91", mobile_without_country_code: "",
    company: "", city: "", state: "", country: "India",
    lead_owner: OWNERS[0], crm_status: "New", crm_note: "",
    data_source: "Website", possession_time: "", description: "",
    needsReview: false, issues: [], activity: [], tasks: [], followups: [],
    ...overrides,
  };
}

function validateLead(lead: Lead) {
  return validateLeadFields(lead);
}

function toStatus(value: string): LeadStatus {
  return STATUSES.find((s) => s.toLowerCase() === value.trim().toLowerCase()) ?? "New";
}

function downloadLeadsCsv(filename: string, leads: Lead[]) {
  const keys = CRM_FIELDS.map((f) => f.key);
  const lines = [
    keys.join(","),
    ...leads.map((lead) =>
      keys.map((key) => `"${String(lead[key] ?? "").replace(/"/g, '""')}"`).join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ─── Small UI primitives ──────────────────────────────────────────────────────

function StatusBadge({ status }: { status: LeadStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span
      className="inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      {status}
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
  const colors = ["#0EA5E9", "#D4537E", "#6366F1", "#D97757", "#4F46E5"];
  return (
    <div
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
      style={{ backgroundColor: colors[name.length % colors.length] }}
    >
      {initials}
    </div>
  );
}

function ToolbarButton({ icon: Icon, label, onClick, variant = "outline" }: {
  icon: LucideIcon; label: string; onClick: () => void; variant?: "outline" | "primary";
}) {
  return (
    <button type="button" onClick={onClick} className={
      variant === "primary"
        ? "inline-flex h-9 items-center gap-2 rounded-lg bg-[#4F46E5] px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4338CA]"
        : "inline-flex h-9 items-center gap-2 rounded-lg border border-[#DBE3EF] bg-white px-3.5 text-sm font-semibold text-[#173454] shadow-sm transition hover:bg-[#F8FAFC]"
    }>
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function ModalShell({ title, subtitle, width = "max-w-2xl", children, onClose }: {
  title: string; subtitle?: string; width?: string; children: ReactNode; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 dark:bg-black/60 p-4" onMouseDown={onClose}>
      <div
        className={`max-h-[92vh] w-full ${width} overflow-y-auto rounded-2xl bg-white dark:bg-[#0F1929] shadow-2xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#E7EDF5] dark:border-[#1E293B] bg-white dark:bg-[#0F1929] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#06142B] dark:text-[#F1F5F9]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#526987] dark:text-[#64748B]">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-[#8EA0B8] dark:text-[#475569] transition hover:bg-[#F3F6FA] dark:hover:bg-[#1E293B] hover:text-[#173454] dark:hover:text-[#E2E8F0]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function TextField({ label, value, onChange, type = "text", required, placeholder, mode = "input", options }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; required?: boolean; placeholder?: string;
  mode?: "input" | "select" | "textarea"; options?: readonly string[];
}) {
  return (
    <label className="mb-3.5 block">
      <span className="mb-1 block text-xs font-semibold text-[#526987]">
        {label}{required && <span className="text-rose-500"> *</span>}
      </span>
      {mode === "select" ? (
        <select value={value} onChange={(e) => onChange(e.target.value)}
          className="h-10 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 text-sm text-[#06142B] outline-none transition focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15">
          {(options ?? []).map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : mode === "textarea" ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full resize-none rounded-lg border border-[#DCE4F0] bg-white px-3 py-2 text-sm text-[#06142B] outline-none transition focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          className="h-10 w-full rounded-lg border border-[#DCE4F0] bg-white px-3 text-sm text-[#06142B] outline-none transition focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
      )}
    </label>
  );
}

// ─── Quick Add Modal (compact centered dialog) ────────────────────────────────

function QuickAddModal({ onClose, onSave }: { onClose: () => void; onSave: (lead: Lead) => void }) {
  const [form, setForm] = useState<Lead>(createLead({}));
  const set = <K extends keyof Lead>(key: K) => (val: Lead[K]) => setForm((c) => ({ ...c, [key]: val }));

  return (
    <ModalShell
      title="Add lead with full details"
      subtitle="Fill in everything you have for this lead"
      width="max-w-2xl"
      onClose={onClose}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextField label="Lead name" value={form.name} onChange={set("name")} required placeholder="Full name" />
        <TextField label="Company" value={form.company} onChange={set("company")} placeholder="Company name" />
        <TextField label="Email" value={form.email} onChange={set("email")} type="email" placeholder="name@example.com" />
        <TextField label="Mobile number" value={form.mobile_without_country_code} onChange={set("mobile_without_country_code")} placeholder="10-digit mobile" />
        <TextField label="City" value={form.city} onChange={set("city")} placeholder="City" />
        <TextField label="State" value={form.state} onChange={set("state")} placeholder="State" />
        <TextField label="Lead owner" value={form.lead_owner} onChange={set("lead_owner")} mode="select" options={OWNERS} />
        <TextField label="Source" value={form.data_source} onChange={set("data_source")} mode="select" options={SOURCES} />
        <TextField label="Possession time" value={form.possession_time} onChange={set("possession_time")} placeholder="Ready to move" />
        <TextField label="Status" value={form.crm_status} onChange={(v) => set("crm_status")(toStatus(v))} mode="select" options={STATUSES} />
        <div className="sm:col-span-2">
          <TextField label="Notes" value={form.crm_note} onChange={set("crm_note")} mode="textarea" placeholder="Add any notes..." />
        </div>
        <div className="sm:col-span-2">
          <TextField label="Description" value={form.description} onChange={set("description")} mode="textarea" placeholder="Additional details..." />
        </div>
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-[#526987] transition hover:bg-[#F3F6FA]">
          Cancel
        </button>
        <button
          type="button"
          disabled={!form.name.trim()}
          onClick={() => { const issues = validateLead(form); onSave({ ...form, issues, needsReview: issues.length > 0 }); }}
          className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Add lead
        </button>
      </div>
    </ModalShell>
  );
}

// ─── Add Lead Drawer (full details — right-side panel) ────────────────────────

type ContactPerson = { id: number; name: string; phone: string; email: string };

/** Bold uppercase section heading with a full-width divider — matches reference design */
function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#1E2D4A]">{title}</span>
        <div className="h-px flex-1 bg-[#DDE3ED]" />
      </div>
      {children}
    </div>
  );
}

/** Clean field: label on top, light-gray filled input below */
function FField({ label, value, onChange, type = "text", required, placeholder, mode = "input", options }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; required?: boolean; placeholder?: string;
  mode?: "input" | "select" | "textarea"; options?: readonly string[];
}) {
  const base = "w-full rounded-md border border-[#D5DCE8] bg-[#F1F4F9] px-3 text-sm text-[#1E2D4A] outline-none transition placeholder:text-[#A0ADBF] focus:border-[#2C3F91] focus:bg-white focus:ring-2 focus:ring-[#2C3F91]/10";
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-[#3D4F6B]">
        {label}{required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {mode === "select" ? (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={`${base} h-10 appearance-none pr-8`}
          style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23A0ADBF' stroke-width='2.5'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 10px center" }}>
          <option value="">Select {label}</option>
          {(options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : mode === "textarea" ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className={`${base} resize-none py-2.5`} />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          className={`${base} h-10`} />
      )}
    </div>
  );
}

function AddLeadDrawer({ mode, onClose, onSave }: {
  mode: "quick" | "full"; onClose: () => void; onSave: (lead: Lead) => void;
}) {
  const [form, setForm] = useState<Lead>(createLead({}));
  const [contacts, setContacts] = useState<ContactPerson[]>([
    { id: 1, name: "", phone: "", email: "" },
  ]);
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");

  const set = <K extends keyof Lead>(key: K) => (val: Lead[K]) => setForm((c) => ({ ...c, [key]: val }));

  const updateContact = (id: number, field: keyof ContactPerson, val: string) => {
    setContacts((prev) => prev.map((c) => c.id === id ? { ...c, [field]: val } : c));
  };

  const addContact = () => {
    setContacts((prev) => [...prev, { id: Date.now(), name: "", phone: "", email: "" }]);
  };

  const removeContact = (id: number) => {
    if (contacts.length === 1) return;
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSave = () => {
    const primary = contacts[0];
    const merged: Lead = {
      ...form,
      name: primary.name || form.name,
      email: primary.email || form.email,
      mobile_without_country_code: primary.phone || form.mobile_without_country_code,
    };
    const issues = validateLead(merged);
    onSave({ ...merged, issues, needsReview: issues.length > 0 });
  };

  const primaryFilled = (contacts[0]?.name || form.name).trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/40" onMouseDown={onClose}>
      <aside
        className="ml-auto flex h-full w-full max-w-[600px] flex-col bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E4E9F2] px-7 py-5">
          <div>
            <h2 className="text-lg font-bold text-[#1E2D4A]">New Lead Form</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-[#8EA0B8] transition hover:bg-[#F3F6FA] hover:text-[#1E2D4A]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab strip */}
        <div className="border-b border-[#E4E9F2] px-7">
          <div className="inline-flex h-10 items-center border-b-2 border-[#2C3F91] pr-1">
            <span className="text-sm font-semibold text-[#2C3F91]">Add Lead Details</span>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-7 py-6 space-y-7">

          {/* ── LEAD INFORMATION ───────────────────────────────────── */}
          <FormSection title="Lead Information">
            <div className="grid grid-cols-2 gap-x-5 gap-y-4">
              <FField
                label="Lead Name"
                value={contacts[0]?.name ?? ""}
                onChange={(v) => updateContact(contacts[0].id, "name", v)}
                placeholder="Enter Lead Name"
                required
              />
              <FField
                label="Company"
                value={form.company}
                onChange={set("company")}
                placeholder="Enter Company"
              />
              <FField
                label="Lead Owner"
                value={form.lead_owner}
                onChange={set("lead_owner")}
                mode="select"
                options={OWNERS}
              />
              <FField
                label="Source"
                value={form.data_source}
                onChange={set("data_source")}
                mode="select"
                options={SOURCES}
              />
              <FField
                label="Status"
                value={form.crm_status}
                onChange={(v) => set("crm_status")(toStatus(v))}
                mode="select"
                options={STATUSES}
              />
              <FField
                label="Possession Time"
                value={form.possession_time}
                onChange={set("possession_time")}
                placeholder="e.g. Ready to move"
              />
            </div>
          </FormSection>

          {/* ── CONTACT & LOCATION ─────────────────────────────────── */}
          <FormSection title="Contact &amp; Location">
            <div className="space-y-5">
              {contacts.map((contact, idx) => (
                <div key={contact.id}>
                  {idx > 0 && (
                    <div className="mb-4 flex items-center gap-3">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-[#8EA0B8]">
                        Contact {idx + 1}
                      </span>
                      <div className="h-px flex-1 bg-[#EEF2F7]" />
                      <button
                        type="button"
                        onClick={() => removeContact(contact.id)}
                        className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-rose-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" /> Remove
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-x-5 gap-y-4">
                    <FField
                      label="Name"
                      value={contact.name}
                      onChange={(v) => updateContact(contact.id, "name", v)}
                      placeholder="Enter Name"
                      required={idx === 0}
                    />
                    <FField
                      label="Phone Number"
                      value={contact.phone}
                      onChange={(v) => updateContact(contact.id, "phone", v)}
                      placeholder="10-digit mobile"
                      type="tel"
                    />
                    <FField
                      label="Email"
                      value={contact.email}
                      onChange={(v) => updateContact(contact.id, "email", v)}
                      placeholder="Enter Email"
                      type="email"
                      required={idx === 0}
                    />
                    <FField
                      label="Website"
                      value=""
                      onChange={() => {}}
                      placeholder="Enter Website"
                    />
                  </div>
                </div>
              ))}

              {/* Add another contact */}
              <button
                type="button"
                onClick={addContact}
                className="flex items-center gap-2 rounded-md border border-dashed border-[#B4C0D8] px-3 py-2 text-sm font-semibold text-[#2C3F91] transition hover:border-[#2C3F91] hover:bg-[#F0F3FB]"
              >
                <Plus className="h-4 w-4" />
                Add Another Contact
              </button>

              {/* Address — full width */}
              <div className="grid grid-cols-1 gap-y-4">
                <FField
                  label="Address"
                  value={address}
                  onChange={setAddress}
                  placeholder="Enter Address"
                  mode="textarea"
                />
              </div>

              {/* City / State / Country / Pincode — 2 col */}
              <div className="grid grid-cols-2 gap-x-5 gap-y-4">
                <FField
                  label="City"
                  value={form.city}
                  onChange={set("city")}
                  placeholder="Enter City"
                  required
                />
                <FField
                  label="State"
                  value={form.state}
                  onChange={set("state")}
                  placeholder="Select State"
                />
                <FField
                  label="Country"
                  value={form.country}
                  onChange={set("country")}
                  placeholder="Select Country"
                />
                <FField
                  label="Pin Code"
                  value={pincode}
                  onChange={setPincode}
                  placeholder="Enter Pin Code"
                />
              </div>
            </div>
          </FormSection>

          {/* ── NOTES ─────────────────────────────────────────────── */}
          <FormSection title="Additional Details">
            <div className="grid grid-cols-1 gap-y-4">
              <FField
                label="Notes"
                value={form.crm_note}
                onChange={set("crm_note")}
                mode="textarea"
                placeholder="Add any notes about this lead..."
              />
              <FField
                label="Description"
                value={form.description}
                onChange={set("description")}
                mode="textarea"
                placeholder="Additional details..."
              />
            </div>
          </FormSection>
        </div>

        {/* Footer */}
        <div className="border-t border-[#E4E9F2] bg-white px-7 py-4">
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D5DCE8] px-6 py-2.5 text-sm font-semibold text-[#526987] transition hover:bg-[#F3F6FA]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!primaryFilled}
              onClick={handleSave}
              className="rounded-lg bg-[#1E2D6E] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#162258] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save Lead
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

// ─── AI Ether Background ──────────────────────────────────────────────────────
// Liquid plasma / ether animation rendered on a canvas — shown during AI mapping

function AiEtherBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf: number;
    let t = 0;

    const resize = () => {
      canvas.width  = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Blob descriptors — each has a base position, amplitude, speed, and colour
    const blobs = [
      { cx: 0.25, cy: 0.35, rx: 0.55, ry: 0.50, ax: 0.18, ay: 0.14, sx: 0.47, sy: 0.53, color: "rgba(99,102,241," },
      { cx: 0.70, cy: 0.55, rx: 0.50, ry: 0.45, ax: 0.15, ay: 0.18, sx: 0.61, sy: 0.43, color: "rgba(139,92,246," },
      { cx: 0.50, cy: 0.70, rx: 0.45, ry: 0.42, ax: 0.20, ay: 0.12, sx: 0.55, sy: 0.65, color: "rgba(59,130,246," },
      { cx: 0.15, cy: 0.65, rx: 0.40, ry: 0.38, ax: 0.12, ay: 0.16, sx: 0.70, sy: 0.48, color: "rgba(168,85,247,"  },
      { cx: 0.80, cy: 0.25, rx: 0.38, ry: 0.40, ax: 0.16, ay: 0.14, sx: 0.52, sy: 0.58, color: "rgba(79,70,229,"  },
    ];

    const draw = () => {
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);

      // Dark base
      ctx.fillStyle = "#0a0b1a";
      ctx.fillRect(0, 0, w, h);

      // Draw each blob as a radial gradient ellipse
      for (const b of blobs) {
        const x  = (b.cx + Math.sin(t * b.sx) * b.ax) * w;
        const y  = (b.cy + Math.cos(t * b.sy) * b.ay) * h;
        const rx = b.rx * w * 0.5;
        const ry = b.ry * h * 0.5;

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(rx / ry, 1);

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
        grad.addColorStop(0,   `${b.color}0.55)`);
        grad.addColorStop(0.4, `${b.color}0.28)`);
        grad.addColorStop(1,   `${b.color}0)`);

        ctx.globalCompositeOperation = "screen";
        ctx.beginPath();
        ctx.arc(0, 0, ry, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }

      // Subtle scanline texture for depth
      ctx.globalCompositeOperation = "source-over";
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = "rgba(0,0,0,0.07)";
        ctx.fillRect(0, y, w, 1);
      }

      // Soft vignette
      const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, h * 0.9);
      vig.addColorStop(0,   "rgba(0,0,0,0)");
      vig.addColorStop(1,   "rgba(0,0,0,0.55)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      t += 0.008;
      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-5">
      {/* Full-bleed animated canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full rounded-xl" />

      {/* Overlay content */}
      <div className="relative z-10 flex flex-col items-center gap-4">
        {/* Pulsing orb */}
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400 opacity-20" />
          <span className="absolute inline-flex h-3/4 w-3/4 animate-ping rounded-full bg-indigo-400 opacity-25" style={{ animationDelay: "0.3s" }} />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/10 backdrop-blur-sm ring-1 ring-white/20">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
          </div>
        </div>

        {/* Text */}
        <div className="text-center">
          <p className="text-sm font-semibold text-white drop-shadow">Gemini AI is mapping your fields...</p>
          <p className="mt-1 text-xs text-white/60">Analysing column headers and sample values</p>
        </div>

        {/* Animated pills */}
        <div className="flex flex-wrap justify-center gap-2">
          {["Reading columns...", "Matching fields...", "Building map..."].map((label, i) => (
            <span
              key={label}
              className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80 backdrop-blur-sm"
              style={{ animation: `pulse 1.8s ease-in-out ${i * 0.4}s infinite` }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Import Modal (4-step: Upload → Map fields → Review issues → Confirm) ────

function ImportModal({ onClose, onComplete }: {
  onClose: () => void;
  onComplete: (leads: Lead[], usedAi: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [aiMapping, setAiMapping] = useState(false); // true while Gemini is mapping
  const [usedAi, setUsedAi] = useState(false);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Step 2 state
  const [fieldMapping, setFieldMapping] = useState<Record<string, CsvFieldKey | "skip">>({});
  const [autoMappedCount, setAutoMappedCount] = useState(0);

  // Step 3 state
  type ReviewRow = { rowIndex: number; lead: Lead; issues: string[]; action: "review" | "skip" };
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [cleanedLeads, setCleanedLeads] = useState<Lead[]>([]);

  // Step 4 state
  const [importResult, setImportResult] = useState<{
    imported: number; needsReview: number; leads: Lead[]; reviewLeads: Lead[];
  } | null>(null);

  // Progress state (used while step 3→4 AI extraction runs)
  const [importProgress, setImportProgress] = useState<{
    batch: number;
    totalBatches: number;
    importedSoFar: number;
  } | null>(null);

  const STEP_LABELS = ["Upload", "Map fields", "Review issues", "Confirm"] as const;

  // ── Parse file then call Gemini AI to map headers ───────────────────────
  const handleFile = (file: File) => {
    setError(null);
    setFileName(file.name);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

    const applyParsedData = async (csvHeaders: string[], parsedRows: Record<string, string>[]) => {
      setHeaders(csvHeaders);
      setRows(parsedRows);
      setAiMapping(true); // show spinner on step 1 while Gemini works

      try {
        const samples = Object.fromEntries(
          csvHeaders.map((h) => [h, String(parsedRows[0]?.[h] ?? "").slice(0, 80)])
        );
        const res = await api.post<{ mapping: Record<string, string>; usedAi: boolean }>(
          "/leads/ai-map",
          { headers: csvHeaders, samples }
        );
        // Backend returns CrmFieldKey | "unmapped" — normalise "unmapped" → "skip"
        const raw = res.data.mapping;
        const normalised: Record<string, CsvFieldKey | "skip"> = {};
        for (const h of csvHeaders) {
          const val = raw[h];
          normalised[h] = (val && val !== "unmapped") ? (val as CsvFieldKey) : "skip";
        }
        const mapped = Object.values(normalised).filter((v) => v !== "skip").length;
        setFieldMapping(normalised);
        setAutoMappedCount(mapped);
        setUsedAi(res.data.usedAi ?? false);
      } catch {
        // AI failed — leave all fields as "skip" so user can map manually
        const fallback: Record<string, CsvFieldKey | "skip"> = {};
        for (const h of csvHeaders) fallback[h] = "skip";
        setFieldMapping(fallback);
        setAutoMappedCount(0);
        setUsedAi(false);
      } finally {
        setAiMapping(false);
        setStep(2);
      }
    };

    if (ext === "xlsx" || ext === "xls") {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const wb = XLSX.read(data, { type: "array" });
          const sheetName = wb.SheetNames[0];
          if (!sheetName) { setError("No sheets found."); return; }
          const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: "" });
          if (!jsonRows.length) { setError("Sheet is empty."); return; }
          const csvHeaders = Object.keys(jsonRows[0]);
          const parsedRows = jsonRows.map((row) => {
            const out: Record<string, string> = {};
            for (const k of csvHeaders) out[k] = String(row[k] ?? "").trim();
            return out;
          });
          applyParsedData(csvHeaders, parsedRows);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not parse Excel file.");
        }
      };
      reader.onerror = () => setError("Could not read the file.");
      reader.readAsArrayBuffer(file);
    } else {
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (result) => {
          applyParsedData(result.meta.fields ?? [], result.data);
        },
        error: (err) => setError(err.message || "Could not parse CSV."),
      });
    }
  };

  // ── Step 2 → 3: build leads, find issues ────────────────────────────────
  const goToReview = () => {
    const issues: ReviewRow[] = [];
    const good: Lead[] = [];
    rows.forEach((row, i) => {
      const lead = createLead({});
      for (const [col, field] of Object.entries(fieldMapping)) {
        if (field === "skip") continue;
        const val = row[col]?.trim() ?? "";
        if (field === "crm_status") lead.crm_status = toStatus(val);
        else (lead as unknown as Record<string, string>)[field] = val;
      }
      const errs = validateLead(lead);
      if (errs.length > 0) issues.push({ rowIndex: i + 1, lead, issues: errs, action: "review" });
      else good.push(lead);
    });
    setReviewRows(issues);
    setCleanedLeads(good);
    setStep(3);
  };

  // ── Step 3 → 4 ──────────────────────────────────────────────────────────
  const goToConfirm = async () => {
    // Leads flagged "skip" are dropped entirely.
    // Leads flagged "review" go to needsReview list.
    const issueLeadsForReview = reviewRows
      .filter((r) => r.action === "review")
      .map((r) => ({ ...r.lead, needsReview: true, issues: r.issues }));

    // All clean leads + review-flagged leads get sent to backend for AI extraction.
    // We build the combined row set and mapping so the backend processes everything.
    const backendMapping: Record<string, string> = {};
    for (const [col, field] of Object.entries(fieldMapping)) {
      backendMapping[col] = field === "skip" ? "unmapped" : field;
    }

    setImportProgress({ batch: 0, totalBatches: Math.max(1, Math.ceil(rows.length / 100)), importedSoFar: 0 });
    setStep(4);

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api";
      const response = await fetch(`${baseUrl}/leads/import-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows, mapping: backendMapping }),
      });

      if (!response.ok || !response.body) throw new Error("Import request failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const dataLine = line.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const json = dataLine.slice(6).trim();
          if (!json) continue;
          try {
            const event = JSON.parse(json) as {
              type: string;
              batch?: number; totalBatches?: number; imported?: number;
              skipped?: number; usedAi?: boolean;
              leads?: Array<Record<string, string> & { id: string }>;
              skippedRecords?: Array<{ rowIndex: number; reason: string }>;
              message?: string;
            };

            if (event.type === "progress") {
              setImportProgress({ batch: event.batch ?? 0, totalBatches: event.totalBatches ?? 1, importedSoFar: event.imported ?? 0 });
            } else if (event.type === "done") {
              const aiLeads: Lead[] = (event.leads ?? []).map((rec) => ({
                id: rec.id,
                created_at: rec.created_at ?? new Date().toISOString().slice(0, 10),
                name: rec.name ?? "", email: rec.email ?? "",
                country_code: rec.country_code ?? "+91",
                mobile_without_country_code: rec.mobile_without_country_code ?? "",
                company: rec.company ?? "", city: rec.city ?? "",
                state: rec.state ?? "", country: rec.country ?? "India",
                lead_owner: rec.lead_owner ?? "",
                crm_status: toStatus(rec.crm_status ?? ""),
                crm_note: rec.crm_note ?? "", data_source: rec.data_source ?? "",
                possession_time: rec.possession_time ?? "", description: rec.description ?? "",
                needsReview: false, issues: [], activity: [], tasks: [], followups: [],
              }));
              setUsedAi(event.usedAi ?? false);
              setImportResult({
                imported: aiLeads.length,
                needsReview: issueLeadsForReview.length,
                leads: aiLeads,
                reviewLeads: issueLeadsForReview,
              });
              setImportProgress(null);
            } else if (event.type === "error") {
              throw new Error(event.message ?? "Import failed");
            }
          } catch { /* skip malformed events */ }
        }
      }
    } catch {
      // Fallback: use client-side extraction only
      setImportResult({
        imported: cleanedLeads.length,
        needsReview: issueLeadsForReview.length,
        leads: cleanedLeads,
        reviewLeads: issueLeadsForReview,
      });
      setImportProgress(null);
    }
  };

  // ── Finish ───────────────────────────────────────────────────────────────
  const finish = () => {
    if (importResult) onComplete([...importResult.leads, ...importResult.reviewLeads], false);
  };

  // ── Step bar ─────────────────────────────────────────────────────────────
  const StepBar = () => (
    <div className="mb-6 flex items-center">
      {STEP_LABELS.map((label, idx) => {
        const s = (idx + 1) as 1 | 2 | 3 | 4;
        const active = step === s;
        const done = step > s;
        return (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <div className={`flex items-center gap-2 text-sm font-semibold whitespace-nowrap ${
              active ? "text-[#4F46E5]" : done ? "text-emerald-600" : "text-[#B0BEC5]"
            }`}>
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                done ? "bg-emerald-500 text-white"
                  : active ? "border-2 border-[#4F46E5] bg-white text-[#4F46E5]"
                  : "border-2 border-[#DCE4F0] bg-white text-[#B0BEC5]"
              }`}>
                {done ? <Check className="h-3.5 w-3.5" /> : s}
              </span>
              {label}
            </div>
            {idx < 3 && (
              <div className={`mx-3 h-px flex-1 ${step > idx + 1 ? "bg-emerald-400" : "bg-[#DCE4F0]"}`} />
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <ModalShell
      title="Import leads"
      subtitle={`Step ${step} of 4`}
      width={step >= 2 ? "max-w-4xl" : "max-w-2xl"}
      onClose={onClose}
    >
      <StepBar />

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── STEP 1: Upload ───────────────────────────────────────────────── */}
      {step === 1 && (
        <div
          role="button" tabIndex={0}
          onClick={() => !aiMapping && fileRef.current?.click()}
          onKeyDown={(e) => { if (!aiMapping && (e.key === "Enter" || e.key === " ")) fileRef.current?.click(); }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (!aiMapping) { const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); } }}
          className={`relative flex min-h-[220px] flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed px-6 text-center transition overflow-hidden ${
            aiMapping
              ? "cursor-wait border-transparent"
              : "cursor-pointer border-[#BFD0E6] bg-[#FAFBFD] hover:border-[#4F46E5] hover:bg-[#F7F9FF]"
          }`}
        >
          {aiMapping ? (
            <AiEtherBackground />
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EEEDFE]">
                <UploadCloud className="h-7 w-7 text-[#4F46E5]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#06142B]">
                  Drop your file here, or{" "}
                  <span className="text-[#4F46E5] underline underline-offset-2">click to browse</span>
                </p>
                <p className="mt-1.5 text-xs text-[#8EA0B8]">
                  Supports .csv, .xlsx, .xls — Facebook Leads, Google Ads, Excel sheets, CRM exports
                </p>
              </div>
            </>
          )}
          <input ref={fileRef} type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) handleFile(f); e.currentTarget.value = ""; }}
          />
        </div>
      )}

      {/* ── STEP 2: Map fields ───────────────────────────────────────────── */}
      {step === 2 && (
        <div className="flex flex-col gap-4">
          {/* File info bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526987]">
            <div className="flex items-center gap-1.5">
              <FileSpreadsheet className="h-4 w-4 text-[#4F46E5]" />
              <span>
                <span className="font-semibold text-[#173454]">{fileName}</span>
                {" — "}
                <span className="font-bold text-[#173454]">{rows.length}</span> rows,{" "}
                <span className="font-bold text-[#173454]">{headers.length}</span> columns
                {" — "}
                <span className="font-bold text-emerald-600">{autoMappedCount}</span> auto-mapped
              </span>
            </div>
            <button type="button" className="flex items-center gap-1.5 rounded-full border border-[#DCE4F0] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#526987] hover:bg-[#EEF2F7]">
              <Settings2 className="h-3 w-3" />
              {usedAi ? "Gemini AI" : "Rule-based"}
            </button>
          </div>

          {/* Data preview — first 5 rows */}
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8EA0B8]">
              Data preview — first 5 of {rows.length} rows
            </p>
            <div className="rounded-lg border border-[#DCE4F0] bg-white">
              <div className="overflow-auto" style={{ maxHeight: "200px" }}>
                <table className="w-full min-w-max border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC]">
                      <th className="sticky left-0 top-0 z-30 w-8 bg-[#F8FAFC] px-2 py-2 text-center text-[10px] font-semibold text-[#B0BEC5]">#</th>
                      {headers.map((h) => {
                        const mapped = fieldMapping[h];
                        const lbl = mapped && mapped !== "skip" ? CRM_FIELDS.find((f) => f.key === mapped)?.label : null;
                        return (
                          <th key={h} className="sticky top-0 z-20 whitespace-nowrap border-l border-[#E7EDF5] bg-[#F8FAFC] px-3 py-2 text-left">
                            <div className="font-semibold text-[#526987]">{h}</div>
                            {lbl
                              ? <div className="mt-0.5 text-[10px] text-[#4F46E5]">→ {lbl}</div>
                              : <div className="mt-0.5 text-[10px] text-[#B0BEC5]">skip</div>
                            }
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F8]">
                    {rows.slice(0, 5).map((row, i) => (
                      <tr key={i} className="hover:bg-[#FAFBFD]">
                        <td className="sticky left-0 z-10 bg-white px-2 py-2 text-center text-[10px] font-semibold text-[#C5D0DC]">{i + 1}</td>
                        {headers.map((h) => (
                          <td key={h} className="max-w-[150px] truncate border-l border-[#F0F4F8] px-3 py-2 text-[#173454]" title={row[h] || ""}>
                            {row[h] || <span className="text-[#C5D0DC]">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Column → CRM field mapping */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#8EA0B8]">
              Column → CRM field mapping
            </p>
            <div className="overflow-auto rounded-lg border border-[#DCE4F0] bg-white" style={{ maxHeight: "260px" }}>
              {headers.map((h) => {
                const sample = rows[0]?.[h] ?? "";
                const curr = fieldMapping[h] ?? "skip";
                return (
                  <div key={h} className="flex items-center gap-3 border-b border-[#F0F4F8] px-4 py-3 last:border-b-0 hover:bg-[#FAFBFD]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#06142B]">{h}</p>
                      {sample && <p className="mt-0.5 truncate text-xs text-[#8EA0B8]">sample: {sample}</p>}
                    </div>
                    <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-[#B0BEC5]" />
                    <select
                      value={curr}
                      onChange={(e) => setFieldMapping((prev) => ({ ...prev, [h]: e.target.value as CsvFieldKey | "skip" }))}
                      className={`h-9 w-44 shrink-0 rounded-lg border px-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#4F46E5]/20 ${
                        curr === "skip" ? "border-[#DCE4F0] bg-[#F8FAFC] text-[#8EA0B8]" : "border-[#4F46E5]/40 bg-white text-[#173454]"
                      }`}
                    >
                      <option value="skip">Do not import</option>
                      {CRM_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={() => setStep(1)} className="rounded-lg px-4 py-2 text-sm font-semibold text-[#526987] transition hover:bg-[#F3F6FA]">Back</button>
            <button type="button" onClick={goToReview} className="rounded-lg bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA]">
              Review rows
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 3: Review issues ────────────────────────────────────────── */}
      {step === 3 && (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Ready to import</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">{cleanedLeads.length}</p>
            </div>
            <div className={`rounded-xl px-4 py-3 ${reviewRows.length > 0 ? "bg-amber-50 dark:bg-amber-950/30" : "bg-[#F3F6FA] dark:bg-[#1E293B]"}`}>
              <p className={`text-xs font-semibold ${reviewRows.length > 0 ? "text-amber-700 dark:text-amber-400" : "text-[#526987] dark:text-[#64748B]"}`}>Needs review</p>
              <p className={`mt-1 text-2xl font-bold ${reviewRows.length > 0 ? "text-amber-700 dark:text-amber-400" : "text-[#173454] dark:text-[#E2E8F0]"}`}>
                {reviewRows.filter(r => r.action === "review").length}
              </p>
            </div>
            <div className="rounded-xl bg-[#F3F6FA] dark:bg-[#1E293B] px-4 py-3">
              <p className="text-xs font-semibold text-[#526987] dark:text-[#64748B]">Total rows</p>
              <p className="mt-1 text-2xl font-bold text-[#173454] dark:text-[#E2E8F0]">{rows.length}</p>
            </div>
          </div>

          {reviewRows.length > 0 ? (
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-amber-600">
                Rows with issues — choose what to do with each ({reviewRows.length})
              </p>
              <div className="overflow-auto rounded-lg border border-amber-200 dark:border-amber-900" style={{ maxHeight: "260px" }}>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40">
                      <th className="sticky top-0 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-left font-semibold text-amber-800 dark:text-amber-300 w-10">Row</th>
                      <th className="sticky top-0 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-left font-semibold text-amber-800 dark:text-amber-300">Name</th>
                      <th className="sticky top-0 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-left font-semibold text-amber-800 dark:text-amber-300">Issue</th>
                      <th className="sticky top-0 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-right font-semibold text-amber-800 dark:text-amber-300 w-48">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100 dark:divide-amber-900/40">
                    {reviewRows.map((r, idx) => (
                      <tr key={r.rowIndex} className={r.action === "skip" ? "opacity-40" : ""}>
                        <td className="px-3 py-2.5 font-semibold text-amber-700 dark:text-amber-400">{r.rowIndex}</td>
                        <td className="px-3 py-2.5 text-amber-800 dark:text-amber-300 font-medium">
                          {r.lead.name || <span className="italic text-amber-400">unnamed</span>}
                        </td>
                        <td className="px-3 py-2.5 text-amber-700 dark:text-amber-400">{r.issues.join(", ")}</td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex rounded-lg border border-amber-200 dark:border-amber-800 overflow-hidden text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setReviewRows((prev) => prev.map((x, i) => i === idx ? { ...x, action: "review" } : x))}
                              className={`px-2.5 py-1 transition-colors ${
                                r.action === "review"
                                  ? "bg-amber-500 text-white"
                                  : "bg-white dark:bg-transparent text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                              }`}
                            >
                              Needs review
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewRows((prev) => prev.map((x, i) => i === idx ? { ...x, action: "skip" } : x))}
                              className={`border-l border-amber-200 dark:border-amber-800 px-2.5 py-1 transition-colors ${
                                r.action === "skip"
                                  ? "bg-[#64748B] text-white"
                                  : "bg-white dark:bg-transparent text-[#64748B] hover:bg-[#F3F6FA] dark:hover:bg-[#1E293B]"
                              }`}
                            >
                              Skip
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-[#8EA0B8] dark:text-[#64748B]">
                <span className="font-semibold text-amber-600">{reviewRows.filter(r => r.action === "review").length}</span> will go to "Needs review" tab ·{" "}
                <span className="font-semibold text-[#64748B]">{reviewRows.filter(r => r.action === "skip").length}</span> will be skipped
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" />
              All rows look good — no issues found!
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={() => setStep(2)} className="rounded-lg px-4 py-2 text-sm font-semibold text-[#526987] transition hover:bg-[#F3F6FA]">Back</button>
            <button type="button" onClick={goToConfirm} className="rounded-lg bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA]">
              Confirm import
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 4: Confirm / Results ────────────────────────────────────── */}
      {step === 4 && importProgress && !importResult && (
        <div className="flex flex-col items-center justify-center gap-6 py-10">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-20" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-950 ring-2 ring-indigo-200 dark:ring-indigo-800">
              <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
            </div>
          </div>
          <div className="w-full max-w-sm text-center">
            <p className="text-sm font-semibold text-[#06142B] dark:text-[#E2E8F0]">
              AI is extracting your leads…
            </p>
            <p className="mt-1 text-xs text-[#526987] dark:text-[#94A3B8]">
              Batch {importProgress.batch} of {importProgress.totalBatches} processed
              {importProgress.importedSoFar > 0 && ` — ${importProgress.importedSoFar} leads so far`}
            </p>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#E7EDF5] dark:bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-[#4F46E5] transition-all duration-500"
                style={{
                  width: `${Math.round((importProgress.batch / importProgress.totalBatches) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#8EA0B8] dark:text-[#64748B]">
              {Math.round((importProgress.batch / importProgress.totalBatches) * 100)}% complete
            </p>
          </div>
        </div>
      )}

      {/* ── STEP 4: Confirm / Results ────────────────────────────────────── */}
      {step === 4 && importResult && (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 px-5 py-4">
              <p className="text-xs font-semibold text-emerald-700">Successfully imported</p>
              <p className="mt-1 text-3xl font-bold text-emerald-700">{importResult.imported}</p>
            </div>
            <div className={`rounded-xl px-5 py-4 ${importResult.needsReview > 0 ? "bg-amber-50" : "bg-[#F3F6FA]"}`}>
              <p className={`text-xs font-semibold ${importResult.needsReview > 0 ? "text-amber-700" : "text-[#526987]"}`}>
                Needs review
              </p>
              <p className={`mt-1 text-3xl font-bold ${importResult.needsReview > 0 ? "text-amber-700" : "text-[#173454]"}`}>
                {importResult.needsReview}
              </p>
              {importResult.needsReview > 0 && (
                <p className="mt-1 text-[10px] text-amber-600">Added to "Needs review" tab</p>
              )}
            </div>
            <div className="rounded-xl bg-[#F3F6FA] px-5 py-4">
              <p className="text-xs font-semibold text-[#526987]">Total processed</p>
              <p className="mt-1 text-3xl font-bold text-[#173454]">{importResult.imported + importResult.needsReview}</p>
            </div>
          </div>

          {importResult.leads.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8EA0B8]">
                Leads ready to add — {importResult.leads.length}
              </p>
              <div className="rounded-lg border border-[#DCE4F0] bg-white">
                <div className="overflow-auto" style={{ maxHeight: "200px" }}>
                  <table className="w-full min-w-max border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8FAFC]">
                        {["#", "Name", "Email", "Mobile", "Company", "City", "Owner", "Source", "Status", "Created"].map((h) => (
                          <th key={h} className="sticky top-0 whitespace-nowrap border-l border-[#E7EDF5] bg-[#F8FAFC] px-3 py-2.5 text-left text-[11px] font-semibold text-[#526987] first:border-l-0">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F4F8]">
                      {importResult.leads.map((lead, i) => (
                        <tr key={lead.id} className="hover:bg-[#FAFBFD]">
                          <td className="px-3 py-2 text-[10px] font-semibold text-[#C5D0DC]">{i + 1}</td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2 font-semibold text-[#173454]">{lead.name || "—"}</td>
                          <td className="max-w-[140px] truncate border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.email || "—"}</td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.mobile_without_country_code || "—"}</td>
                          <td className="max-w-[120px] truncate border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.company || "—"}</td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.city || "—"}</td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.lead_owner || "—"}</td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.data_source || "—"}</td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2"><StatusBadge status={lead.crm_status} /></td>
                          <td className="border-l border-[#F0F4F8] px-3 py-2 text-[#526987]">{lead.created_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Needs-review leads preview */}
          {importResult.reviewLeads.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-600">
                Needs review — {importResult.reviewLeads.length} (will appear in "Needs review" tab)
              </p>
              <div className="overflow-auto rounded-lg border border-amber-200 bg-amber-50" style={{ maxHeight: "160px" }}>
                <table className="w-full min-w-max border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-amber-200 bg-amber-100">
                      {["#", "Name", "Issue"].map((h) => (
                        <th key={h} className="sticky top-0 bg-amber-100 px-3 py-2 text-left font-semibold text-amber-800">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100">
                    {importResult.reviewLeads.map((lead, i) => (
                      <tr key={lead.id} className="hover:bg-amber-100/60">
                        <td className="px-3 py-2 font-semibold text-amber-700">{i + 1}</td>
                        <td className="px-3 py-2 text-amber-800">{lead.name || <span className="italic text-amber-400">unnamed</span>}</td>
                        <td className="px-3 py-2 text-amber-700">{lead.issues.join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-[#526987] transition hover:bg-[#F3F6FA]">Close</button>
            <button type="button" onClick={finish} className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA]">
              <Check className="h-4 w-4" />
              Add {importResult.imported + importResult.needsReview} leads to list
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

// ─── Lead Detail Drawer ───────────────────────────────────────────────────────

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#91A3BB]" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-[#8EA0B8]">{label}</p>
        <p className="mt-1 break-words text-sm text-[#06142B]">{value || "-"}</p>
      </div>
    </div>
  );
}

function LeadDetailDrawer({ lead, onClose, onUpdate }: {
  lead: Lead; onClose: () => void; onUpdate: (lead: Lead) => void;
}) {
  const [tab, setTab] = useState<"details" | "activity" | "tasks" | "followup" | "edit">("details");
  const [editForm, setEditForm] = useState<Lead>(lead);
  const [newActivity, setNewActivity] = useState("");
  const [newTask, setNewTask] = useState("");
  const [newTaskDate, setNewTaskDate] = useState("");
  const [newFollowupDate, setNewFollowupDate] = useState("");
  const [newFollowupNote, setNewFollowupNote] = useState("");

  const set = <K extends keyof Lead>(key: K) => (val: Lead[K]) => setEditForm((c) => ({ ...c, [key]: val }));

  const addActivity = () => {
    if (!newActivity.trim()) return;
    onUpdate({ ...lead, activity: [{ id: Date.now(), note: newActivity.trim(), at: new Date().toISOString().slice(0, 16).replace("T", " ") }, ...lead.activity] });
    setNewActivity("");
  };

  const addTask = () => {
    if (!newTask.trim()) return;
    onUpdate({ ...lead, tasks: [...lead.tasks, { id: Date.now(), title: newTask.trim(), due: newTaskDate || new Date().toISOString().slice(0, 10), done: false }] });
    setNewTask(""); setNewTaskDate("");
  };

  const toggleTask = (id: number) => onUpdate({ ...lead, tasks: lead.tasks.map((t) => t.id === id ? { ...t, done: !t.done } : t) });

  const addFollowup = () => {
    if (!newFollowupDate) return;
    onUpdate({ ...lead, followups: [...lead.followups, { id: Date.now(), date: newFollowupDate, note: newFollowupNote.trim() }] });
    setNewFollowupDate(""); setNewFollowupNote("");
  };

  const saveEdit = () => {
    const issues = validateLead(editForm);
    onUpdate({ ...editForm, issues, needsReview: issues.length > 0 });
    setTab("details");
  };

  const tabs: { key: typeof tab; label: string; icon: LucideIcon }[] = [
    { key: "details",  label: "Lead details", icon: Target },
    { key: "activity", label: "Activity",     icon: MessageSquare },
    { key: "tasks",    label: "Tasks",        icon: ListChecks },
    { key: "followup", label: "Follow-up",    icon: CalendarClock },
    { key: "edit",     label: "Edit lead",    icon: Edit3 },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-[#0F172A]/35" onMouseDown={onClose}>
      <aside className="ml-auto flex h-full w-full max-w-[560px] flex-col bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E7EDF5] px-6 py-4">
          <div className="flex items-start gap-3">
            <Avatar name={lead.name} />
            <div>
              <h2 className="text-base font-bold text-[#06142B]">{lead.name}</h2>
              <p className="mt-1 text-xs font-medium text-[#8EA0B8]">{lead.id} . Created {lead.created_at}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={lead.crm_status} />
            <button type="button" onClick={onClose} className="rounded-md p-1 text-[#8EA0B8] transition hover:bg-[#F3F6FA] hover:text-[#173454]" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#E7EDF5] px-6">
          {tabs.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)}
              className={`flex h-12 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition ${
                tab === t.key ? "border-[#4F46E5] text-[#4F46E5]" : "border-transparent text-[#526987] hover:text-[#173454]"
              }`}>
              <t.icon className="h-4 w-4" />{t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {tab === "details" && (
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <DetailRow icon={Mail} label="Email" value={lead.email} />
              <DetailRow icon={Phone} label="Mobile" value={lead.mobile_without_country_code ? `${lead.country_code} ${lead.mobile_without_country_code}` : ""} />
              <DetailRow icon={Building2} label="Company" value={lead.company} />
              <DetailRow icon={User} label="Lead owner" value={lead.lead_owner} />
              <DetailRow icon={MapPin} label="Location" value={[lead.city, lead.state, lead.country].filter(Boolean).join(", ")} />
              <DetailRow icon={Target} label="Source" value={lead.data_source} />
              <DetailRow icon={Clock} label="Possession time" value={lead.possession_time} />
              <DetailRow icon={Calendar} label="Created" value={lead.created_at} />
              <div className="sm:col-span-2"><DetailRow icon={StickyNote} label="Notes" value={lead.crm_note} /></div>
              <div className="sm:col-span-2"><DetailRow icon={FileText} label="Description" value={lead.description} /></div>
              {lead.needsReview && (
                <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Needs review: {lead.issues.join(", ")}
                </div>
              )}
            </div>
          )}

          {tab === "activity" && (
            <div>
              <div className="mb-4 flex gap-2">
                <input value={newActivity} onChange={(e) => setNewActivity(e.target.value)} placeholder="Log a call, meeting, or note..."
                  className="h-10 flex-1 rounded-lg border border-[#DCE4F0] px-3 text-sm outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
                <button type="button" onClick={addActivity} className="rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white transition hover:bg-[#4338CA]">Log</button>
              </div>
              {lead.activity.length ? (
                <div className="space-y-3">
                  {lead.activity.map((a) => (
                    <div key={a.id} className="border-l-2 border-[#C7D2FE] pl-3">
                      <p className="text-sm text-[#173454]">{a.note}</p>
                      <p className="mt-1 text-[11px] text-[#8EA0B8]">{a.at}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="py-10 text-center text-sm text-[#8EA0B8]">No activity logged yet.</p>}
            </div>
          )}

          {tab === "tasks" && (
            <div>
              <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_150px_auto]">
                <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="New task..."
                  className="h-10 rounded-lg border border-[#DCE4F0] px-3 text-sm outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
                <input type="date" value={newTaskDate} onChange={(e) => setNewTaskDate(e.target.value)}
                  className="h-10 rounded-lg border border-[#DCE4F0] px-3 text-sm outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
                <button type="button" onClick={addTask} className="rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white transition hover:bg-[#4338CA]">Add</button>
              </div>
              {lead.tasks.length ? (
                <div className="space-y-2">
                  {lead.tasks.map((t) => (
                    <label key={t.id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#EEF2F7] px-3 py-2.5">
                      <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} />
                      <span className={`flex-1 text-sm ${t.done ? "text-[#8EA0B8] line-through" : "text-[#173454]"}`}>{t.title}</span>
                      <span className="text-xs text-[#8EA0B8]">{t.due}</span>
                    </label>
                  ))}
                </div>
              ) : <p className="py-10 text-center text-sm text-[#8EA0B8]">No tasks yet.</p>}
            </div>
          )}

          {tab === "followup" && (
            <div>
              <div className="mb-4 grid gap-2 sm:grid-cols-[150px_1fr_auto]">
                <input type="date" value={newFollowupDate} onChange={(e) => setNewFollowupDate(e.target.value)}
                  className="h-10 rounded-lg border border-[#DCE4F0] px-3 text-sm outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
                <input value={newFollowupNote} onChange={(e) => setNewFollowupNote(e.target.value)} placeholder="Follow-up note..."
                  className="h-10 rounded-lg border border-[#DCE4F0] px-3 text-sm outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
                <button type="button" onClick={addFollowup} className="rounded-lg bg-[#4F46E5] px-4 text-sm font-semibold text-white transition hover:bg-[#4338CA]">Schedule</button>
              </div>
              {lead.followups.length ? (
                <div className="space-y-2">
                  {lead.followups.map((f) => (
                    <div key={f.id} className="flex items-center gap-3 rounded-lg border border-[#EEF2F7] px-3 py-2.5">
                      <CalendarClock className="h-4 w-4 text-[#4F46E5]" />
                      <span className="w-24 text-sm font-semibold text-[#173454]">{f.date}</span>
                      <span className="text-sm text-[#526987]">{f.note || "-"}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="py-10 text-center text-sm text-[#8EA0B8]">No follow-ups scheduled.</p>}
            </div>
          )}

          {tab === "edit" && (
            <div>
              <div className="grid gap-x-4 sm:grid-cols-2">
                <TextField label="Lead name" value={editForm.name} onChange={set("name")} required />
                <TextField label="Company" value={editForm.company} onChange={set("company")} />
                <TextField label="Email" value={editForm.email} onChange={set("email")} />
                <TextField label="Mobile" value={editForm.mobile_without_country_code} onChange={set("mobile_without_country_code")} />
                <TextField label="City" value={editForm.city} onChange={set("city")} />
                <TextField label="State" value={editForm.state} onChange={set("state")} />
                <TextField label="Lead owner" value={editForm.lead_owner} onChange={set("lead_owner")} mode="select" options={OWNERS} />
                <TextField label="Status" value={editForm.crm_status} onChange={(v) => set("crm_status")(toStatus(v))} mode="select" options={STATUSES} />
                <TextField label="Source" value={editForm.data_source} onChange={set("data_source")} mode="select" options={SOURCES} />
                <TextField label="Possession time" value={editForm.possession_time} onChange={set("possession_time")} />
                <div className="sm:col-span-2"><TextField label="Notes" value={editForm.crm_note} onChange={set("crm_note")} mode="textarea" /></div>
                <div className="sm:col-span-2"><TextField label="Description" value={editForm.description} onChange={set("description")} mode="textarea" /></div>
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setTab("details")} className="rounded-lg px-4 py-2 text-sm font-semibold text-[#526987] transition hover:bg-[#F3F6FA]">Cancel</button>
                <button type="button" onClick={saveEdit} className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4338CA]">Save changes</button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function RealEstateLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>(INITIAL_LEADS);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "review">("all");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "All">("All");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [addMode, setAddMode] = useState<"quick" | "full" | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [recentlyImportedIds, setRecentlyImportedIds] = useState<Set<string>>(new Set());
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [changeOwnerLead, setChangeOwnerLead] = useState<Lead | null>(null);
  const [changeStageLead, setChangeStageLead] = useState<Lead | null>(null);

  // Virtualized table ref + virtualizer
  const tableBodyRef = useRef<HTMLDivElement>(null);

  const reviewLeads = useMemo(() => leads.filter((l) => l.needsReview), [leads]);
  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = filter === "review" ? reviewLeads : leads.filter((l) => !l.needsReview);
    if (statusFilter !== "All") list = list.filter((l) => l.crm_status === statusFilter);
    if (query) list = list.filter((l) =>
      [l.name, l.email, l.company, l.mobile_without_country_code, l.city, l.data_source].join(" ").toLowerCase().includes(query)
    );
    return list;
  }, [filter, leads, reviewLeads, search, statusFilter]);

  const rowVirtualizer = useVirtualizer({
    count: filteredLeads.length,
    getScrollElement: () => tableBodyRef.current,
    estimateSize: useCallback(() => 44, []),
    overscan: 10,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  const updateLead = (updated: Lead) => {
    setLeads((cur) => cur.map((l) => l.id === updated.id ? updated : l));
    setSelectedLead(updated);
  };

  const deleteLead = (id: string) => {
    setLeads((cur) => cur.filter((l) => l.id !== id));
    if (selectedLead?.id === id) setSelectedLead(null);
    setToast("Lead deleted.");
    window.setTimeout(() => setToast(null), 4000);
  };

  const addLead = (lead: Lead) => {
    setLeads((cur) => [lead, ...cur]);
    setAddMode(null);
    setToast(`${lead.name} added.`);
    window.setTimeout(() => setToast(null), 4000);
  };

  const completeImport = (importedLeads: Lead[]) => {
    setLeads((cur) => [...importedLeads, ...cur]);
    const ids = new Set(importedLeads.map((l) => l.id));
    setRecentlyImportedIds(ids);
    window.setTimeout(() => setRecentlyImportedIds(new Set()), 30_000);
    setShowImport(false);
    setToast(`Imported ${importedLeads.length} lead${importedLeads.length !== 1 ? "s" : ""}.`);
    window.setTimeout(() => setToast(null), 6000);
  };

  // ── Dropdown portal: track button position so menu renders fixed over everything ──
  const menuButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [spotlightRow, setSpotlightRow] = useState<{ id: string; x: number; y: number } | null>(null);

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (activeMenuId === id) {
      setActiveMenuId(null);
      setMenuPos(null);
      return;
    }
    const btn = menuButtonRefs.current[id];
    if (btn) {
      const r = btn.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 4, left: r.left });
    }
    setActiveMenuId(id);
  };

  const closeMenu = () => { setActiveMenuId(null); setMenuPos(null); };

  const activeLead = activeMenuId ? filteredLeads.find((l) => l.id === activeMenuId) ?? null : null;

  return (
    <div
      className="flex h-full flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-[#06142B] dark:text-[#E2E8F0]"
      onClick={() => { closeMenu(); setShowAddMenu(false); }}
    >
      {/* ── Page header + filters ── */}
      <div className="shrink-0 px-6 pt-5 pb-3">

        {/* header row */}
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-[18px] font-bold tracking-tight text-[#06142B] dark:text-[#F1F5F9]">Leads</h1>
            <p className="mt-0.5 text-xs text-[#526987] dark:text-[#64748B]">
              {leads.filter((l) => !l.needsReview).length} active leads
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ToolbarButton icon={Upload} label="Import" onClick={() => setShowImport(true)} />
            <ToolbarButton icon={Download} label="Export" onClick={() => downloadLeadsCsv("leads_export.csv", filteredLeads)} />
            <div className="relative">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setShowAddMenu((c) => !c); }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4338CA]"
              >
                <Plus className="h-4 w-4" />
                Add lead
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {showAddMenu && (
                <div
                  className="absolute right-0 z-30 mt-1.5 w-52 overflow-hidden rounded-xl border border-[#DCE4F0] bg-white shadow-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button type="button" onClick={() => { setAddMode("quick"); setShowAddMenu(false); }} className="block w-full px-4 py-2.5 text-left transition hover:bg-[#F8FAFC]">
                    <span className="block text-sm font-semibold text-[#06142B]">Quick add</span>
                    <span className="text-xs text-[#8EA0B8]">Name, phone, email only</span>
                  </button>
                  <button type="button" onClick={() => { setAddMode("full"); setShowAddMenu(false); }} className="block w-full border-t border-[#EEF2F7] px-4 py-2.5 text-left transition hover:bg-[#F8FAFC]">
                    <span className="block text-sm font-semibold text-[#06142B]">Add with full details</span>
                    <span className="text-xs text-[#8EA0B8]">Complete CRM profile</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Review banner */}
        {reviewLeads.length > 0 && filter !== "review" && (
          <button type="button" onClick={() => setFilter("review")}
            className="mb-3 flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-left text-sm font-semibold text-amber-800 transition hover:bg-amber-100">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {reviewLeads.length} leads need review. Click to clean imported rows.
          </button>
        )}

        {/* Toast */}
        {toast && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toast}
          </div>
        )}

        {/* Filters bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-[#EEF2F7] p-1">
            {(["all", "review"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                  filter === f ? "bg-white text-[#06142B] shadow-sm" : "text-[#526987] hover:text-[#173454]"
                }`}>
                {f === "all" ? "All leads" : (
                  <>Needs review{reviewLeads.length > 0 && (
                    <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">{reviewLeads.length}</span>
                  )}</>
                )}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#91A3BB]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone, company..."
              className="h-9 w-72 rounded-lg border border-[#DCE4F0] bg-white pl-9 pr-3 text-sm text-[#06142B] outline-none transition placeholder:text-[#91A3BB] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15" />
          </div>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as LeadStatus | "All")}
            className="h-9 w-28 rounded-lg border border-[#DCE4F0] bg-white px-3 text-sm text-[#06142B] outline-none transition focus:border-[#4F46E5]">
            <option>All</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

      </div>

      {/* ── Leads table ── */}
      <div className="flex flex-1 flex-col overflow-hidden px-6 pb-4">
        <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[#DCE4F0] dark:border-[#1E293B] bg-white dark:bg-[#0F1929]">
          <div ref={tableBodyRef} className="flex-1 overflow-auto">
            <table className="w-full border-collapse text-sm" style={{ tableLayout: "fixed" }}>
              <colgroup>
                <col style={{ width: "200px" }} />
                <col style={{ width: "200px" }} />
                <col style={{ width: "44px" }} />
                <col style={{ width: "150px" }} />
                <col style={{ width: "130px" }} />
                <col style={{ width: "130px" }} />
                <col style={{ width: "110px" }} />
                <col style={{ width: "110px" }} />
              </colgroup>
              <thead className="sticky top-0 z-20">
                <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#131E2E] text-left text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#475569]">
                  <th className="px-4 py-2.5">Lead</th>
                  <th className="px-4 py-2.5">Contact</th>
                  <th className="px-3 py-2.5"></th>
                  <th className="px-4 py-2.5">Company</th>
                  <th className="px-4 py-2.5">Owner</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Created</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#94A3B8] dark:text-[#475569]">
                      {filter === "review" ? "No leads need review right now." : "No leads match your filters."}
                    </td>
                  </tr>
                ) : virtualItems.map((virtualRow) => {
                  const lead = filteredLeads[virtualRow.index];
                  return (
                    <tr
                      key={lead.id}
                      data-index={virtualRow.index}
                      ref={rowVirtualizer.measureElement}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setSpotlightRow({ id: lead.id, x: e.clientX - rect.left, y: e.clientY - rect.top });
                      }}
                      onMouseLeave={() => setSpotlightRow(null)}
                      className={`border-b border-[#F1F5F9] dark:border-[#1E293B] transition-colors ${recentlyImportedIds.has(lead.id) ? "bg-[#F7F5FF] dark:bg-[#1A1642]" : "bg-white dark:bg-[#0F1929]"}`}
                      style={
                        spotlightRow?.id === lead.id
                          ? {
                              background: recentlyImportedIds.has(lead.id)
                                ? `radial-gradient(400px circle at ${spotlightRow.x}px ${spotlightRow.y}px, rgba(99,102,241,0.10) 0%, rgba(247,245,255,0.6) 60%, #F7F5FF 100%)`
                                : `radial-gradient(400px circle at ${spotlightRow.x}px ${spotlightRow.y}px, rgba(99,102,241,0.08) 0%, rgba(248,250,252,0.5) 60%, #fff 100%)`,
                            }
                          : undefined
                      }
                    >
                      {/* Lead */}
                      <td className="cursor-pointer px-4 py-2.5 overflow-hidden" onClick={() => setSelectedLead(lead)}>
                        <div className="flex items-center gap-2.5">
                          <div className="relative shrink-0">
                            <Avatar name={lead.name || "Unknown"} />
                            {recentlyImportedIds.has(lead.id) && (
                              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-white bg-[#4F46E5]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{lead.name || "Unnamed lead"}</p>
                            <p className="text-[11px] text-[#94A3B8]">{lead.id}</p>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="cursor-pointer px-4 py-2.5 overflow-hidden" onClick={() => setSelectedLead(lead)}>
                        <p className="truncate text-[13px] text-[#334155] dark:text-[#CBD5E1]">{lead.email || "—"}</p>
                        <p className="text-[11px] text-[#94A3B8]">
                          {lead.mobile_without_country_code ? `${lead.country_code} ${lead.mobile_without_country_code}` : "—"}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          ref={(el) => { menuButtonRefs.current[lead.id] = el; }}
                          type="button"
                          aria-label="Row actions"
                          onClick={(e) => openMenu(e, lead.id)}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#94A3B8] transition hover:bg-[#EEF2F7] dark:hover:bg-[#1E293B] hover:text-[#334155] dark:hover:text-[#E2E8F0]"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>
                      </td>

                      <td className="cursor-pointer px-4 py-2.5 truncate text-[13px] text-[#334155] dark:text-[#94A3B8]" onClick={() => setSelectedLead(lead)}>{lead.company || "—"}</td>
                      <td className="cursor-pointer px-4 py-2.5 truncate text-[13px] text-[#334155] dark:text-[#94A3B8]" onClick={() => setSelectedLead(lead)}>{lead.lead_owner}</td>
                      <td className="cursor-pointer px-4 py-2.5 truncate text-[13px] text-[#334155] dark:text-[#94A3B8]" onClick={() => setSelectedLead(lead)}>{lead.data_source}</td>
                      <td className="cursor-pointer px-4 py-2.5" onClick={() => setSelectedLead(lead)}><StatusBadge status={lead.crm_status} /></td>
                      <td className="cursor-pointer px-4 py-2.5 truncate text-[13px] text-[#64748B] dark:text-[#475569]" onClick={() => setSelectedLead(lead)}>{lead.created_at}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Row count footer */}
          <div className="shrink-0 border-t border-[#E2E8F0] dark:border-[#1E293B] px-4 py-2 text-xs text-[#94A3B8] dark:text-[#475569]">
            {filteredLeads.length} lead{filteredLeads.length !== 1 ? "s" : ""}
            {filteredLeads.length !== leads.length && ` (filtered from ${leads.length})`}
          </div>
        </div>

      </div>

      {/* ── Fixed-position actions dropdown (portal) ── */}
      {activeMenuId && activeLead && menuPos && (
        <div
          className="fixed z-[9999] w-48 overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#131E2E] py-1 shadow-xl"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => { setSelectedLead(activeLead); closeMenu(); }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#334155] dark:text-[#CBD5E1] transition hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            <Eye className="h-3.5 w-3.5 text-[#94A3B8]" />
            View
          </button>
          <button
            type="button"
            onClick={() => { setSelectedLead(activeLead); closeMenu(); }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#334155] dark:text-[#CBD5E1] transition hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            <Edit3 className="h-3.5 w-3.5 text-[#94A3B8]" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => { setChangeOwnerLead(activeLead); closeMenu(); }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#334155] dark:text-[#CBD5E1] transition hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            <UserCog className="h-3.5 w-3.5 text-[#94A3B8]" />
            Change lead owner
          </button>
          <button
            type="button"
            onClick={() => { setChangeStageLead(activeLead); closeMenu(); }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#334155] dark:text-[#CBD5E1] transition hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            <Target className="h-3.5 w-3.5 text-[#94A3B8]" />
            Change lead stage
          </button>
          <div className="my-0.5 border-t border-[#F1F5F9] dark:border-[#1E293B]" />
          <button
            type="button"
            onClick={() => { deleteLead(activeLead.id); closeMenu(); }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-[13px] text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}

      {/* Change Lead Owner modal */}
      {changeOwnerLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4" onClick={() => setChangeOwnerLead(null)}>
          <div className="w-full max-w-xs rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#E7EDF5] px-4 py-3">
              <h3 className="text-sm font-bold text-[#06142B]">Change lead owner</h3>
              <button type="button" onClick={() => setChangeOwnerLead(null)} className="rounded p-1 text-[#8EA0B8] hover:bg-[#F3F6FA]"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-3 space-y-0.5">
              {OWNERS.map((owner) => (
                <button
                  key={owner}
                  type="button"
                  onClick={() => {
                    updateLead({ ...changeOwnerLead, lead_owner: owner });
                    setChangeOwnerLead(null);
                    setToast(`Owner changed to ${owner}.`);
                    window.setTimeout(() => setToast(null), 3000);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition hover:bg-[#F8FAFC] ${changeOwnerLead.lead_owner === owner ? "bg-[#EEF2FF] font-semibold text-[#4F46E5]" : "font-medium text-[#334155]"}`}
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4F46E5]/10 text-[10px] font-bold text-[#4F46E5]">
                    {owner.split(" ").map((p) => p[0]).join("")}
                  </div>
                  {owner}
                  {changeOwnerLead.lead_owner === owner && <Check className="ml-auto h-3.5 w-3.5 text-[#4F46E5]" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Change Lead Stage modal */}
      {changeStageLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4" onClick={() => setChangeStageLead(null)}>
          <div className="w-full max-w-xs rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#E7EDF5] px-4 py-3">
              <h3 className="text-sm font-bold text-[#06142B]">Change lead stage</h3>
              <button type="button" onClick={() => setChangeStageLead(null)} className="rounded p-1 text-[#8EA0B8] hover:bg-[#F3F6FA]"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-3 space-y-0.5">
              {STATUSES.map((status) => {
                const s = STATUS_STYLES[status];
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      updateLead({ ...changeStageLead, crm_status: status });
                      setChangeStageLead(null);
                      setToast(`Stage changed to ${status}.`);
                      window.setTimeout(() => setToast(null), 3000);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition hover:bg-[#F8FAFC] ${changeStageLead.crm_status === status ? "bg-[#F8FAFC]" : ""}`}
                  >
                    <span
                      className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none"
                      style={{ backgroundColor: s.bg, color: s.text }}
                    >
                      {status}
                    </span>
                    {changeStageLead.crm_status === status && <Check className="ml-auto h-3.5 w-3.5 text-[#4F46E5]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Drawers / Modals */}
      {selectedLead && (
        <LeadDetailDrawer lead={selectedLead} onClose={() => setSelectedLead(null)} onUpdate={updateLead} />
      )}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onComplete={(leads) => completeImport(leads)}
        />
      )}
      {addMode === "quick" && (
        <QuickAddModal onClose={() => setAddMode(null)} onSave={addLead} />
      )}
      {addMode === "full" && (
        <AddLeadDrawer mode="full" onClose={() => setAddMode(null)} onSave={addLead} />
      )}
    </div>
  );
}
