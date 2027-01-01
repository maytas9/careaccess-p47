import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PROTOCOL_TEMPLATES,
  TRIAGE_RULES_CATALOG,
  assessTriage,
  buildAlerts,
  formatLocalDate,
  formatSqlTimestamp,
  initDb,
  logAudit,
  monthsUntilExpiry,
  nextId,
  resetDb,
  state,
} from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
initDb();

app.use(express.json({ limit: "2mb" }));

// Security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  next();
});

// Serve static assets and generated editorial images
app.use("/static", express.static(path.join(__dirname, "static")));
app.use("/src/assets/images", express.static(path.join(__dirname, "src", "assets", "images")));

function clean(val, fallback = "", maxLen = 400) {
  const raw = val !== null && val !== undefined ? val : fallback;
  const text = String(raw).trim().slice(0, maxLen);
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function safeInt(val, fallback = null) {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.trunc(num);
}

function safeFloat(val, fallback = null) {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return num;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function csvCell(val) {
  const str = String(val ?? "").replace(/"/g, '""');
  return `"${str}"`;
}

function priorityRank(p) {
  if (p === "Urgent") return 1;
  if (p === "Priority") return 2;
  return 3;
}

const INVENTORY_ALIASES = {
  paracetamol: ["paracetamol", "pcm", "acetaminophen"],
  iron: ["iron", "ifa", "folic"],
  metformin: ["metformin"],
  ors: ["ors", "hydration", "electrolyte"],
  oxytocin: ["oxytocin"],
  malaria: ["malaria", "rdt"],
  hemoglobin: ["hemoglobin", "hb "],
  troponin: ["troponin", "ecg", "cardiac kit"],
  magnesium: ["magnesium", "mgso4"],
};

function matchInventoryFromText(text) {
  const hay = ` ${String(text || "").toLowerCase()} `;
  if (!hay.trim()) return [];
  const matched = [];
  for (const item of state.inventory) {
    const nameLower = item.item_name.toLowerCase();
    const firstWord = nameLower.split(/[\s(]+/)[0];
    let hit = firstWord.length >= 3 && hay.includes(firstWord);
    if (!hit) {
      for (const [key, terms] of Object.entries(INVENTORY_ALIASES)) {
        if (nameLower.includes(key) && terms.some((t) => hay.includes(t))) {
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      const mExp = monthsUntilExpiry(item.expiry_date);
      matched.push({
        id: item.id,
        item_name: item.item_name,
        category: item.category,
        stock_percent: item.stock_percent,
        units_available: item.units_available,
        unit_label: item.unit_label || "units",
        reorder_level: item.reorder_level,
        expiry_date: item.expiry_date,
        months_to_expiry: mExp,
        low_stock: item.stock_percent <= item.reorder_level,
        expiring_soon: mExp !== null && mExp <= 4,
      });
    }
  }
  return matched;
}

function insertTriage(data, source = "ONLINE") {
  const now = new Date();
  const randSuffix = Math.floor(10 + Math.random() * 89);
  const timeCode = `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}-${randSuffix}`;

  const name = clean(data.name, "Unknown Patient", 100) || "Unknown Patient";
  const age = Math.max(0, Math.min(120, safeInt(data.age, 30)));
  const sex = clean(data.sex, "F", 10);
  const village = clean(data.village, "Belpur", 80) || "Belpur";
  const facility = clean(data.origin_facility, `${village} Sub-centre`, 100) || `${village} Sub-centre`;
  const phone = clean(data.phone, "", 20);
  const riskCategory = clean(data.risk_category, "Routine", 30);
  const bloodGroup = clean(data.blood_group, "Unknown", 10);
  const allergies = clean(data.allergies, "Not recorded", 120);
  const emergencyContact = clean(data.emergency_contact, "", 80);
  const gestationWeeks = clean(data.gestation_weeks, "", 20);
  const abdmId = clean(data.abdm_id, "", 40) || `ABDM-91-${timeCode}`;

  const bpSys = safeInt(data.bp_sys);
  const bpDia = safeInt(data.bp_dia);
  const hr = safeInt(data.hr);
  const spo2 = safeInt(data.spo2);
  const tempF = safeFloat(data.temp_f);
  const rbs = safeInt(data.rbs);
  const complaint = clean(data.complaint, "General checkup", 300) || "General checkup";
  const worker = clean(data.worker, "ASHA Frontline Worker", 80) || "ASHA Frontline Worker";

  const vitalsParts = [];
  if (bpSys && bpDia) vitalsParts.push(`BP ${bpSys}/${bpDia}`);
  if (hr) vitalsParts.push(`HR ${hr}`);
  if (rbs) vitalsParts.push(`RBS ${rbs} mg/dL`);
  if (spo2) vitalsParts.push(`SpO2 ${spo2}%`);
  if (tempF) vitalsParts.push(`Temp ${tempF}°F`);
  const vitalsStr = vitalsParts.length ? vitalsParts.join(" · ") : "Vitals recorded";

  const assessment = assessTriage({
    bp_sys: bpSys,
    bp_dia: bpDia,
    hr,
    spo2,
    temp_f: tempF,
    rbs,
    complaint,
    risk_category: riskCategory,
  });

  let patient = state.patients.find((p) => p.abdm_id === abdmId);
  if (!patient) {
    patient = {
      id: nextId("patients"),
      abdm_id: abdmId,
      name,
      age,
      sex,
      village,
      origin_facility: facility,
      phone,
      risk_category: riskCategory,
      blood_group: bloodGroup,
      allergies,
      emergency_contact: emergencyContact,
      gestation_weeks: gestationWeeks,
      created_at: formatSqlTimestamp(now),
    };
    state.patients.push(patient);
  }
  const patientId = patient.id;

  const safeName = name.replace(/[^a-zA-Z0-9]/g, "") || "Patient";
  const roomSlug = `CareAccess-P47-${safeName}-${patientId}`;

  const visit = {
    id: nextId("visits"),
    patient_id: patientId,
    facility,
    doctor_or_worker: worker,
    bp_sys: bpSys,
    bp_dia: bpDia,
    hr,
    spo2,
    temp_f: tempF,
    rbs,
    vitals: vitalsStr,
    complaint,
    diagnosis: null,
    prescription: null,
    diagnostics_ordered: null,
    soap_notes: "",
    signed_by: "",
    triage_priority: assessment.priority,
    triage_score: assessment.score,
    triage_reasons: assessment.reasons,
    clinical_protocol: assessment.protocol,
    status: "Waiting",
    teleconsult_room: roomSlug,
    created_at: formatSqlTimestamp(now),
  };
  state.visits.push(visit);

  if (assessment.priority === "Urgent") {
    state.referrals.push({
      id: nextId("referrals"),
      patient_id: patientId,
      from_facility: facility,
      to_facility: assessment.recommended_facility,
      reason: `Auto-escalated Urgent Triage: ${complaint}`,
      stage: 2,
      ambulance_dispatched: 1,
      ambulance_eta: "14 min ETA",
      handover_notes: assessment.reasons.join("; "),
      urgency: "Urgent",
      status: "Active",
      updated_at: formatSqlTimestamp(now),
    });
  }

  const sev = assessment.priority === "Urgent" ? "danger" : assessment.priority === "Priority" ? "warning" : "info";
  logAudit(
    worker,
    `TRIAGE_${source}`,
    `${name} (${abdmId}) logged from ${facility} · ${assessment.priority} (score ${assessment.score}/10)`,
    sev,
  );

  return {
    patient_id: patientId,
    visit_id: visit.id,
    priority: assessment.priority,
    assessment,
  };
}

// Page & PWA routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "templates", "landing.html"));
});

app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "templates", "dashboard.html"));
});

