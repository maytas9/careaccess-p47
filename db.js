// In-memory data store for CareAccess P47.
// Data persists for the lifetime of the server process and resets on container sleep/restart.

const pad2 = (n) => String(n).padStart(2, "0");

export function formatLocalTimestamp(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatLocalDate(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatSqlTimestamp(date = new Date()) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}`;
}

export const RED_FLAG_KEYWORDS = [
  "chest",
  "bleeding",
  "hemorrhage",
  "seizure",
  "convulsion",
  "unconscious",
  "blurred vision",
  "severe headache",
  "breathless",
  "hypoxia",
  "stroke",
  "slurred speech",
];

export const PROTOCOL_TEMPLATES = [
  {
    id: "preeclampsia",
    label: "Pre-eclampsia",
    diagnosis: "Suspected Pre-eclampsia",
    prescription: "Tab Labetalol 100mg stat; keep Inj Magnesium sulfate (MgSO4) on standby; urgent OB-GYN referral with 108 transport.",
    diagnostics_ordered: "Urine Protein Dipstick, CBC, LFT, Serum Creatinine",
    soap_notes: "S: Severe headache with visual disturbance in late gestation.\nO: Elevated BP above 140/90 threshold.\nA: High-risk maternal hypertension / rule out pre-eclampsia.\nP: Stabilize, avoid supine hypotension, transfer to District OB-GYN.",
  },
  {
    id: "acs",
    label: "Acute Cardiac",
    diagnosis: "Acute Coronary Syndrome rule-out",
    prescription: "Tab Aspirin 300mg chewed stat; Tab Sorbitrate 5mg sublingual; oxygen if SpO2 < 94%.",
    diagnostics_ordered: "12-Lead ECG, Troponin-I Rapid Test, RBS",
    soap_notes: "S: Acute retrosternal chest tightness radiating to left arm.\nO: Elevated BP and heart rate; monitor continuous rhythm.\nA: Possible ACS requiring urgent cardiology review.\nP: Immediate teleconsult, ECG transmission, 108 cardiac ambulance standby.",
  },
  {
    id: "pediatric_fever",
    label: "Pediatric Fever",
    diagnosis: "Acute Viral Pyrexia (rule out Malaria)",
    prescription: "Paracetamol Syrup 15mg/kg SOS (max 4 doses/24h); ORS hydration after loose stools or fever sweats.",
    diagnostics_ordered: "Rapid Malaria Antigen Kit, CBC if fever persists > 72h",
    soap_notes: "S: Two-day history of high fever in child.\nO: Elevated temperature; check capillary refill and chest indrawing.\nA: Uncomplicated febrile illness vs vector-borne infection.\nP: Antipyretic, hydration guidance, ASHA follow-up in 24 hours.",
  },
  {
    id: "t2dm",
    label: "Type 2 Diabetes",
    diagnosis: "Uncontrolled Type 2 Diabetes Mellitus",
    prescription: "Tab Metformin 500mg BD with meals; Tab Glimepiride 1mg OD before breakfast; daily foot inspection counseling.",
    diagnostics_ordered: "HbA1c, Fasting Lipid Profile, Urine Microalbumin",
    soap_notes: "S: Tingling sensation in feet, missed clinic checkup.\nO: Elevated random blood sugar above 200 mg/dL.\nA: Suboptimal glycemic control with early neuropathic signs.\nP: Optimize oral therapy, dietary counseling, ANM follow-up in 3 days.",
  },
];

export const TRIAGE_RULES_CATALOG = [
  {
    category: "Blood Pressure",
    urgent: "Systolic ≥ 145 mmHg or Diastolic ≥ 95 mmHg",
    priority: "Systolic 135–144 mmHg or Diastolic 85–94 mmHg",
    rationale: "Detects hypertensive crises, stroke risk, and maternal pre-eclampsia early.",
  },
  {
    category: "Oxygen Saturation (SpO2)",
    urgent: "< 92%",
    priority: "92% – 94%",
    rationale: "Flags acute respiratory distress, pneumonia, and pediatric hypoxia.",
  },
  {
    category: "Body Temperature",
    urgent: "≥ 103.0°F",
    priority: "101.0°F – 102.9°F",
    rationale: "Prioritizes severe febrile illness, sepsis warning signs, and malaria screening.",
  },
  {
    category: "Heart Rate (HR)",
    urgent: "≥ 120 bpm or < 50 bpm",
    priority: "105 – 119 bpm",
    rationale: "Captures tachycardia, shock states, and bradyarrhythmias.",
  },
  {
    category: "Blood Glucose (RBS)",
    urgent: "≥ 300 mg/dL or < 65 mg/dL",
    priority: "200 – 299 mg/dL",
    rationale: "Identifies diabetic emergencies and dangerous hypoglycemia.",
  },
  {
    category: "Red-Flag Symptoms",
    urgent: RED_FLAG_KEYWORDS.join(", "),
    priority: "Maternal or Cardiac risk profile",
    rationale: "Combines structured vitals with frontline complaint keywords for transparent escalation.",
  },
];

export function assessTriage({ bp_sys, bp_dia, spo2, temp_f, hr, rbs, complaint = "", risk_category = "Routine" }) {
  const reasons = [];
  let score = 0;
  let urgent = false;
  let priority = false;

  if ((bp_sys && bp_sys >= 160) || (bp_dia && bp_dia >= 100)) {
    urgent = true;
    score += 4;
    reasons.push(`Critical BP ${bp_sys || "?"}/${bp_dia || "?"} mmHg (≥ 160/100 crisis threshold)`);
  } else if ((bp_sys && bp_sys >= 145) || (bp_dia && bp_dia >= 95)) {
    urgent = true;
    score += 3;
    reasons.push(`Elevated BP ${bp_sys || "?"}/${bp_dia || "?"} mmHg (≥ 145/95 urgent threshold)`);
  } else if ((bp_sys && bp_sys >= 135) || (bp_dia && bp_dia >= 85)) {
    priority = true;
    score += 2;
    reasons.push(`Borderline BP ${bp_sys || "?"}/${bp_dia || "?"} mmHg (≥ 135/85 monitoring threshold)`);
  }

  if (spo2 && spo2 < 92) {
    urgent = true;
    score += 4;
    reasons.push(`Low oxygen saturation SpO2 ${spo2}% (< 92% hypoxia alert)`);
  } else if (spo2 && spo2 < 95) {
    priority = true;
    score += 2;
    reasons.push(`Mildly reduced SpO2 ${spo2}% (< 95% review threshold)`);
  }

  if (temp_f && temp_f >= 103.0) {
    urgent = true;
    score += 3;
    reasons.push(`High fever ${temp_f}°F (≥ 103.0°F urgent threshold)`);
  } else if (temp_f && temp_f >= 101.0) {
    priority = true;
    score += 2;
    reasons.push(`Elevated fever ${temp_f}°F (≥ 101.0°F priority threshold)`);
  }

  if (hr && (hr >= 120 || hr < 50)) {
    urgent = true;
    score += 3;
    reasons.push(`Abnormal heart rate ${hr} bpm (outside 50–119 bpm safe range)`);
  } else if (hr && hr >= 105) {
    priority = true;
    score += 1;
    reasons.push(`Elevated heart rate ${hr} bpm (≥ 105 bpm tachycardia watch)`);
  }

  if (rbs && (rbs >= 300 || rbs < 65)) {
    urgent = true;
    score += 3;
    reasons.push(`Critical blood glucose ${rbs} mg/dL (hyper/hypoglycemia alert)`);
  } else if (rbs && rbs >= 200) {
    priority = true;
    score += 1;
    reasons.push(`Elevated blood glucose ${rbs} mg/dL (≥ 200 mg/dL glycemic watch)`);
  }

  const lower = String(complaint || "").toLowerCase();
  const matchedFlags = RED_FLAG_KEYWORDS.filter((kw) => lower.includes(kw));
  if (matchedFlags.length > 0) {
    urgent = true;
    score += 3;
    reasons.push(`Red-flag complaint keyword: ${matchedFlags.join(", ")}`);
  }

  if (risk_category === "Maternal" || risk_category === "Cardiac") {
    priority = true;
    score += 1;
    reasons.push(`High-risk clinical cohort: ${risk_category}`);
  }

  let level = "Routine";
  let protocol = "Standard PHC consultation queue with scheduled ANM/ASHA follow-up if needed.";
  let recommended_facility = "PHC Gaganpur Hub";
  let auto_escalate = false;

  if (urgent) {
    level = "Urgent";
    auto_escalate = true;
    if (risk_category === "Maternal" || lower.includes("bleeding") || lower.includes("blurred")) {
      protocol = "Immediate OB-GYN specialist teleconsult, stabilize vitals, and dispatch 108 Emergency ambulance.";
      recommended_facility = "District Hospital OB-GYN";
    } else if (risk_category === "Cardiac" || lower.includes("chest")) {
      protocol = "Immediate 12-Lead ECG, Aspirin/nitrate protocol per doctor order, and 108 cardiac transfer.";
      recommended_facility = "District Hospital Cardiology";
    } else {
      protocol = "Immediate physician review at PHC Hub with parallel District Hospital Emergency referral.";
      recommended_facility = "District Hospital Emergency";
    }
  } else if (priority) {
    level = "Priority";
    protocol = "Place ahead of routine visits for physician teleconsult within 15 minutes and order rapid diagnostics.";
    recommended_facility = "PHC Gaganpur Teleconsult Desk";
  }

  if (reasons.length === 0) {
    reasons.push("All recorded vitals within normal adult baseline and no red-flag symptoms detected.");
  }

  return {
    priority: level,
    score: Math.min(10, score),
    reasons,
    protocol,
    recommended_facility,
    auto_escalate,
  };
}

function createEmptyState() {
  return {
    patients: [],
    visits: [],
    referrals: [],
    inventory: [],
    followups: [],
    audit_logs: [],
    alert_acks: {},
    notification_dispatches: [],
    seq: {
      patients: 0,
      visits: 0,
      referrals: 0,
      inventory: 0,
      followups: 0,
      audit_logs: 0,
    },
  };
}

export function monthsUntilExpiry(expiryStr) {
  if (!expiryStr || typeof expiryStr !== "string") return null;
  const parts = expiryStr.split("-").map(Number);
  if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
  const now = new Date();
  return (parts[0] - now.getFullYear()) * 12 + (parts[1] - (now.getMonth() + 1));
}

export function buildAlerts() {
  const alerts = [];
  const patientMap = new Map(state.patients.map((p) => [p.id, p]));
  const todayStr = formatLocalDate();

  for (const item of state.inventory) {
    if (item.stock_percent <= item.reorder_level) {
      const critical = item.stock_percent <= 15;
      const id = `low-stock-${item.id}`;
      alerts.push({
        id,
        type: "low_stock",
        severity: critical ? "Urgent" : "Priority",
        title: critical
          ? `Critical stock: ${item.item_name}`
          : `Low stock: ${item.item_name}`,
        message: `${item.stock_percent}% remaining (${item.units_available} ${item.unit_label || "units"}) · Reorder threshold ${item.reorder_level}% · Batch ${item.batch_no || "—"}`,
        entity_type: "inventory",
        entity_id: item.id,
        acknowledged: Boolean(state.alert_acks[id]),
        recommended_action: "restock",
        created_at: item.last_restocked || todayStr,
      });
    }

    const monthsLeft = monthsUntilExpiry(item.expiry_date);
    if (monthsLeft !== null && monthsLeft <= 4) {
      const expired = monthsLeft < 0;
      const id = `expiry-${item.id}`;
      alerts.push({
        id,
        type: "expiry",
        severity: expired ? "Urgent" : "Priority",
        title: expired
          ? `Expired batch: ${item.item_name}`
          : `Expiring soon: ${item.item_name}`,
        message: expired
          ? `Batch ${item.batch_no || "—"} expired (${item.expiry_date}). Pull from pharmacy shelf immediately.`
          : `Batch ${item.batch_no || "—"} expires in ${monthsLeft === 0 ? "under 1 month" : `${monthsLeft} mo`} (${item.expiry_date}). Prioritize FEFO dispensing or replace.`,
        entity_type: "inventory",
        entity_id: item.id,
        acknowledged: Boolean(state.alert_acks[id]),
        recommended_action: "restock",
        created_at: item.expiry_date,
      });
    }
  }

  for (const visit of state.visits) {
    if (visit.status !== "Completed" && visit.triage_priority === "Urgent") {
      const p = patientMap.get(visit.patient_id);
      const id = `urgent-visit-${visit.id}`;
      alerts.push({
        id,
        type: "clinical",
        severity: "Urgent",
        title: `Urgent patient waiting: ${p ? p.name : `Patient #${visit.patient_id}`}`,
        message: `${visit.vitals} · ${(visit.triage_reasons && visit.triage_reasons[0]) || visit.complaint}`,
        entity_type: "visit",
        entity_id: visit.id,
        patient_id: visit.patient_id,
        acknowledged: Boolean(state.alert_acks[id]),
        recommended_action: "consult",
        created_at: visit.created_at,
      });
    }
  }

  for (const f of state.followups) {
    if (f.completed === 0 && f.due_date && f.due_date <= todayStr) {
      const p = patientMap.get(f.patient_id);
      const id = `followup-due-${f.id}`;
      alerts.push({
        id,
        type: "clinical",
        severity: f.priority === "Urgent" ? "Urgent" : "Priority",
        title: `Follow-up due: ${p ? p.name : `Patient #${f.patient_id}`}`,
        message: `${f.channel || "Home Visit"} assigned to ${f.assigned_asha} · ${f.notes}`,
        entity_type: "followup",
        entity_id: f.id,
        acknowledged: Boolean(state.alert_acks[id]),
        recommended_action: "followup",
        created_at: f.due_date,
      });
    }
  }

  const sevRank = (s) => (s === "Urgent" ? 1 : s === "Priority" ? 2 : 3);
  const typeRank = (t) => (t === "low_stock" ? 1 : t === "expiry" ? 2 : 3);
  alerts.sort((a, b) => {
    if (a.acknowledged !== b.acknowledged) return a.acknowledged ? 1 : -1;
    const sDiff = sevRank(a.severity) - sevRank(b.severity);
    if (sDiff !== 0) return sDiff;
    return typeRank(a.type) - typeRank(b.type);
  });

  return alerts;
}

export const state = createEmptyState();

export function nextId(table) {
  state.seq[table] += 1;
  return state.seq[table];
}

export function logAudit(actor, action, details, severity = "info", createdAt = null) {
  const entry = {
    id: nextId("audit_logs"),
    actor,
    action,
    details,
    severity,
    created_at: createdAt || formatSqlTimestamp(),
  };
  state.audit_logs.push(entry);
  return entry;
}

function seedData() {
  const now = new Date();
  const minutesAgo = (m) => new Date(now.getTime() - m * 60 * 1000);
  const daysOffset = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  const t1 = formatLocalTimestamp(minutesAgo(120));
  const t2 = formatLocalTimestamp(minutesAgo(75));
  const t3 = formatLocalTimestamp(minutesAgo(40));
  const t4 = formatLocalTimestamp(minutesAgo(15));
  const tPrev = formatLocalTimestamp(daysOffset(-28));

  const patients = [
    ["ABDM-91-0248", "Anita Devi", 28, "F", "Belpur", "Belpur Sub-centre", "9845011223", "Maternal", "B+", "No known drug allergies", "Ramesh Devi · 9845011299", "32 wks"],
    ["ABDM-91-0311", "Rajesh Kumar", 54, "M", "Gaganpur", "Gaganpur PHC", "9845044556", "Cardiac", "O+", "Sulfa drugs", "Geeta Kumar · 9845044501", ""],
    ["ABDM-91-0182", "Mohan Lal", 62, "M", "Kasba", "Kasba Sub-centre", "9845077889", "Chronic", "A+", "No known drug allergies", "Suresh Lal · 9845077810", ""],
    ["ABDM-91-0402", "Sunita Bai", 31, "F", "Rampur", "Rampur Sub-centre", "9845099001", "Child", "O-", "Penicillin", "Mahesh Bai · 9845099012", ""],
    ["ABDM-91-0519", "Kavita Sharma", 24, "F", "Devgarh", "Devgarh Sub-centre", "9845033221", "Maternal", "AB+", "No known drug allergies", "Vikram Sharma · 9845033290", "30 wks"],
  ];

  for (const [abdm_id, name, age, sex, village, origin_facility, phone, risk_category, blood_group, allergies, emergency_contact, gestation_weeks] of patients) {
    state.patients.push({
      id: nextId("patients"),
      abdm_id,
      name,
      age,
      sex,
      village,
      origin_facility,
      phone,
      risk_category,
      blood_group,
      allergies,
      emergency_contact,
      gestation_weeks,
      created_at: formatSqlTimestamp(now),
    });
  }

  const visits = [
    {
      patient_id: 1,
      facility: "Belpur Sub-centre",
      doctor_or_worker: "ASHA Meera / Dr. V. Mehta",
      bp_sys: 148,
      bp_dia: 96,
      hr: 102,
      spo2: 97,
      temp_f: 98.8,
      rbs: null,
      complaint: "Severe headaches & blurred vision (32 weeks gestation)",
      diagnosis: "Suspected Pre-eclampsia",
      prescription: "Labetalol 100mg stat; Magnesium sulfate standby; urgent OB-GYN transfer",
      diagnostics_ordered: "Urine Protein Dipstick, CBC, LFT",
      soap_notes: "S: Severe frontal headache and blurred vision since morning.\nO: BP 148/96 mmHg, SpO2 97%, Temp 98.8°F.\nA: High-risk maternal hypertension, suspected pre-eclampsia.\nP: Stabilize, initiate OB-GYN referral, 108 ambulance dispatched.",
      signed_by: "Dr. V. Mehta",
      risk_category: "Maternal",
      status: "In Call",
      teleconsult_room: "CareAccess-P47-AnitaDevi",
      created_at: t1,
    },
    {
      patient_id: 2,
      facility: "Gaganpur PHC",
      doctor_or_worker: "Dr. A. Sharma",
      bp_sys: 152,
      bp_dia: 94,
      hr: 104,
      spo2: 95,
      temp_f: 98.4,
      rbs: 146,
      complaint: "Chest tightness radiating to left arm",
      diagnosis: "Acute Coronary Syndrome rule-out",
      prescription: "Aspirin 300mg chewed; Sorbitrate 5mg sublingual",
      diagnostics_ordered: "12-Lead ECG, Troponin-I Rapid Test",
      soap_notes: "S: Substernal tightness with left arm discomfort for 30 min.\nO: BP 152/94 mmHg, HR 104 bpm, SpO2 95%.\nA: Rule out ACS.\nP: Urgent ECG and Troponin-I, cardiology standby.",
      signed_by: "Dr. A. Sharma",
      risk_category: "Cardiac",
      status: "Waiting",
      teleconsult_room: "CareAccess-P47-RajeshKumar",
      created_at: t2,
    },
    {
      patient_id: 3,
      facility: "Kasba Sub-centre",
      doctor_or_worker: "ANM Rekha",
      bp_sys: 130,
      bp_dia: 84,
      hr: 78,
      spo2: 98,
      temp_f: 98.6,
      rbs: 218,
      complaint: "Routine diabetic follow-up & tingling in feet",
      diagnosis: "Uncontrolled Type 2 Diabetes",
      prescription: "Metformin 500mg BD; Glimepiride 1mg OD",
      diagnostics_ordered: "HbA1c, Fasting Lipid Profile",
      soap_notes: "S: Mild bilateral foot tingling; adhering to morning dose only.\nO: BP 130/84 mmHg, RBS 218 mg/dL, SpO2 98%.\nA: Suboptimal glycemic control.\nP: Adjust therapy, order HbA1c, schedule ANM review.",
      signed_by: "Dr. A. Sharma",
      risk_category: "Chronic",
      status: "Triage Complete",
      teleconsult_room: "CareAccess-P47-MohanLal",
      created_at: t3,
    },
    {
      patient_id: 4,
      facility: "Rampur Sub-centre",
      doctor_or_worker: "ASHA Suman",
      bp_sys: null,
      bp_dia: null,
      hr: 118,
      spo2: 98,
      temp_f: 101.4,
      rbs: null,
      complaint: "Pediatric consult — 3-year-old infant fever for 2 days",
      diagnosis: "Viral Pyrexia (rule out Malaria)",
      prescription: "Paracetamol Syrup 5ml SOS; ORS hydration",
      diagnostics_ordered: "Rapid Malaria Antigen Kit",
      soap_notes: "S: Intermittent fever for 48 hours; tolerating oral fluids.\nO: Temp 101.4°F, HR 118 bpm, SpO2 98%.\nA: Uncomplicated fever, rule out malaria.\nP: Rapid antigen kit, hydration advice, 24h ASHA follow-up.",
      signed_by: "",
      risk_category: "Child",
      status: "Waiting",
      teleconsult_room: "CareAccess-P47-SunitaBai",
      created_at: t4,
    },
    {
      patient_id: 1,
      facility: "Belpur Sub-centre",
      doctor_or_worker: "ANM Priya",
      bp_sys: 126,
      bp_dia: 82,
      hr: 80,
      spo2: 99,
      temp_f: 98.4,
      rbs: 108,
      complaint: "Routine ANC Checkup (28 weeks)",
      diagnosis: "Mild Gestational Anemia",
      prescription: "Iron & Folic Acid (IFA) 1 tab daily; Calcium 500mg BD",
      diagnostics_ordered: "Hemoglobin check (Hb 10.2 g/dL)",
      soap_notes: "S: Routine third-trimester visit, no danger signs.\nO: BP 126/82 mmHg, Hb 10.2 g/dL.\nA: Mild anemia in pregnancy.\nP: Continue IFA + Calcium, dietary guidance.",
      signed_by: "Dr. V. Mehta",
      risk_category: "Maternal",
      status: "Completed",
      teleconsult_room: "",
      created_at: tPrev,
    },
  ];

  for (const v of visits) {
    const vitalsParts = [];
    if (v.bp_sys && v.bp_dia) vitalsParts.push(`BP ${v.bp_sys}/${v.bp_dia}`);
    if (v.hr) vitalsParts.push(`HR ${v.hr}`);
    if (v.rbs) vitalsParts.push(`RBS ${v.rbs} mg/dL`);
    if (v.spo2) vitalsParts.push(`SpO2 ${v.spo2}%`);
    if (v.temp_f) vitalsParts.push(`Temp ${v.temp_f}°F`);
    const assessment = assessTriage({
      bp_sys: v.bp_sys,
      bp_dia: v.bp_dia,
      spo2: v.spo2,
      temp_f: v.temp_f,
      hr: v.hr,
      rbs: v.rbs,
      complaint: v.complaint,
      risk_category: v.risk_category,
    });

    state.visits.push({
      id: nextId("visits"),
      patient_id: v.patient_id,
      facility: v.facility,
      doctor_or_worker: v.doctor_or_worker,
      bp_sys: v.bp_sys,
      bp_dia: v.bp_dia,
      hr: v.hr,
      spo2: v.spo2,
      temp_f: v.temp_f,
      rbs: v.rbs,
      vitals: vitalsParts.join(" · "),
      complaint: v.complaint,
      diagnosis: v.diagnosis,
      prescription: v.prescription,
      diagnostics_ordered: v.diagnostics_ordered,
      soap_notes: v.soap_notes,
      signed_by: v.signed_by,
      triage_priority: v.status === "Completed" ? "Routine" : assessment.priority,
      triage_score: v.status === "Completed" ? 0 : assessment.score,
      triage_reasons: v.status === "Completed" ? ["Routine antenatal baseline recorded."] : assessment.reasons,
      clinical_protocol: assessment.protocol,
      status: v.status,
      teleconsult_room: v.teleconsult_room,
      created_at: v.created_at,
    });
  }

  const referrals = [
    [1, "Belpur Sub-centre", "District Hospital OB-GYN", "High-Risk Maternal Pre-eclampsia", 3, 1, "Active", "12 min ETA", "Urine dipstick pending at receiving ward; Labetalol 100mg given at SC.", "Urgent", t1],
    [2, "Gaganpur PHC", "District Hospital Cardiology", "Pending ECG & Cardiac Evaluation", 2, 0, "Active", "Standby", "Aspirin 300mg administered; awaiting Troponin-I rapid test before transfer.", "Urgent", t2],
    [5, "Devgarh Sub-centre", "Gaganpur PHC", "Severe Anemia (Hb 7.8 g/dL) in 3rd Trimester", 1, 0, "Active", "Not required", "Patient scheduled for iron sucrose infusion review tomorrow morning.", "Priority", t3],
  ];

  for (const [patient_id, from_facility, to_facility, reason, stage, ambulance_dispatched, status, ambulance_eta, handover_notes, urgency, updated_at] of referrals) {
    state.referrals.push({
      id: nextId("referrals"),
      patient_id,
      from_facility,
      to_facility,
      reason,
      stage,
      ambulance_dispatched,
      status,
      ambulance_eta,
      handover_notes,
      urgency,
      updated_at,
    });
  }

  const inventory = [
    ["Paracetamol 500mg", "Medicine", 85, 850, 25, "PHC Gaganpur", "PCM-26A", "2027-08", "tabs", formatLocalDate(daysOffset(-14))],
    ["Iron & Folic Acid (IFA)", "Medicine", 96, 1200, 30, "PHC Gaganpur", "IFA-11C", "2027-11", "tabs", formatLocalDate(daysOffset(-7))],
    ["Metformin 500mg", "Medicine", 74, 520, 25, "PHC Gaganpur", "MTF-09B", "2027-06", "tabs", formatLocalDate(daysOffset(-21))],
    ["ORS Hydration Packets", "Medicine", 62, 310, 20, "PHC Gaganpur", "ORS-04D", "2027-09", "sachets", formatLocalDate(daysOffset(-18))],
    ["Oxytocin Injection", "Medicine", 18, 14, 25, "PHC Gaganpur", "OXY-88A", "2027-03", "vials", formatLocalDate(daysOffset(-45))],
    ["Rapid Malaria Kits", "Diagnostic", 12, 18, 25, "PHC Gaganpur", "RDT-42K", "2027-04", "kits", formatLocalDate(daysOffset(-52))],
    ["Hemoglobin Test Strips", "Diagnostic", 88, 440, 20, "PHC Gaganpur", "HGB-19F", "2027-10", "strips", formatLocalDate(daysOffset(-10))],
    ["Troponin-I Cardiac Kits", "Diagnostic", 20, 8, 25, "PHC Gaganpur", "TRP-07C", "2027-05", "kits", formatLocalDate(daysOffset(-38))],
  ];

  for (const [item_name, category, stock_percent, units_available, reorder_level, facility, batch_no, expiry_date, unit_label, last_restocked] of inventory) {
    state.inventory.push({
      id: nextId("inventory"),
      item_name,
      category,
      stock_percent,
      units_available,
      reorder_level,
      facility,
      batch_no,
      expiry_date,
      unit_label,
      last_restocked,
    });
  }

  const followups = [
    [1, "Maternal", formatLocalDate(daysOffset(1)), "ASHA Meera", "Check BP twice daily post-teleconsult and confirm OB-GYN receipt", 0, "Urgent", "Home Visit", ""],
    [5, "Maternal", formatLocalDate(daysOffset(2)), "ASHA Kavita", "Confirm iron sucrose infusion appointment at PHC", 0, "Priority", "Sub-Centre", ""],
    [3, "Chronic", formatLocalDate(daysOffset(3)), "ANM Rekha", "Fasting blood glucose & peripheral foot check", 0, "Routine", "Home Visit", ""],
    [4, "Child", formatLocalDate(daysOffset(1)), "ASHA Suman", "Confirm fever resolution & rapid malaria antigen result", 0, "Priority", "Phone", ""],
  ];

  for (const [patient_id, category, due_date, assigned_asha, notes, completed, priority, channel, outcome] of followups) {
    state.followups.push({
      id: nextId("followups"),
      patient_id,
      category,
      due_date,
      assigned_asha,
      notes,
      completed,
      priority,
      channel,
      outcome,
    });
  }

  const audits = [
    ["ASHA Meera", "TRIAGE_URGENT", "Anita Devi (ABDM-91-0248) auto-flagged Urgent (BP 148/96 + blurred vision) · OB-GYN referral created", "danger", t1],
    ["Dr. A. Sharma", "LAB_ORDERED", "12-Lead ECG & Troponin-I ordered for Rajesh Kumar (ABDM-91-0311)", "warning", t2],
    ["PHC Pharmacy", "LOW_STOCK_ALERT", "Rapid Malaria Kits (12%) & Oxytocin Injection (18%) below reorder threshold", "warning", t3],
  ];

  for (const [actor, action, details, severity, created_at] of audits) {
    logAudit(actor, action, details, severity, created_at);
  }
}

export function initDb() {
  if (state.patients.length === 0) {
    seedData();
  }
}

export function resetDb() {
  const fresh = createEmptyState();
  state.patients = fresh.patients;
  state.visits = fresh.visits;
  state.referrals = fresh.referrals;
  state.inventory = fresh.inventory;
  state.followups = fresh.followups;
  state.audit_logs = fresh.audit_logs;
  state.alert_acks = fresh.alert_acks;
  state.notification_dispatches = fresh.notification_dispatches;
  state.seq = fresh.seq;
  seedData();
  logAudit("System Admin", "DEMO_RESET", "Database restored to clean baseline dataset", "info");
}
