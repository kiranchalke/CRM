# GrowEasy CRM — CSV Importer

AI-powered lead import pipeline built with **Next.js 16** (frontend) and **Express + TypeScript** (backend). Upload a CSV or Excel file, let Gemini AI map your columns to CRM fields, review any issues, and import thousands of leads in seconds.

---

## Features

| Feature | Status |
|---|---|
| Drag & drop CSV / XLSX upload | ✅ |
| Gemini AI field mapping | ✅ |
| Progress bar during AI batch extraction (SSE) | ✅ |
| Retry mechanism with exponential back-off | ✅ |
| Virtualized table (handles 5 000+ rows smoothly) | ✅ |
| Dark mode | ✅ |
| Rule-based fallback (no API key needed) | ✅ |
| Unit tests — 68 tests, frontend + backend | ✅ |

---

## Table of Contents

- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [Running Tests](#running-tests)
- [API Reference](#api-reference)
  - [Health Check](#1-health-check)
  - [List Leads](#2-list-leads)
  - [AI Field Mapping](#3-ai-field-mapping)
  - [Import Leads](#4-import-leads)
  - [Import Leads with SSE Progress](#5-import-leads-with-sse-progress)
- [Import Flow — End to End](#import-flow--end-to-end)
- [Gemini AI Integration](#gemini-ai-integration)
- [Dark Mode](#dark-mode)
- [Virtualized Table](#virtualized-table)
- [Error Handling](#error-handling)
- [Frontend API Client](#frontend-api-client)

---

## Quick Start

**Prerequisites:** Node.js ≥ 18, a [Google AI Studio](https://aistudio.google.com/) API key (optional — the app works without one using rule-based fallback).

```bash
# 1. Clone and install
git clone <repo-url>
cd <repo>

# Backend (port 4000)
cd backend
npm install
cp .env.example .env          # then fill in GEMINI_API_KEY
npm run dev

# Frontend (port 3000) — open a second terminal
cd frontend
npm install
cp .env.example .env.local    # set NEXT_PUBLIC_API_BASE_URL if needed
npm run dev
```

Open [http://localhost:3000/leads](http://localhost:3000/leads) and click **Import** to try it.

---

## Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── app.ts                        # Express app factory
│   │   ├── server.ts                     # Entry point
│   │   ├── config/
│   │   │   └── env.ts                    # Zod-validated env vars
│   │   ├── modules/
│   │   │   └── leads/
│   │   │       ├── routes.ts             # Route definitions
│   │   │       └── leads.controller.ts   # Request handlers
│   │   ├── services/
│   │   │   ├── ai-mapping.service.ts     # Gemini: header → CRM field
│   │   │   └── ai-extraction.service.ts  # Gemini: rows → records (with progress cb)
│   │   ├── middlewares/
│   │   │   └── error.middleware.ts
│   │   └── __tests__/
│   │       ├── ai-mapping.test.ts        # 17 tests
│   │       └── ai-extraction.test.ts     # 10 tests
│   ├── vitest.config.ts
│   └── .env
│
└── frontend/
    ├── app/
    │   └── leads/page.tsx
    ├── components/
    │   ├── layout/AppShell.tsx           # Dark mode shell
    │   ├── sidebar/Sidebar.tsx
    │   └── header/ThemeToggle.tsx        # Light / dark toggle
    ├── features/
    │   └── leads/components/
    │       └── RealEstateLeadsPage.tsx   # Full leads UI (virtualized table + import modal)
    ├── lib/
    │   ├── api.ts                        # Axios client
    │   ├── csv.ts                        # CSV parse / serialise utilities
    │   ├── lead-validation.ts            # Shared validation helpers
    │   └── __tests__/
    │       ├── csv.test.ts               # 16 tests
    │       └── lead-validation.test.ts   # 25 tests
    └── vitest.config.ts
```

---

## Environment Variables

### Backend — `backend/.env`

```env
PORT=4000
CORS_ORIGIN=http://localhost:3000
GEMINI_API_KEY=                   # Get from https://aistudio.google.com/
GEMINI_MODEL=gemini-1.5-flash
AI_BATCH_SIZE=20                  # Rows per Gemini extraction call
AI_BATCH_CONCURRENCY=2            # Parallel batch calls
AI_MAX_RETRIES=2                  # Retries per failed Gemini call
AI_TIMEOUT_MS=60000
MAX_CSV_FILE_SIZE_MB=10
MAX_CSV_ROWS=5000
```

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | Express server port |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed frontend origin(s) |
| `GEMINI_API_KEY` | *(empty)* | Required for AI — omit to use rule-based fallback |
| `GEMINI_MODEL` | `gemini-1.5-flash` | Gemini model name |
| `AI_BATCH_SIZE` | `20` | Rows per Gemini extraction batch |
| `AI_BATCH_CONCURRENCY` | `2` | Max concurrent batches |
| `AI_MAX_RETRIES` | `2` | Retry attempts per batch on failure |
| `AI_TIMEOUT_MS` | `60000` | Gemini request timeout (ms) |
| `MAX_CSV_FILE_SIZE_MB` | `10` | Upload size limit |
| `MAX_CSV_ROWS` | `5000` | Maximum importable rows |

### Frontend — `frontend/.env.local`

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
```

---

## Running Tests

Tests use [Vitest](https://vitest.dev/) — no browser, no test DB, runs in milliseconds.

```bash
# Backend tests (27 tests)
cd backend
npm test

# Frontend tests (41 tests)
cd frontend
npm test

# Watch mode (re-runs on save)
npm run test:watch
```

**What is tested:**

| Suite | File | Tests |
|---|---|---|
| Rule-based header mapper | `backend/src/__tests__/ai-mapping.test.ts` | 17 |
| Rule-based row extraction | `backend/src/__tests__/ai-extraction.test.ts` | 10 |
| CSV parse / serialise | `frontend/lib/__tests__/csv.test.ts` | 16 |
| Lead field validation | `frontend/lib/__tests__/lead-validation.test.ts` | 25 |

---

## API Reference

All endpoints are mounted under `/api`. The base URL is `http://localhost:4000`.

### 1. Health Check

```
GET /health
```

```json
{
  "status": "ok",
  "service": "groweasy-csv-importer",
  "uptime": 123.45,
  "timestamp": "2026-07-10T10:00:00.000Z"
}
```

---

### 2. List Leads

```
GET /api/leads
```

```json
{
  "leads": [{ "id": "LD-201", "name": "Vikram Anand", "crm_status": "Qualified", ... }],
  "total": 1
}
```

---

### 3. AI Field Mapping

```
POST /api/leads/ai-map
```

Sends column headers + sample values to Gemini; returns a column → CRM field mapping.

**Request**
```json
{
  "headers": ["Name", "Status", "Lead Owner", "Source", "City"],
  "samples": {
    "Name": "Rajesh",
    "Status": "Open",
    "Lead Owner": "Tejas Shinde",
    "Source": "Partner Referral",
    "City": "Pune"
  }
}
```

**Response**
```json
{
  "mapping": {
    "Name":       "name",
    "Status":     "crm_status",
    "Lead Owner": "lead_owner",
    "Source":     "data_source",
    "City":       "city"
  },
  "usedAi": true
}
```

- `usedAi: true` — Gemini was used; `false` — rule-based fallback
- Unrecognised columns get `"unmapped"`

---

### 4. Import Leads

```
POST /api/leads/import
```

Batch-processes raw CSV rows through Gemini and persists structured records.

**Request**
```json
{
  "rows": [{ "Name": "Rajesh", "Status": "Open", "City": "Pune" }],
  "mapping": { "Name": "name", "Status": "crm_status", "City": "city" }
}
```

**Response**
```json
{
  "imported": 1,
  "skipped": 0,
  "usedAi": true,
  "leads": [{ "id": "LD-201", "name": "Rajesh", "crm_status": "New", "city": "Pune", ... }],
  "skippedRecords": []
}
```

---

### 5. Import Leads with SSE Progress

```
POST /api/leads/import-stream
```

Same request body as `/import` but responds with **Server-Sent Events** so the frontend can show a live progress bar during large imports.

**Request** — identical body to `/import`

**Response** — `text/event-stream`, one JSON event per line:

```
data: {"type":"progress","batch":1,"totalBatches":5,"imported":20}

data: {"type":"progress","batch":2,"totalBatches":5,"imported":40}

data: {"type":"done","imported":98,"skipped":2,"usedAi":true,"leads":[...],"skippedRecords":[...]}
```

Event types:

| `type` | When | Extra fields |
|---|---|---|
| `progress` | After each batch completes | `batch`, `totalBatches`, `imported` |
| `done` | All batches finished | `imported`, `skipped`, `usedAi`, `leads`, `skippedRecords` |
| `error` | Unhandled exception | `message` |

The frontend reads this stream via the native `fetch` + `ReadableStream` API and updates a progress bar in real time.

---

## Import Flow — End to End

```
User drops a file
      │
      ▼
┌─────────────────────────────────────────────┐
│  STEP 1 — Upload                            │
│  Drag & drop or click to browse             │
│  Accepts .csv, .xlsx, .xls                  │
│  PapaParse (CSV) / SheetJS (Excel)          │
│  → headers[], rows[]                        │
│                                             │
│  Immediately calls POST /api/leads/ai-map   │
│  Animated plasma canvas while Gemini works  │
└─────────────┬───────────────────────────────┘
              ▼
┌─────────────────────────────────────────────┐
│  STEP 2 — Map Fields                        │
│  Dropdowns pre-filled by Gemini             │
│  Data preview (first 5 rows)                │
│  Badge: "Gemini AI" or "Rule-based"         │
│  User can override any mapping              │
└─────────────┬───────────────────────────────┘
              ▼
┌─────────────────────────────────────────────┐
│  STEP 3 — Review Issues                     │
│  Client-side validation:                    │
│    • name required                          │
│    • email format                           │
│    • phone: 7–12 digits                     │
│  Shows table of problematic rows            │
│  Counts: ready / needs review / total       │
└─────────────┬───────────────────────────────┘
              │  "Confirm import" → SSE stream
              ▼
┌─────────────────────────────────────────────┐
│  STEP 4 — Confirm                           │
│  POST /api/leads/import-stream              │
│  Live progress bar (batch N of M)           │
│  On done: summary + lead preview table      │
│  "Add N leads" → appended to React state    │
│  Recently imported rows highlighted 30s     │
└─────────────────────────────────────────────┘
```

---

## Gemini AI Integration

### Mapping service (`ai-mapping.service.ts`)

1. Receives `headers[]` + `samples{}`
2. Builds a prompt listing all 15 CRM target fields with descriptions and rules
3. Calls `gemini-1.5-flash`; parses and validates the JSON response
4. Falls back to `fallbackMapHeaders()` (regex patterns) if AI is unavailable or fails after `AI_MAX_RETRIES` attempts

### Extraction service (`ai-extraction.service.ts`)

1. Splits rows into batches of `AI_BATCH_SIZE`
2. Sends each batch with the confirmed mapping to Gemini
3. Parses `{ imported, skipped }` from Gemini's JSON response
4. **Retry logic:** up to `AI_MAX_RETRIES` attempts with `500 ms × attempt` exponential back-off
5. **Batch fallback:** if a batch exhausts all retries, it falls back to `extractByMapping()` for that batch — no data is lost
6. **Progress callback:** `aiExtractRecordsWithProgress()` accepts an `onProgress` callback, used by the SSE endpoint to push live updates

### Status normalisation

| Raw value | Normalised |
|---|---|
| `Open`, `open` | `New` |
| `new`, `NEW` | `New` |
| `contacted` | `Contacted` |
| `qualified` | `Qualified` |
| `negotiation`, `negotiating` | `Negotiation` |
| `won` | `Won` |
| `lost` | `Lost` |
| anything else | `New` |

---

## Dark Mode

The app uses `next-themes` with Tailwind CSS `dark:` variants.

- Toggle the theme with the **sun/moon button** in the header
- Preference is persisted in `localStorage`
- The sidebar, table, modals, dropdowns, and all interactive elements respond to the theme
- Default theme is `light`; system preference is not used (avoids flash)

---

## Virtualized Table

The leads table uses [`@tanstack/react-virtual`](https://tanstack.com/virtual) to render only the rows visible in the viewport.

- Only ~15–20 DOM rows exist at any time regardless of total lead count
- Smooth scrolling through 5 000+ rows without jank
- Row height is estimated at 44 px; `measureElement` adjusts for actual sizes
- The old page-based pagination was removed — the full filtered list is scrollable

---

## Error Handling

All backend controllers are wrapped in `asyncHandler`. Errors are forwarded to the global `errorHandler` middleware.

**Error response shape**
```json
{
  "success": false,
  "error": "Human-readable message",
  "code": "ERROR_CODE"
}
```

| Scenario | HTTP status |
|---|---|
| Empty `rows` or missing `mapping` | `400` |
| File too large | `413` |
| Unhandled server error | `500` |

The frontend catches all API errors and shows an inline error banner. The user can fix the issue and retry or go back to a previous step.

---

## Frontend API Client

**`frontend/lib/api.ts`**

```ts
import axios from "axios";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api",
  withCredentials: true,
});
```

The SSE import stream is called via the native `fetch` API (not Axios) so the `ReadableStream` can be consumed incrementally:

```ts
const response = await fetch(`${baseUrl}/leads/import-stream`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ rows, mapping }),
});

const reader = response.body.getReader();
// read progress events until done...
```