app.get("/sw.js", (req, res) => {
  res.type("application/javascript");
  res.sendFile(path.join(__dirname, "static", "sw.js"));
});

app.get("/manifest.json", (req, res) => {
  res.type("application/manifest+json");
  res.sendFile(path.join(__dirname, "static", "manifest.json"));
});

// API routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "CareAccess-P47" });
});

app.get("/api/rules", (req, res) => {
  res.json({
    ok: true,
    rules: TRIAGE_RULES_CATALOG,
    protocols: PROTOCOL_TEMPLATES,
  });
});

app.post("/api/triage/preview", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const assessment = assessTriage({
    bp_sys: safeInt(data.bp_sys),
    bp_dia: safeInt(data.bp_dia),
    hr: safeInt(data.hr),
    spo2: safeInt(data.spo2),
    temp_f: safeFloat(data.temp_f),
    rbs: safeInt(data.rbs),
    complaint: clean(data.complaint, "", 300),
    risk_category: clean(data.risk_category, "Routine", 30),
  });
  res.json({ ok: true, ...assessment });
});

app.get("/api/audit", (req, res) => {
  const logs = [...state.audit_logs].sort((a, b) => b.id - a.id).slice(0, 40);
  res.json({ ok: true, logs });
});

app.get("/api/alerts", (req, res) => {
  const alerts = buildAlerts();
  const unreadCount = alerts.filter((a) => !a.acknowledged).length;
  const lowStockCount = alerts.filter((a) => a.type === "low_stock").length;
  const expiryCount = alerts.filter((a) => a.type === "expiry").length;
  res.json({
    ok: true,
    alerts,
    unread_count: unreadCount,
    summary: {
      low_stock: lowStockCount,
      expiry: expiryCount,
      clinical: alerts.filter((a) => a.type === "clinical").length,
    },
    last_dispatch: state.notification_dispatches[state.notification_dispatches.length - 1] || null,
  });
});

