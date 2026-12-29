# CareAccess P47

An offline-capable rural public healthcare coordination platform connecting **Village Sub-Centres**, **Primary Health Centres (PHCs)**, and **District Hospitals** with automated clinical triage, assisted teleconsultation, ABDM/HL7-FHIR-aligned longitudinal records, referral tracking, and pharmacy/lab inventory monitoring.

Built for **Problem Statement [P47]** (MedTech & Public Health Infrastructure) by **Team 4**.

---

## Features

- **Rule-Based Digital Triage Engine**: Stratifies incoming patients into **Urgent**, **Priority**, or **Routine** based on BP, SpO2, temperature, risk category, and red-flag symptoms (e.g., chest tightness, bleeding, blurred vision, severe headache, breathlessness, hypoxia). Urgent cases automatically create a District Hospital Emergency referral with 108 ambulance standby.
- **Role-Based Workspaces**:
  - **PHC Doctor Command Hub**: Live rural care network SVG map with Sub-Centre filtering, triage queue, referral pipeline, follow-ups, medicine/diagnostic stock, and facility quality & SLA scorecard.
  - **ASHA / ANM Field Mode**: Simplified touch-friendly interface for village intake, voice dictation, offline queuing, 1-tap 108 SOS escalation, and home-visit checklists.
- **Offline-First Queue & PWA**: Includes a service worker (`/sw.js`), web app manifest (`/manifest.json`), and local queue (`localStorage`) that batches and syncs pending triage entries via `POST /api/sync` when connectivity returns.
- **Assisted Teleconsultation & Live Vitals**: Embedded low-bandwidth Jitsi teleconsultation room paired with an animated live ECG canvas waveform, digital prescription (Rx) editor, and lab ordering.
- **Interoperable ABDM / HL7-FHIR Records**: Longitudinal patient EHR drawer with printable ABDM QR prescription slips and one-click FHIR R4-Lite JSON bundle export.
- **4-Stage Referral Tracking & 108 SOS**: Tracks patient progression across *Sub-Centre → PHC Hub → Specialist → District Hospital* with emergency escalation and audit logging.
- **Multilingual UI & Accessibility**: Instant switching between **English**, **हिन्दी (Hindi)**, and **ಕನ್ನಡ (Kannada)**, dark/light theme support, and a `Ctrl+K` / `Cmd+K` command palette.
- **Demo Controls**: One-click incoming emergency alert simulation and clean baseline reset (`POST /api/demo/reset`).

---

## Project Structure

```text
.
├── server.js               # Express server, API routes, triage engine, static & PWA serving
├── db.js                   # In-memory data store and baseline seed data
├── package.json            # Scripts and dependencies (Express, ESM)
├── metadata.json           # App metadata
├── .env.example            # Environment variable template (PORT)
├── templates/
│   ├── landing.html        # Public overview, architecture flow, triage simulator, team section
│   └── dashboard.html      # PHC Command Hub & ASHA Field Mode workspace
└── static/
    ├── css/style.css       # Custom theme variables, animations, print Rx styles
    ├── js/app.js           # Dashboard logic, offline sync, ECG canvas, QR Rx, i18n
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
| `/` | Landing page with interactive triage simulator |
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
| `GET` | `/api/dashboard` | KPIs, quality/SLA metrics, active queue, referrals, inventory, follow-ups, patients, and recent audit logs |
| `POST` | `/api/triage` | Log a new online triage entry and auto-compute priority |
| `POST` | `/api/sync` | Batch-sync an array of offline triage entries (`{ items: [...] }`) |
| `GET` | `/api/patients/:patientId/record` | Longitudinal EHR, visits, referrals, follow-ups, and ABDM/HL7-FHIR JSON bundle |
| `PATCH` | `/api/visits/:visitId` | Update visit `status`, `diagnosis`, `prescription`, `diagnostics_ordered`, or `triage_priority` |
| `POST` | `/api/referrals/:refId/advance` | Advance a referral to the next stage (1–4) |
| `POST` | `/api/sos` | Trigger 108 ambulance dispatch and escalate patient to District Hospital Emergency |
| `PATCH` | `/api/inventory/:itemId` | Adjust medicine/diagnostic stock percentage and units (`{ delta }`) |
| `POST` | `/api/followups/:fid/toggle` | Toggle completion status of a high-risk follow-up task |
| `GET` | `/api/audit` | Retrieve the latest 30 audit log entries |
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
