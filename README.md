# CareAccess P47

An offline-capable rural public healthcare coordination platform connecting **Village Sub-Centres**, **Primary Health Centres (PHCs)**, and **District Hospitals** with explainable clinical triage, assisted teleconsultation, live pharmacy stock checks, ABDM/HL7-FHIR-aligned records, referral tracking, and low-stock alert notifications.

Built for **Problem Statement [P47]** (MedTech & Public Health Infrastructure) by **Team 4**.

- **Live Demo:** https://ais-pre-6kc4x7amxvjmiqwl3rqjc7-1048110434147.asia-southeast1.run.app
- **Repository:** https://github.com/maytas9/careaccess-p47

---

## Features

### Triage & Frontline Care
- **Explainable Rule-Based Triage Engine**: Stratifies patients into **Urgent**, **Priority**, or **Routine** with a numeric severity score (`0–10`) and triggered clinical rationale across BP, HR, SpO2, temperature, RBS, risk category, and red-flag symptoms. Urgent cases automatically create a District Hospital Emergency referral with 108 ambulance standby.
- **Interactive Landing Page Triage Lab**: Test the live `POST /api/triage/preview` scoring engine directly from `/` alongside the rural care continuum overview and Team 4 directory.
- **Clinical Rules & Quick Protocol Templates**: Transparent view of every triage threshold and rationale, plus one-click SOAP/Rx/Lab protocol templates inside the consultation drawer.
- **Role-Based Workspaces**:
  - **PHC Doctor Command Hub**: Flat tabular KPI strip, rural care corridor map with Sub-Centre filtering, triage queue, referral pipeline, follow-ups, pharmacy/lab inventory, clinical rules, and quality/audit analytics.
  - **ASHA / ANM Field Mode**: Touch-friendly interface for village intake, voice dictation, offline queue inspection, 1-tap 108 SOS escalation (with District Hospital ambulance standby card), and high-risk home-visit checklists.

### Consultation, Live Rx & Interoperability
- **Assisted Teleconsultation Drawer**: Structured vitals strip, explainable triage summary, simulated Lead II ECG rhythm canvas, SOAP notes editor, and lazy-loaded low-bandwidth Jitsi video room tab.
- **Live Rx ↔ Pharmacy Stock Check**: As a clinician types prescriptions or diagnostics ordered (or applies a protocol template), `POST /api/inventory/match` checks PHC stock and expiry in real time, flagging low-stock or expiring-soon items with a **one-click Restock to 90%** action right inside the drawer.
- **Upgraded Printable ABDM QR Prescription Slip**: Generates a scannable ABDM QR slip featuring triage priority and score, triggered clinical rationale, allergies, prescription/labs, next pending follow-up date (auto-pulled from scheduled visits), and signing physician.
- **HL7-FHIR Export & CSV Reporting**: One-click ABDM/HL7-FHIR R4-Lite JSON bundle export per patient and downloadable clinic CSV export (`GET /api/export/csv`).

### Pharmacy & Clinical Alert Notifications
- **In-App Notification Center**: Slide-over alerts drawer triggered by the header bell badge, tracking **low-stock items**, **upcoming expiries** (within 4 months), and **urgent clinical alerts**, with category filters and per-alert or bulk acknowledgement.
- **Inline Banners & Browser Notifications**: Contextual low-stock strips appear inside the Queue and Pharmacy views, paired with opt-in **Browser `Notification` API** alerts when stock drops below reorder thresholds or urgent cases arrive.
- **Reorder Digest & Bulk Restock**: Dispatch reorder reminders to the district drug store (`POST /api/alerts/digest`) and replenish all low-stock items in one click (`POST /api/inventory/restock-all`).

### Analytics, Localization & Offline Resilience
- **Quality & Trend Visualizations**: SLA progress rings, a live **7-day consult volume & urgent escalation** bar chart, **registered risk cohort** breakdowns, Sub-Centre case load, and a timestamped clinical audit trail.
- **Background Auto-Refresh & Manual Refresh**: Silently polls `GET /api/dashboard` every 15 seconds while visible and online (paused during offline mode or while drawers/modals are open), plus a manual refresh button in the header.
- **Complete Multilingual Support (`EN / हिन्दी / ಕನ್ನಡ`)**: Translates workspace headings, KPIs, filter tabs, queue headers, buttons, ASHA desk labels, live Rx stock checks, alerts drawer, and empty states, persisting language preference in `localStorage`.
- **Offline-First Queue & PWA**: Includes a service worker (`/sw.js`, cache `careaccess-p47-v5`), web app manifest (`/manifest.json`), and local queue (`localStorage`) that batches and syncs pending records via `POST /api/sync`.
- **Animated UI & Soft Smooth Scroll**: Features a floating auto-cycling 4-stage Care Loop preview reel, traveling SVG corridor signal animations, Ken Burns photography motion, a top scroll progress bar, staggered scroll-reveal transitions, spring drawer/modal motion, and animated chart bars (with full `prefers-reduced-motion` support).
- **Editorial & Empty-State Visuals**: Documentary rural healthcare imagery across the landing page and ASHA SOS card, plus a clean clinic illustration for empty states across Queue, Referrals, Follow-Ups, and Pharmacy & Labs.
- **Usability Extras**: Light/dark theme parity (synced across landing and dashboard), `Ctrl+K` / `Cmd+K` command palette, quick-fill triage demo presets (Pre-eclampsia, Acute Cardiac, Pediatric Fever), incoming emergency simulation, and one-click baseline reset.