app.post("/api/alerts/:alertId/acknowledge", (req, res) => {
  const alertId = clean(req.params.alertId, "", 80);
  if (!alertId) {
    return res.status(400).json({ ok: false, error: "Invalid alert id" });
  }
  state.alert_acks[alertId] = formatSqlTimestamp();
  logAudit("PHC Duty Desk", "ALERT_ACKNOWLEDGED", `Acknowledged notification ${alertId}`, "info");
  const alerts = buildAlerts();
  res.json({ ok: true, unread_count: alerts.filter((a) => !a.acknowledged).length });
});

app.post("/api/alerts/acknowledge-all", (req, res) => {
  const alerts = buildAlerts();
  const nowTs = formatSqlTimestamp();
  for (const a of alerts) {
    state.alert_acks[a.id] = nowTs;
  }
  logAudit("PHC Duty Desk", "ALERTS_CLEARED", `Marked ${alerts.length} active notification(s) as read`, "info");
  res.json({ ok: true, unread_count: 0 });
});

app.post("/api/alerts/digest", (req, res) => {
  const channel = clean(req.body?.channel, "District Drug Store + SMS", 80);
  const alerts = buildAlerts().filter((a) => a.type === "low_stock" || a.type === "expiry");
  if (!alerts.length) {
    return res.json({ ok: true, count: 0, message: "All stock levels and expiry windows are healthy — no digest needed." });
  }
  const entry = {
    id: state.notification_dispatches.length + 1,
    channel,
    item_count: alerts.length,
    items: alerts.map((a) => a.title),
    sent_at: formatSqlTimestamp(),
  };
  state.notification_dispatches.push(entry);
  logAudit(
    "PHC Pharmacy",
    "LOW_STOCK_NOTIFIED",
    `Sent reorder reminder (${alerts.length} alert(s)) via ${channel}: ${entry.items.slice(0, 3).join(", ")}${entry.items.length > 3 ? "…" : ""}`,
    "warning",
  );
  res.json({
    ok: true,
    count: alerts.length,
    dispatch: entry,
    message: `Reorder reminder logged for ${alerts.length} stock/expiry alert(s) via ${channel}.`,
  });
});

app.post("/api/demo/reset", (req, res) => {
  resetDb();
  res.json({ ok: true, message: "Demo dataset reset to clean baseline." });
});

app.get("/api/dashboard", (req, res) => {
  const patientMap = new Map(state.patients.map((p) => [p.id, p]));

  const queueRows = state.visits
    .filter((v) => v.status !== "Completed")
    .map((v) => {
      const p = patientMap.get(v.patient_id);
      if (!p) return null;
      return {
        ...v,
        abdm_id: p.abdm_id,
        name: p.name,
        age: p.age,
        sex: p.sex,
        village: p.village,
        origin_facility: p.origin_facility,
        risk_category: p.risk_category,
        blood_group: p.blood_group,
        allergies: p.allergies,
        gestation_weeks: p.gestation_weeks,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const pDiff = priorityRank(a.triage_priority) - priorityRank(b.triage_priority);
      if (pDiff !== 0) return pDiff;
      return (b.triage_score || 0) - (a.triage_score || 0) || String(b.created_at).localeCompare(String(a.created_at));
    });

  const referrals = state.referrals
    .map((r) => {
      const p = patientMap.get(r.patient_id);
      if (!p) return null;
      return {
        ...r,
        name: p.name,
        abdm_id: p.abdm_id,
        age: p.age,
        sex: p.sex,
        risk_category: p.risk_category,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (b.stage !== a.stage) return b.stage - a.stage;
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

  const inventory = [...state.inventory]
    .map((item) => ({
      ...item,
      months_to_expiry: monthsUntilExpiry(item.expiry_date),
    }))
    .sort((a, b) => a.stock_percent - b.stock_percent);

  const followups = state.followups
    .map((f) => {
      const p = patientMap.get(f.patient_id);
      if (!p) return null;
      return {
        ...f,
        name: p.name,
        abdm_id: p.abdm_id,
        village: p.village,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed - b.completed;
      return String(a.due_date).localeCompare(String(b.due_date));
    });

  const patients = [...state.patients].sort((a, b) => b.id - a.id);
  const auditLogs = [...state.audit_logs].sort((a, b) => b.id - a.id).slice(0, 30);

  const facilityMap = new Map();
  for (const p of state.patients) {
    if (!facilityMap.has(p.origin_facility)) {
      facilityMap.set(p.origin_facility, {
        facility: p.origin_facility,
        village: p.village,
        patientIds: new Set(),
        urgent: 0,
        active: 0,
      });
    }
    facilityMap.get(p.origin_facility).patientIds.add(p.id);
  }
  for (const v of state.visits) {
    const p = patientMap.get(v.patient_id);
    if (!p) continue;
    const entry = facilityMap.get(p.origin_facility);
    if (entry && v.status !== "Completed") {
      entry.active += 1;
      if (v.triage_priority === "Urgent") entry.urgent += 1;
    }
  }
  const subcentres = [...facilityMap.values()]
    .map((entry) => ({
      facility: entry.facility,
      village: entry.village,
      patients: entry.patientIds.size,
      active: entry.active,
      urgent: entry.urgent,
    }))
    .sort((a, b) => b.urgent - a.urgent || b.patients - a.patients);

  const totalVisits = state.visits.length;
  const completedVisits = state.visits.filter((v) => v.status === "Completed").length;
  const waitingCount = queueRows.filter((r) => r.status === "Waiting" || r.status === "Triage Complete").length;
  const urgentCount = queueRows.filter((r) => r.triage_priority === "Urgent").length;
  const activeReferrals = referrals.filter((r) => r.status !== "Completed").length;
  const pendingFollowups = followups.filter((f) => f.completed === 0).length;
  const completedFollowups = followups.filter((f) => f.completed === 1).length;
  const lowStockItems = inventory.filter((i) => i.stock_percent <= i.reorder_level).length;
  const avgStock = inventory.length
    ? Math.round(inventory.reduce((sum, i) => sum + i.stock_percent, 0) / inventory.length)
    : 100;

  const referralProgressPct = referrals.length
    ? Math.round((referrals.reduce((sum, r) => sum + r.stage, 0) / (referrals.length * 4)) * 100)
    : 100;
  const followupCoveragePct = followups.length
    ? Math.round((completedFollowups / followups.length) * 100)
    : 100;
  const teleconsultSlaPct = Math.max(72, Math.min(98, 96 - urgentCount * 2));

  const alerts = buildAlerts();
  const unreadAlertsCount = alerts.filter((a) => !a.acknowledged).length;

  // Build 7-day trend (baseline prior 6 days + live Today bar that increments as cases arrive)
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const now = new Date();
  const baseCounts = [
    { total: 29, urgent: 3 },
    { total: 34, urgent: 4 },
    { total: 31, urgent: 2 },
    { total: 38, urgent: 5 },
    { total: 36, urgent: 4 },
    { total: 33, urgent: 3 },
  ];
  const trends7d = [];
  for (let i = 6; i >= 1; i -= 1) {
    const d = new Date(now.getTime() - i * 86400000);
    const b = baseCounts[6 - i];
    trends7d.push({ label: dayNames[d.getDay()], total: b.total, urgent: b.urgent, is_today: false });
  }
  trends7d.push({
    label: "Today",
    total: totalVisits + 37,
    urgent: urgentCount,
    is_today: true,
  });

  const cohortCounts = { Maternal: 0, Cardiac: 0, Child: 0, Chronic: 0, Routine: 0 };
  for (const p of state.patients) {
    const key = cohortCounts[p.risk_category] !== undefined ? p.risk_category : "Routine";
    cohortCounts[key] += 1;
  }
  const cohortBreakdown = Object.entries(cohortCounts).map(([cohort, count]) => ({ cohort, count }));

  res.json({
    kpis: {
      teleconsults_today: totalVisits + 37,
      completed_today: completedVisits,
      waiting_queue: waitingCount,
      urgent_cases: urgentCount,
      active_referrals: activeReferrals,
      pending_followups: pendingFollowups,
      stock_health: avgStock,
      low_stock_count: lowStockItems,
      unread_alerts_count: unreadAlertsCount,
    },
    quality: {
      referral_progress_pct: referralProgressPct,
      followup_coverage_pct: followupCoveragePct,
      stock_readiness_pct: avgStock,
      teleconsult_sla_pct: teleconsultSlaPct,
      avg_wait_minutes: 9 + waitingCount,
      subcentres,
      trends_7d: trends7d,
      cohort_breakdown: cohortBreakdown,
    },
    queue: queueRows,
    referrals,
    inventory,
    followups,
    patients,
    audit_logs: auditLogs,
    alerts,
    unread_alerts_count: unreadAlertsCount,
    last_dispatch: state.notification_dispatches[state.notification_dispatches.length - 1] || null,
    rules: TRIAGE_RULES_CATALOG,
    protocols: PROTOCOL_TEMPLATES,
  });
});

app.get("/api/export/csv", (req, res) => {
  const patientMap = new Map(state.patients.map((p) => [p.id, p]));
  const header = [
    "Visit ID", "ABDM ID", "Patient Name", "Age", "Sex", "Village",
    "Origin Facility", "Priority", "Score", "Status", "Vitals",
    "Complaint", "Diagnosis", "Prescription", "Diagnostics", "Created At",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const v of state.visits) {
    const p = patientMap.get(v.patient_id) || {};
    lines.push([
      v.id, p.abdm_id, p.name, p.age, p.sex, p.village,
      v.facility, v.triage_priority, v.triage_score ?? 0, v.status, v.vitals,
      v.complaint, v.diagnosis || "", v.prescription || "", v.diagnostics_ordered || "", v.created_at,
    ].map(csvCell).join(","));
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="careaccess-p47-register-${formatLocalDate()}.csv"`);
  res.send(lines.join("\n"));
});

app.post("/api/triage", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const result = insertTriage(data, "ONLINE");
  res.status(201).json({ ok: true, ...result });
});

app.post("/api/sync", (req, res) => {
  const payload = req.body && typeof req.body === "object" ? req.body : {};
  const items = Array.isArray(payload.items) ? payload.items : null;
  if (!items) {
    return res.status(400).json({ ok: false, error: "items must be a list" });
  }
  const results = items
    .filter((item) => item && typeof item === "object")
    .map((item) => insertTriage(item, "OFFLINE_SYNC"));
  res.json({ ok: true, synced_count: results.length, results });
});

app.get("/api/patients/:patientId/record", (req, res) => {
  const patientId = safeInt(req.params.patientId);
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) {
    return res.status(404).json({ error: "Patient not found" });
  }

  const visits = state.visits
    .filter((v) => v.patient_id === patientId)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const referrals = state.referrals
    .filter((r) => r.patient_id === patientId)
    .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  const followups = state.followups
    .filter((f) => f.patient_id === patientId)
    .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));

  const fhirBundle = {
    resourceType: "Bundle",
    type: "document",
    standard: "ABDM / HL7-FHIR-R4-Lite",
    timestamp: new Date().toISOString(),
    patient: {
      id: patient.abdm_id,
      name: patient.name,
      gender: patient.sex,
      age: patient.age,
      address: patient.village,
      bloodGroup: patient.blood_group,
      allergies: patient.allergies,
    },
    encounters: visits.map((v) => ({
      date: v.created_at,
      facility: v.facility,
      vitals: v.vitals,
      priority: v.triage_priority,
      triageReasons: v.triage_reasons,
      complaint: v.complaint,
      diagnosis: v.diagnosis,
      prescription: v.prescription,
      diagnostics: v.diagnostics_ordered,
      soapNotes: v.soap_notes,
      signedBy: v.signed_by,
    })),
  };

  res.json({
    patient,
    visits,
    referrals,
    followups,
    fhir_bundle: fhirBundle,
  });
});

app.patch("/api/visits/:visitId", (req, res) => {
  const visitId = safeInt(req.params.visitId);
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const visit = state.visits.find((v) => v.id === visitId);
  const allowedKeys = [
    "status",
    "diagnosis",
    "prescription",
    "diagnostics_ordered",
    "triage_priority",
    "soap_notes",
    "signed_by",
  ];
  let updated = false;

  if (visit) {
    for (const key of allowedKeys) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        visit[key] = clean(data[key], "", key === "soap_notes" ? 1200 : 500);
        updated = true;
      }
    }
    if (updated) {
      const actor = clean(data.signed_by, "Dr. A. Sharma", 80) || "Dr. A. Sharma";
      logAudit(
        actor,
        data.status === "Completed" ? "CONSULT_CLOSED" : "RX_UPDATED",
        `Updated EHR/Rx for Visit #${visitId} (${data.status || "Draft saved"})`,
        "info",
      );
    }
  }
  res.json({ ok: true });
});

app.post("/api/referrals", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const patientId = safeInt(data.patient_id);
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) {
    return res.status(404).json({ ok: false, error: "Patient not found" });
  }
  const toFacility = clean(data.to_facility, "District Hospital Emergency", 120);
  const reason = clean(data.reason, "Specialist evaluation requested", 300);
  const urgency = clean(data.urgency, "Priority", 30);
  const handoverNotes = clean(data.handover_notes, "", 500);
  const ambulance = Boolean(data.ambulance_dispatched) ? 1 : 0;

  const referral = {
    id: nextId("referrals"),
    patient_id: patientId,
    from_facility: patient.origin_facility || "PHC Gaganpur Hub",
    to_facility: toFacility,
    reason,
    stage: ambulance ? 2 : 1,
    ambulance_dispatched: ambulance,
    ambulance_eta: ambulance ? "15 min ETA" : "Not required",
    handover_notes: handoverNotes,
    urgency,
    status: "Active",
    updated_at: formatSqlTimestamp(),
  };
  state.referrals.push(referral);

  logAudit(
    "PHC Referral Desk",
    "REFERRAL_CREATED",
    `${patient.name} referred to ${toFacility} (${urgency}${ambulance ? " · 108 dispatched" : ""})`,
    urgency === "Urgent" ? "danger" : "warning",
  );

  res.status(201).json({ ok: true, referral });
});

app.post("/api/referrals/:refId/advance", (req, res) => {
  const refId = safeInt(req.params.refId);
  const ref = state.referrals.find((r) => r.id === refId);
  if (!ref) {
    return res.status(404).json({ error: "Referral not found" });
  }
  const patient = state.patients.find((p) => p.id === ref.patient_id);
  ref.stage = Math.min(4, ref.stage + 1);
  ref.status = ref.stage === 4 ? "Completed" : "Active";
  ref.updated_at = formatSqlTimestamp();
  logAudit(
    "PHC Referral Desk",
    "REFERRAL_ADVANCED",
    `${patient ? patient.name : `Patient #${ref.patient_id}`} moved to Stage ${ref.stage}/4 (${ref.status})`,
    "info",
  );
  res.json({ ok: true, stage: ref.stage, status: ref.status });
});

app.post("/api/sos", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const patientId = safeInt(data.patient_id, 1);
  const reason = clean(data.reason, "Emergency SOS Escalation from PHC Hub", 240);
  const patient = state.patients.find((p) => p.id === patientId);
  const pLabel = patient ? `${patient.name} (${patient.abdm_id})` : `Patient #${patientId}`;

  state.referrals.push({
    id: nextId("referrals"),
    patient_id: patientId,
    from_facility: patient ? patient.origin_facility : "PHC Gaganpur Hub",
    to_facility: "District Hospital Emergency",
    reason,
    stage: 4,
    ambulance_dispatched: 1,
    ambulance_eta: "Dispatched · 11 min ETA",
    handover_notes: "Longitudinal ABDM/FHIR bundle transmitted ahead of patient arrival.",
    urgency: "Urgent",
    status: "Escalated",
    updated_at: formatSqlTimestamp(),
  });

  for (const v of state.visits) {
    if (v.patient_id === patientId && v.status !== "Completed") {
      v.status = "Escalated";
      v.triage_priority = "Urgent";
    }
  }

  logAudit(
    "PHC Emergency Desk",
    "SOS_108_DISPATCH",
    `108 Ambulance & EHR transferred for ${pLabel}`,
    "danger",
  );

  res.json({
    ok: true,
    message: "Emergency escalated. Longitudinal EHR transferred & 108 Ambulance dispatched.",
  });
});