---

## Project Structure

```text
.
├── server.js               # Express server, API routes, triage & stock-match engines, static & PWA serving
├── db.js                   # In-memory data store and baseline seed data
├── package.json            # Scripts and dependencies (Express, ESM)
├── metadata.json           # App metadata
├── .env.example            # Environment variable template (PORT)
├── src/
│   └── assets/images/      # Generated editorial photography & empty-state illustration
├── templates/
│   ├── landing.html        # Public overview, live triage lab, continuum banner, team directory
│   └── dashboard.html      # PHC Command Hub, ASHA Field Mode, alerts drawer & modals
└── static/
    ├── css/style.css       # Semantic theme variables, animations, print Rx styles
    ├── js/app.js           # Dashboard logic, live Rx check, charts, offline sync, ECG, QR Rx, full i18n
    ├── manifest.json       # PWA manifest
    └── sw.js               # Service worker (network-first API, cache fallback for UI shell)
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (tested with Node.js 22)
- **npm**

### Install & Run

```bash
npm install
npm run dev
```

The server starts on `http://0.0.0.0:3000` (or the port specified in `PORT`).

| Route | Description |
| --- | --- |
| `/` | Landing page with interactive Triage Lab |
| `/dashboard` | Live PHC Command Hub & ASHA Field Mode |
| `/manifest.json` | Web app manifest |
| `/sw.js` | Service worker |

### Scripts

| Command | Action |
| --- | --- |
| `npm run dev` | Start the Express server (`node server.js`) |
| `npm start` | Start the Express server (`node server.js`) |
| `npm run build` | Syntax check `server.js` and `db.js` |
| `npm run lint` | Syntax check `server.js`, `db.js`, and `static/js/app.js` |

### Configuration

Copy `.env.example` if you want to customize environment variables:

```env
PORT=3000
```

---

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check (`{ status: "ok", service: "CareAccess-P47" }`) |
| `GET` | `/api/rules` | Deterministic triage rules and quick consultation protocol templates |
| `GET` | `/api/dashboard` | KPIs, quality rings, `trends_7d`, `cohort_breakdown`, queue, referrals, inventory, follow-ups, patients, alerts, and audit logs |
| `GET` | `/api/export/csv` | Download clinic queue and visit summary as CSV |
| `POST` | `/api/triage/preview` | Live triage priority, score, and rationale preview without saving |
| `POST` | `/api/triage` | Log a new online triage entry and auto-compute priority/referrals |
| `POST` | `/api/sync` | Batch-sync offline triage entries (`{ items: [...] }`) |
| `GET` | `/api/patients/:patientId/record` | Longitudinal EHR, visits, referrals, follow-ups, and ABDM/HL7-FHIR JSON bundle |
| `PATCH` | `/api/visits/:visitId` | Update visit `status`, `diagnosis`, `prescription`, `diagnostics_ordered`, `soap_notes`, or `signed_by` |
| `POST` | `/api/referrals` | Create a new manual referral (with optional 108 ambulance dispatch) |
| `POST` | `/api/referrals/:refId/advance` | Advance a referral to the next stage (1–4) |
| `POST` | `/api/sos` | Trigger 108 ambulance dispatch and escalate patient to District Hospital Emergency |
| `POST` | `/api/inventory/match` | Match prescription & diagnostics text against live pharmacy/lab stock and expiry |
| `POST` | `/api/inventory` | Add a new medicine or diagnostic item to the stock register |
| `PATCH` | `/api/inventory/:itemId` | Adjust stock percentage and units (`{ delta }`) and trigger low-stock alerts |
| `POST` | `/api/inventory/:itemId/restock` | Restock a single item to 90% and clear its alert |
| `POST` | `/api/inventory/restock-all` | Restock all items below reorder threshold to 90% |
| `POST` | `/api/followups` | Schedule a new high-risk follow-up visit |
| `POST` | `/api/followups/:fid/toggle` | Toggle completion status of a follow-up visit |
| `GET` | `/api/alerts` | Fetch active low-stock, expiry, and clinical alerts |
| `POST` | `/api/alerts/:alertId/acknowledge` | Acknowledge a single alert |
| `POST` | `/api/alerts/acknowledge-all` | Acknowledge all active alerts |
| `POST` | `/api/alerts/digest` | Dispatch a reorder reminder digest for low-stock items |
| `GET` | `/api/audit` | Retrieve the latest audit log entries |
| `POST` | `/api/demo/reset` | Reset the in-memory dataset back to its clean baseline |

---

## Data Persistence Note

The current server uses an **in-memory data store** (`db.js`) pre-seeded with rural Sub-Centre and PHC sample data. Changes persist while the server process is running and reset on restart (or manually via `POST /api/demo/reset`).

---

## Team 4

- **Satyam Kumar Thakur** — Team Leader
- **Trisha Naik** — Developer
- **Sai Meghana** — Developer
- **Rithika** — Developer
- **Sanmitha I K** — Developer
- **Mallikarjun K** — Developer