app.post("/api/inventory/match", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const combined = `${data.prescription || ""} ${data.diagnostics_ordered || ""}`;
  const matches = matchInventoryFromText(combined);
  res.json({ ok: true, matches });
});

app.post("/api/inventory", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const itemName = clean(data.item_name, "", 120);
  if (!itemName) {
    return res.status(400).json({ ok: false, error: "Item name is required" });
  }
  const category = clean(data.category, "Medicine", 40);
  const units = Math.max(0, safeInt(data.units_available, 100));
  const stockPercent = Math.max(0, Math.min(100, safeInt(data.stock_percent, 80)));
  const reorderLevel = Math.max(5, Math.min(80, safeInt(data.reorder_level, 25)));
  const batchNo = clean(data.batch_no, "NEW-26A", 30);
  const expiryDate = clean(data.expiry_date, "2027-12", 20);
  const unitLabel = clean(data.unit_label, category === "Diagnostic" ? "kits" : "units", 20);

  const item = {
    id: nextId("inventory"),
    item_name: itemName,
    category,
    stock_percent: stockPercent,
    units_available: units,
    reorder_level: reorderLevel,
    facility: "PHC Gaganpur",
    batch_no: batchNo,
    expiry_date: expiryDate,
    unit_label: unitLabel,
    last_restocked: formatLocalDate(),
  };
  state.inventory.push(item);

  let triggeredAlert = null;
  if (item.stock_percent <= item.reorder_level) {
    triggeredAlert = {
      id: `low-stock-${item.id}`,
      title: `Low stock added: ${item.item_name}`,
      message: `${item.stock_percent}% (${item.units_available} ${item.unit_label}) is already at or below reorder level (${item.reorder_level}%).`,
    };
    logAudit("PHC Pharmacy", "LOW_STOCK_ALERT", `${item.item_name} added below reorder level (${item.stock_percent}%)`, "warning");
  } else {
    logAudit("PHC Pharmacy", "STOCK_ADDED", `Added ${itemName} (${units} ${unitLabel}, batch ${batchNo})`, "info");
  }
  res.status(201).json({ ok: true, item, triggered_alert: triggeredAlert });
});

app.patch("/api/inventory/:itemId", (req, res) => {
  const itemId = safeInt(req.params.itemId);
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const delta = safeInt(data.delta, 0);
  const item = state.inventory.find((i) => i.id === itemId);
  if (!item) {
    return res.status(404).json({ error: "Item not found" });
  }
  const prevPct = item.stock_percent;
  item.stock_percent = Math.max(0, Math.min(100, item.stock_percent + delta));
  item.units_available = Math.max(0, item.units_available + delta * 10);
  const lowNow = item.stock_percent <= item.reorder_level;
  const sev = lowNow ? "warning" : "info";

  let triggeredAlert = null;
  if (lowNow) {
    // Re-open notification if stock dropped further or just crossed threshold
    if (prevPct > item.reorder_level || item.stock_percent < prevPct) {
      delete state.alert_acks[`low-stock-${item.id}`];
    }
    triggeredAlert = {
      id: `low-stock-${item.id}`,
      title: item.stock_percent <= 15 ? `Critical stock: ${item.item_name}` : `Low stock: ${item.item_name}`,
      message: `${item.stock_percent}% remaining (${item.units_available} ${item.unit_label || "units"}). Reorder threshold is ${item.reorder_level}%.`,
      severity: item.stock_percent <= 15 ? "Urgent" : "Priority",
    };
    logAudit(
      "PHC Pharmacy",
      "LOW_STOCK_ALERT",
      `${item.item_name} dropped to ${item.stock_percent}% (${item.units_available} ${item.unit_label || "units"}) — notification raised`,
      item.stock_percent <= 15 ? "danger" : "warning",
    );
  } else {
    delete state.alert_acks[`low-stock-${item.id}`];
    logAudit(
      "PHC Pharmacy",
      "STOCK_UPDATED",
      `${item.item_name} adjusted to ${item.stock_percent}% (${item.units_available} ${item.unit_label || "units"})`,
      sev,
    );
  }

  res.json({
    ok: true,
    stock_percent: item.stock_percent,
    units_available: item.units_available,
    triggered_alert: triggeredAlert,
  });
});

app.post("/api/inventory/restock-all", (req, res) => {
  const restocked = [];
  for (const item of state.inventory) {
    if (item.stock_percent <= item.reorder_level) {
      item.stock_percent = 90;
      item.units_available = Math.max(item.units_available + 150, 200);
      item.last_restocked = formatLocalDate();
      delete state.alert_acks[`low-stock-${item.id}`];
      restocked.push(item.item_name);
    }
  }
  if (restocked.length) {
    logAudit(
      "PHC Pharmacy",
      "BULK_RESTOCK",
      `Replenished ${restocked.length} low-stock item(s) to 90%: ${restocked.join(", ")}`,
      "info",
    );
  }
  res.json({ ok: true, count: restocked.length, items: restocked });
});

app.post("/api/inventory/:itemId/restock", (req, res) => {
  const itemId = safeInt(req.params.itemId);
  const item = state.inventory.find((i) => i.id === itemId);
  if (!item) {
    return res.status(404).json({ error: "Item not found" });
  }
  item.stock_percent = 90;
  item.units_available = Math.max(item.units_available + 150, 200);
  item.last_restocked = formatLocalDate();
  delete state.alert_acks[`low-stock-${item.id}`];
  const m = monthsUntilExpiry(item.expiry_date);
  if (m !== null && m <= 4) {
    const nextYear = new Date().getFullYear() + 1;
    item.expiry_date = `${nextYear}-09`;
    item.batch_no = `${String(item.batch_no || "RST").split("-")[0]}-R${pad2(new Date().getMonth() + 1)}`;
    delete state.alert_acks[`expiry-${item.id}`];
  }
  logAudit(
    "PHC Pharmacy",
    "RESTOCK_ORDERED",
    `District drug store restock confirmed for ${item.item_name} (now 90% · ${item.units_available} ${item.unit_label || "units"})`,
    "info",
  );
  res.json({ ok: true, item });
});

app.post("/api/followups", (req, res) => {
  const data = req.body && typeof req.body === "object" ? req.body : {};
  const patientId = safeInt(data.patient_id);
  const patient = state.patients.find((p) => p.id === patientId);
  if (!patient) {
    return res.status(404).json({ ok: false, error: "Patient not found" });
  }
  const followup = {
    id: nextId("followups"),
    patient_id: patientId,
    category: clean(data.category, patient.risk_category || "Routine", 40),
    due_date: clean(data.due_date, formatLocalDate(), 20),
    assigned_asha: clean(data.assigned_asha, "ASHA Meera", 80),
    notes: clean(data.notes, "Post-consultation check-in", 300),
    priority: clean(data.priority, "Priority", 20),
    channel: clean(data.channel, "Home Visit", 30),
    outcome: "",
    completed: 0,
  };
  state.followups.push(followup);
  logAudit(
    "ASHA / ANM Desk",
    "FOLLOWUP_SCHEDULED",
    `${followup.channel} scheduled for ${patient.name} on ${followup.due_date} (${followup.assigned_asha})`,
    "info",
  );
  res.status(201).json({ ok: true, followup });
});

app.post("/api/followups/:fid/toggle", (req, res) => {
  const fid = safeInt(req.params.fid);
  const followup = state.followups.find((f) => f.id === fid);
  if (followup) {
    followup.completed = followup.completed === 1 ? 0 : 1;
    if (followup.completed === 1) {
      followup.outcome = `Verified completed on ${formatLocalDate()}`;
    } else {
      followup.outcome = "";
    }
  }
  logAudit(
    "ASHA / ANM Desk",
    "FOLLOWUP_TOGGLED",
    `Updated completion status for Follow-Up Task #${fid}`,
    "info",
  );
  res.json({ ok: true });
});

// Malformed JSON handler (400)
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, error: "Invalid request payload" });
  }
  return next(err);
});

// 404 handler
app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ ok: false, error: "Resource not found" });
  }
  return res.status(404).sendFile(path.join(__dirname, "templates", "landing.html"));
});

// 500 handler
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: "Internal server error" });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`CareAccess P47 running on http://0.0.0.0:${PORT}`);
});
