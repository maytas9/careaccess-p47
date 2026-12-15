let dashboardData = null;
let currentFilter = "All";
let searchQuery = "";
let isOffline = false;
let currentFHIR = null;
let currentView = "queue";
let currentRole = "doctor";
let ecgAnimId = null;
let simIndex = 0;

const OFFLINE_KEY = "careaccess_offline_triage_queue";

const SIM_ALERTS = [
  {
    name: "Lakshmi Devi",
    age: 26,
    sex: "F",
    village: "Rampur",
    worker: "ASHA Suman",
    risk_category: "Maternal",
    bp_sys: 158,
    bp_dia: 102,
    spo2: 94,
    temp_f: 99.1,
    complaint: "Postpartum bleeding & severe headache — urgent OB-GYN consult needed"
  },
  {
    name: "Ramesh Yadav",
    age: 59,
    sex: "M",
    village: "Kasba",
    worker: "ANM Rekha",
    risk_category: "Cardiac",
    bp_sys: 162,
    bp_dia: 98,
    spo2: 91,
    temp_f: 98.4,
    complaint: "Acute chest tightness & breathless after exertion"
  },
  {
    name: "Aarav Kumar",
    age: 4,
    sex: "M",
    village: "Belpur",
    worker: "ASHA Meera",
    risk_category: "Child",
    bp_sys: 96,
    bp_dia: 62,
    spo2: 90,
    temp_f: 103.6,
    complaint: "Pediatric high fever with rapid breathing — suspected hypoxia"
  }
];

const I18N = {
  en: { brand_sub: "PHC Gaganpur Hub", new_triage: "New Triage", nav_queue: "Triage & Queue", nav_referrals: "Referrals", nav_followups: "Follow-ups", nav_inventory: "Medicine & Labs", nav_quality: "Quality & SLA", sos_btn: "Emergency SOS" },
  hi: { brand_sub: "पीएचसी गगनपुर हब", new_triage: "नया ट्राइएज", nav_queue: "ट्राइएज और कतार", nav_referrals: "रेफरल ट्रैकर", nav_followups: "फॉलो-अप", nav_inventory: "दवा और लैब", nav_quality: "गुणवत्ता स्कोरकार्ड", sos_btn: "आपातकालीन SOS" },
  kn: { brand_sub: "PHC ಗಗನ್‌ಪುರ ಹಬ್", new_triage: "ಹೊಸ ಟ್ರಯಾಜ್", nav_queue: "ಟ್ರಯಾಜ್ ಸರತಿ", nav_referrals: "ರೆಫರಲ್‌ಗಳು", nav_followups: "ಫಾಲೋ-ಅಪ್", nav_inventory: "ಔಷಧಿ ಮತ್ತು ಲ್ಯಾಬ್", nav_quality: "ಗುಣಮಟ್ಟ ಸ್ಕೋರ್", sos_btn: "ತುರ್ತು SOS" }
};

function showToast(msg, type = "info") {
  const c = document.getElementById("toastContainer");
  const el = document.createElement("div");
  const border =
    type === "danger"
      ? "border-rose-500/50 text-rose-500"
      : type === "success"
      ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
      : "border-[var(--border-strong)] text-[var(--text)]";
  el.className = `px-4 py-2.5 rounded-lg border bg-[var(--bg)] shadow-lg text-xs font-medium view-animate max-w-sm ${border}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 250); }, 3400);
}

function animateNumber(id, target, suffix = "") {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  const duration = 350;
  const startTime = performance.now();
  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    el.textContent = Math.round(start + (target - start) * progress) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function setRole(role) {
  currentRole = role;
  const isAsha = role === "asha";
  document.getElementById("doctorWorkspace").classList.toggle("hidden", isAsha);
  document.getElementById("ashaWorkspace").classList.toggle("hidden", !isAsha);
  document.getElementById("mobileBottomNav").classList.toggle("hidden", isAsha);
  document.getElementById("viewHeading").textContent = isAsha
    ? "ASHA Frontline Field Mode"
    : getViewTitle(currentView);

  document.querySelectorAll(".role-btn").forEach((b) => {
    const active = b.dataset.role === role;
    b.className = active
      ? "role-btn px-2 py-1 rounded-md font-medium btn-primary"
      : "role-btn px-2 py-1 rounded-md font-medium text-[var(--text-2)]";
  });
  lucide.createIcons();
}

function getViewTitle(view) {
  return {
    queue: "Triage & Teleconsultation Queue",
    referrals: "Continuity of Care & Referral Pipeline",
    followups: "High-Risk Patient Follow-Ups (ASHA / ANM)",
    inventory: "PHC Medicine & Diagnostic Stock",
    quality: "Facility Quality & SLA Scorecard"
  }[view] || "CareAccess Hub";
}

function switchView(view) {
  if (currentRole === "asha") setRole("doctor");
  currentView = view;
  document.getElementById("viewHeading").textContent = getViewTitle(view);
  document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
  const activeEl = document.getElementById(`view-${view}`);
  activeEl.classList.remove("hidden", "view-animate");
  void activeEl.offsetWidth;
  activeEl.classList.add("view-animate");

  document.querySelectorAll(".nav-btn, .mobile-nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === view);
  });
  if (view === "quality" && dashboardData) renderQuality();
    renderAuditLogs();
}

function setLanguage(lang) {
  const dict = I18N[lang] || I18N.en;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (dict[k]) el.textContent = dict[k];
  });
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const active = btn.dataset.lang === lang;
    btn.className = active ? "lang-btn px-2 py-1 rounded-md font-medium btn-primary" : "lang-btn px-2 py-1 rounded-md font-medium text-[var(--text-2)]";
  });
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  document.getElementById("themeIcon").setAttribute("data-lucide", isDark ? "sun" : "moon");
  lucide.createIcons();
}

function updateLiveSeverity() {
  const f = new FormData(document.getElementById("triageForm"));
  const sys = Number(f.get("bp_sys") || 0);
  const dia = Number(f.get("bp_dia") || 0);
  const spo2 = Number(f.get("spo2") || 100);
  const temp = Number(f.get("temp_f") || 98.6);
  const risk = f.get("risk_category");
  const text = (f.get("complaint") || "").toLowerCase();
  const flags = ["chest", "bleeding", "hemorrhage", "seizure", "unconscious", "blurred", "severe headache", "breathless", "hypoxia"];

  let p = "Routine";
  if (sys >= 145 || dia >= 95 || (spo2 > 0 && spo2 < 92) || temp >= 103 || flags.some((w) => text.includes(w))) p = "Urgent";
  else if (sys >= 135 || (spo2 > 0 && spo2 < 95) || temp >= 101 || risk === "Maternal" || risk === "Cardiac") p = "Priority";

  const badge = document.getElementById("livePriorityBadge");
  badge.textContent = p;
  badge.className = `px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all ${p === "Urgent" ? "pill-urgent" : p === "Priority" ? "pill-priority" : "pill-routine"}`;
}

async function loadDashboard() {
  try {
    const res = await fetch("/api/dashboard");
    dashboardData = await res.json();
    const k = dashboardData.kpis;

    animateNumber("kpiTeleconsults", k.teleconsults_today);
    animateNumber("kpiWaiting", k.waiting_queue);
    animateNumber("kpiReferrals", k.active_referrals);
    animateNumber("kpiFollowups", k.pending_followups);
    animateNumber("kpiStock", k.stock_health, "%");
    document.getElementById("kpiUrgentSub").textContent = `${k.urgent_cases} urgent`;
    document.getElementById("kpiLowStockSub").textContent = `${k.low_stock_count} low`;

    document.getElementById("badgeQueue").textContent = dashboardData.queue.length;
    document.getElementById("badgeReferrals").textContent = k.active_referrals;
    document.getElementById("badgeFollowups").textContent = k.pending_followups;
    document.getElementById("badgeLowStock").textContent = k.low_stock_count > 0 ? `${k.low_stock_count} low` : "";

    renderQueue();
    renderReferrals();
    renderFollowups();
    renderInventory();
    renderQuality();
    document.getElementById("sosPatientSelect").innerHTML = (dashboardData.patients || [])
      .map((p) => `<option value="${p.id}">${p.name} (${p.abdm_id} · ${p.village})</option>`).join("");
    lucide.createIcons();
  } catch (err) {
    console.error(err);
    showToast("Offline or server unreachable — cached mode active.", "info");
  }
}

function setPriorityFilter(p) {
  currentFilter = p;
  document.querySelectorAll(".filter-pill").forEach((el) => {
    const active = el.textContent.trim() === p;
    el.className = active ? "filter-pill px-3 py-1.5 rounded-lg btn-primary font-medium" : "filter-pill px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)]";
  });
  renderQueue();
}

function renderQueue() {
  let rows = dashboardData.queue || [];
  if (currentFilter !== "All") rows = rows.filter((r) => r.triage_priority === currentFilter);
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.abdm_id.toLowerCase().includes(q) || r.village.toLowerCase().includes(q));
  }
  const tbody = document.getElementById("queueTableBody");
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="py-10 text-center text-xs text-[var(--text-3)]">No patients in this view.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map((r, i) => {
    const pill = r.triage_priority === "Urgent" ? "pill-urgent" : r.triage_priority === "Priority" ? "pill-priority" : "pill-routine";
    return `
      <tr style="animation-delay:${i * 30}ms" class="row-animate hover:bg-[var(--bg-hover)] transition">
        <td class="py-3.5 px-4">
          <div class="font-semibold text-[var(--text)]">${r.name} <span class="text-xs font-normal text-[var(--text-3)]">${r.age}${r.sex}</span></div>
          <div class="font-mono text-[11px] text-[var(--text-3)]">${r.abdm_id}</div>
        </td>
        <td class="py-3.5 px-4 text-xs text-[var(--text-2)]">
          <div>${r.origin_facility}</div>
          <div class="text-[11px] text-[var(--text-3)]">${r.status}</div>
        </td>
        <td class="py-3.5 px-4"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${pill}">${r.triage_priority}</span></td>
        <td class="py-3.5 px-4 text-xs max-w-xs">
          <div class="font-mono text-[11.5px] text-[var(--text)]">${r.vitals}</div>
          <div class="text-[var(--text-2)] truncate mt-0.5">${r.complaint}</div>
        </td>
        <td class="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
          <button onclick="openEHRDrawer(${r.patient_id})" class="px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-medium">EHR</button>
          <button onclick="openTeleDrawer(${r.id})" class="btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold">Consult</button>
        </td>
      </tr>`;
  }).join("");
}

function renderReferrals() {
  const stages = ["Sub-Centre", "PHC Hub", "Specialist", "District Hosp"];
  document.getElementById("referralList").innerHTML = (dashboardData.referrals || []).map((ref) => `
    <div class="p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="font-semibold text-sm">${ref.name}</span>
          <span class="font-mono text-[11px] text-[var(--text-3)] ml-2">${ref.abdm_id}</span>
          <p class="text-xs text-[var(--text-2)] mt-0.5">${ref.from_facility} → ${ref.to_facility} · ${ref.reason}</p>
        </div>
        <div class="flex items-center gap-2">
          ${ref.ambulance_dispatched ? `<span class="text-[11px] px-2 py-0.5 rounded-full pill-urgent font-medium">108 Ambulance</span>` : ""}
          ${ref.stage < 4 ? `<button onclick="advanceReferral(${ref.id})" class="btn-primary px-3 py-1.5 rounded-lg text-xs font-medium">Advance Stage →</button>` : `<span class="text-xs font-semibold text-emerald-600">Completed</span>`}
        </div>
      </div>
      <div class="flex items-center gap-2">
        ${stages.map((s, idx) => {
          const done = ref.stage >= idx + 1;
          return `<div class="flex-1">
            <div class="h-1.5 rounded-full ${done ? "bg-[var(--accent)]" : "bg-[var(--border)]"} transition-all duration-500"></div>
            <div class="text-[11px] mt-1.5 ${done ? "text-[var(--text)] font-medium" : "text-[var(--text-3)]"}">${s}</div>
          </div>`;
        }).join("")}
      </div>
    </div>`).join("");
}

function renderFollowups() {
  const html = (dashboardData.followups || []).map((f) => `
    <div class="p-4 flex items-center justify-between gap-4 ${f.completed ? "opacity-50" : ""}">
      <div>
        <div class="flex items-center gap-2">
          <span class="font-semibold text-sm ${f.completed ? "line-through" : ""}">${f.name}</span>
          <span class="text-[11px] px-2 py-0.5 rounded-full pill-priority font-medium">${f.category}</span>
        </div>
        <p class="text-xs text-[var(--text-2)] mt-0.5">${f.notes}</p>
        <p class="font-mono text-[11px] text-[var(--text-3)] mt-0.5">${f.assigned_asha} · Due ${f.due_date} · ${f.village}</p>
      </div>
      <button onclick="toggleFollowup(${f.id})" class="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-medium shrink-0">${f.completed ? "Done ✓" : "Mark Done"}</button>
    </div>`).join("");

  document.getElementById("followupList").innerHTML = html;
  document.getElementById("ashaFollowupList").innerHTML = html;
}

function renderInventory() {
  document.getElementById("inventoryList").innerHTML = (dashboardData.inventory || []).map((item) => {
    const low = item.stock_percent <= item.reorder_level;
    return `
      <div class="p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
        <div class="min-w-[180px]">
          <div class="font-medium text-sm">${item.item_name}</div>
          <div class="text-[11px] text-[var(--text-3)]">${item.category} · ${item.units_available} units</div>
        </div>
        <div class="flex-1 min-w-[140px] max-w-md flex items-center gap-3">
          <div class="flex-1 h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div class="h-full rounded-full transition-all duration-300 ${low ? "bg-rose-500" : "bg-[var(--accent)]"}" style="width:${item.stock_percent}%"></div>
          </div>
          <span class="font-mono text-xs w-10 text-right ${low ? "text-rose-500 font-semibold" : "text-[var(--text-2)]"}">${item.stock_percent}%</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="adjustStock(${item.id}, -10)" class="w-7 h-7 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-hover)] text-sm">-</button>
          <button onclick="adjustStock(${item.id}, 10)" class="w-7 h-7 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-hover)] text-sm">+</button>
        </div>
      </div>`;
  }).join("");
}

function renderQuality() {
  const q = dashboardData?.quality;
  if (!q) return;

  const cards = [
    { label: "Referral Pipeline", pct: q.referral_progress_pct, sub: "Sub-Centre → District", color: "#0d9488" },
    { label: "Follow-Up Coverage", pct: q.followup_coverage_pct, sub: "Maternal & Chronic", color: "#f59e0b" },
    { label: "Stock Readiness", pct: q.stock_readiness_pct, sub: "Essential Medicines", color: "#10b981" },
    { label: "Teleconsult SLA", pct: q.teleconsult_sla_pct, sub: "Under 15m response", color: "#6366f1" }
  ];

  const circumference = 2 * Math.PI * 26;
  document.getElementById("qualityRings").innerHTML = cards.map((c) => {
    const offset = circumference - (c.pct / 100) * circumference;
    return `
      <div class="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex items-center gap-4">
        <div class="relative w-16 h-16 shrink-0">
          <svg class="w-16 h-16" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="26" fill="none" stroke="var(--border)" stroke-width="5"></circle>
            <circle cx="32" cy="32" r="26" fill="none" stroke="${c.color}" stroke-width="5" stroke-linecap="round"
              stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" class="ring-circle"></circle>
          </svg>
          <span class="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold">${c.pct}%</span>
        </div>
        <div class="min-w-0">
          <div class="font-semibold text-xs truncate">${c.label}</div>
          <div class="text-[11px] text-[var(--text-3)] mt-0.5">${c.sub}</div>
        </div>
      </div>`;
  }).join("");

  document.getElementById("avgWaitBadge").textContent = `Avg Wait: ${q.avg_wait_minutes} min`;
  const maxP = Math.max(...q.subcentres.map((s) => s.patients), 1);
  document.getElementById("subcentreBreakdown").innerHTML = q.subcentres.map((s) => `
    <div class="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
      <div class="min-w-[160px] font-medium">${s.facility}</div>
      <div class="flex-1 max-w-sm h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
        <div class="h-full rounded-full bg-[var(--accent)]" style="width:${Math.round((s.patients / maxP) * 100)}%"></div>
      </div>
      <div class="font-mono text-[11px] text-[var(--text-2)] whitespace-nowrap">
        ${s.patients} patient(s) ${s.urgent > 0 ? `<span class="text-rose-500 font-semibold ml-1">· ${s.urgent} urgent</span>` : ""}
      </div>
    </div>`).join("");
}

function openDrawer() {
  const d = document.getElementById("sideDrawer");
  d.classList.remove("hidden");
  requestAnimationFrame(() => d.classList.add("drawer-open"));
}

function closeDrawer() {
  if (ecgAnimId) { cancelAnimationFrame(ecgAnimId); ecgAnimId = null; }
  const d = document.getElementById("sideDrawer");
  d.classList.remove("drawer-open");
  setTimeout(() => { d.classList.add("hidden"); document.getElementById("drawerBody").innerHTML = ""; }, 280);
}

function buildQRSvg(payload) {
  try {
    const qr = qrcode(0, "M");
    qr.addData(payload);
    qr.make();
    return qr.createSvgTag({ cellSize: 3, margin: 2 });
  } catch {
    return `<div class="p-3 border border-zinc-300 font-mono text-[10px]">QR:${payload}</div>`;
  }
}

function openPrintSlip(patient, visit) {
  const qrPayload = `ABDM:${patient.abdm_id}|${patient.name}|${visit?.diagnosis || "Consult"}|PHC-Gaganpur`;
  const qrSvg = buildQRSvg(qrPayload);

  document.getElementById("printSlipArea").innerHTML = `
    <div class="flex items-start justify-between border-b border-zinc-200 pb-4">
      <div>
        <div class="text-base font-bold tracking-tight">CareAccess [P47] · PHC Gaganpur Hub</div>
        <div class="text-[11px] text-zinc-500">Public Health Continuity Slip · ABDM / HL7-FHIR Aligned</div>
      </div>
      <div class="text-right font-mono text-[11px] text-zinc-500">
        <div>${new Date().toLocaleDateString()}</div>
        <div class="font-semibold text-zinc-900">${patient.abdm_id}</div>
      </div>
    </div>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-8 space-y-1.5">
        <div class="text-sm font-bold">${patient.name} <span class="font-normal text-zinc-500">(${patient.age}${patient.sex})</span></div>
        <div class="text-zinc-600">Village: <strong>${patient.village}</strong> · Origin: ${patient.origin_facility}</div>
        <div class="text-zinc-600">Risk Category: <strong>${patient.risk_category}</strong></div>
        ${visit ? `<div class="font-mono text-[11px] bg-zinc-100 px-2.5 py-1.5 rounded-md mt-2">${visit.vitals}</div>` : ""}
      </div>
      <div class="col-span-4 flex flex-col items-center">
        <div class="p-1.5 border border-zinc-200 rounded-lg bg-white">${qrSvg}</div>
        <span class="font-mono text-[9px] text-zinc-500 mt-1">SCAN FOR ABDM ID</span>
      </div>
    </div>

    ${visit ? `
    <div class="border-t border-zinc-200 pt-4 space-y-2.5">
      <div><span class="text-zinc-500 uppercase text-[10px] font-semibold">Chief Complaint</span><p class="mt-0.5">${visit.complaint}</p></div>
      <div><span class="text-zinc-500 uppercase text-[10px] font-semibold">Clinical Diagnosis</span><p class="mt-0.5 font-semibold">${visit.diagnosis || "Pending specialist evaluation"}</p></div>
      <div><span class="text-zinc-500 uppercase text-[10px] font-semibold">Digital Prescription (Rx)</span><p class="mt-0.5 whitespace-pre-line">${visit.prescription || "As advised during consultation"}</p></div>
      <div><span class="text-zinc-500 uppercase text-[10px] font-semibold">Diagnostics / Labs Ordered</span><p class="mt-0.5">${visit.diagnostics_ordered || "None"}</p></div>
    </div>` : ""}

    <div class="border-t border-zinc-200 pt-4 flex items-center justify-between text-[11px] text-zinc-500">
      <span>Digitally Verified · PHC Gaganpur Teleconsult Desk</span>
      <span class="font-mono">Dr. A. Sharma / Dr. V. Mehta</span>
    </div>
  `;
  openModal("rxPrintModal");
  lucide.createIcons();
}

let lastEhrData = null;

async function openEHRDrawer(patientId) {
  const res = await fetch(`/api/patients/${patientId}/record`);
  const data = await res.json();
  lastEhrData = data;
  currentFHIR = data.fhir_bundle;
  const p = data.patient;

  document.getElementById("drawerTitle").textContent = p.name;
  document.getElementById("drawerBadge").textContent = p.abdm_id;
  document.getElementById("drawerBody").innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)]">
      <div class="text-xs text-[var(--text-2)]">${p.age}${p.sex} · ${p.village} (${p.origin_facility}) · Risk: <strong>${p.risk_category}</strong></div>
      <div class="flex items-center gap-2">
        <button onclick="openPrintSlip(lastEhrData.patient, lastEhrData.visits[0])" class="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-medium">ABDM QR / Print Rx</button>
        <button onclick="downloadFHIR()" class="btn-primary px-3 py-1.5 rounded-lg text-xs font-medium">FHIR JSON</button>
      </div>
    </div>
    <div class="space-y-4">
      ${data.visits.map((v) => `
        <div class="pl-4 border-l-2 border-[var(--border-strong)] space-y-1 text-xs">
          <div class="flex justify-between"><span class="font-semibold">${v.facility}</span><span class="font-mono text-[11px] text-[var(--text-3)]">${v.created_at}</span></div>
          <div class="font-mono text-[11px] text-[var(--text-2)]">${v.vitals}</div>
          <p class="text-[var(--text-2)]">${v.complaint}</p>
          ${v.diagnosis ? `<p><strong>Dx:</strong> ${v.diagnosis}</p>` : ""}
          ${v.prescription ? `<p><strong>Rx:</strong> ${v.prescription}</p>` : ""}
        </div>`).join("")}
    </div>`;
  openDrawer();
}

function openTeleDrawer(visitId) {
  const v = (dashboardData.queue || []).find((x) => x.id === visitId);
  if (!v) return;
  const room = v.teleconsult_room || `CareAccess-P47-${v.id}`;
  document.getElementById("drawerTitle").textContent = `Teleconsult · ${v.name}`;
  document.getElementById("drawerBadge").textContent = v.triage_priority;
  document.getElementById("drawerBody").innerHTML = `
    <div class="rounded-xl border border-[var(--border)] bg-[#09090b] p-3 space-y-1.5">
      <div class="flex items-center justify-between text-[11px] font-mono">
        <span class="text-emerald-400 flex items-center gap-1.5"><span class="live-dot bg-emerald-400"></span> LIVE VITALS STREAM</span>
        <span class="text-emerald-400 font-semibold">${v.triage_priority === "Urgent" ? "118 BPM · ALERT" : v.triage_priority === "Priority" ? "98 BPM · ELEVATED" : "74 BPM · NORMAL"}</span>
      </div>
      <canvas id="ecgCanvas" width="480" height="72" class="w-full h-[72px] rounded"></canvas>
    </div>
    <div class="rounded-xl overflow-hidden border border-[var(--border)] bg-black">
      <iframe src="https://meet.jit.si/${encodeURIComponent(room)}#config.prejoinPageEnabled=false" allow="camera; microphone; fullscreen" class="w-full h-60 border-0"></iframe>
    </div>
    <form onsubmit="savePrescription(event, ${v.id})" class="space-y-3 text-xs">
      <div><label class="block text-[var(--text-2)] mb-1">Diagnosis</label><input id="rxDx" value="${v.diagnosis || ""}" class="input-clean" /></div>
      <div><label class="block text-[var(--text-2)] mb-1">Digital Prescription (Rx)</label><textarea id="rxMed" rows="3" class="input-clean">${v.prescription || ""}</textarea></div>
      <div><label class="block text-[var(--text-2)] mb-1">Labs Ordered</label><input id="rxLab" value="${v.diagnostics_ordered || ""}" class="input-clean" /></div>
      <div><label class="block text-[var(--text-2)] mb-1">Status</label>
        <select id="rxStat" class="input-clean"><option ${v.status==="In Call"?"selected":""}>In Call</option><option ${v.status==="Triage Complete"?"selected":""}>Triage Complete</option><option value="Completed">Completed (Close)</option></select>
      </div>
      <div class="flex gap-2">
        <button type="button" onclick="printCurrentTeleRx(${v.id})" class="px-3.5 py-2.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] font-medium">Print QR Rx</button>
        <button type="submit" class="btn-primary flex-1 py-2.5 rounded-lg font-semibold">Save Digital Rx &amp; Update EHR</button>
      </div>
    </form>`;
  openDrawer();
  startECG(v.triage_priority);
}

function printCurrentTeleRx(visitId) {
  const v = (dashboardData.queue || []).find((x) => x.id === visitId);
  if (!v) return;
  const draftVisit = {
    ...v,
    diagnosis: document.getElementById("rxDx").value,
    prescription: document.getElementById("rxMed").value,
    diagnostics_ordered: document.getElementById("rxLab").value
  };
  openPrintSlip(v, draftVisit);
}

async function savePrescription(e, visitId) {
  e.preventDefault();
  await fetch(`/api/visits/${visitId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diagnosis: document.getElementById("rxDx").value,
      prescription: document.getElementById("rxMed").value,
      diagnostics_ordered: document.getElementById("rxLab").value,
      status: document.getElementById("rxStat").value
    })
  });
  closeDrawer();
  showToast("Digital Rx saved to longitudinal EHR.", "success");
  loadDashboard();
}

function downloadFHIR() {
  if (!currentFHIR) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(currentFHIR, null, 2)], { type: "application/json" }));
  a.download = `${currentFHIR.patient.id}-FHIR.json`;
  a.click();
  showToast("ABDM / HL7-FHIR JSON exported.", "success");
}

function openModal(id) { const el = document.getElementById(id); el.classList.remove("hidden"); el.classList.add("flex"); }
function closeModal(id) { const el = document.getElementById(id); el.classList.add("hidden"); el.classList.remove("flex"); }
function openTriageModal() { openModal("triageModal"); updateLiveSeverity(); }
function openSOSModal() { openModal("sosModal"); }

function getOfflineQueue() { try { return JSON.parse(localStorage.getItem(OFFLINE_KEY) || "[]"); } catch { return []; } }
function updateOfflineBadge() {
  const n = getOfflineQueue().length;
  const b = document.getElementById("offlineCountBadge");
  b.textContent = n; b.classList.toggle("hidden", n === 0);
  document.querySelectorAll(".offline-count-badge").forEach((el) => { el.textContent = n; el.classList.toggle("hidden", n === 0); });
}

function toggleOfflineMode() {
  isOffline = !isOffline;
  document.getElementById("connDot").className = `live-dot ${isOffline ? "bg-amber-500" : "bg-emerald-500"}`;
  document.getElementById("connLabel").textContent = isOffline ? "Offline Mode" : "Low-Bandwidth Sync";
  document.querySelectorAll(".conn-dot").forEach((el) => el.className = `conn-dot live-dot ${isOffline ? "bg-amber-500" : "bg-emerald-500"}`);
  document.querySelectorAll(".conn-label").forEach((el) => el.textContent = isOffline ? "Offline Mode" : "Low-Bandwidth Sync");
  const ashaStatus = document.getElementById("ashaOfflineStatus");
  if (ashaStatus) {
    ashaStatus.textContent = isOffline ? "OFFLINE" : "ONLINE";
    ashaStatus.className = `font-mono text-[11px] ${isOffline ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"}`;
  }
  const b = document.getElementById("syncBanner");
  b.classList.toggle("hidden", !isOffline); b.classList.toggle("flex", isOffline);
  if (!isOffline) syncOfflineNow();
}

async function syncOfflineNow() {
  const q = getOfflineQueue();
  if (!q.length) return;
  const res = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: q }) });
  const data = await res.json();
  if (data.ok) { localStorage.removeItem(OFFLINE_KEY); updateOfflineBadge(); showToast(`Synced ${data.synced_count} offline triage(s).`, "success"); loadDashboard(); }
}

async function submitTriage(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  if (isOffline) {
    const q = getOfflineQueue(); q.push(payload);
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(q));
    updateOfflineBadge(); closeModal("triageModal"); e.target.reset();
    showToast("Queued locally (Offline Mode).", "info"); return;
  }
  const res = await fetch("/api/triage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json();
  if (data.ok) { closeModal("triageModal"); e.target.reset(); showToast(`Logged · Priority: ${data.priority}`, data.priority === "Urgent" ? "danger" : "success"); loadDashboard(); }
}

async function simulateIncomingAlert() {
  const sample = SIM_ALERTS[simIndex % SIM_ALERTS.length];
  simIndex++;
  const res = await fetch("/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sample)
  });
  const data = await res.json();
  if (data.ok) {
    if (currentRole === "doctor") switchView("queue");
    triggerMapSOSPulse(`🚨 Incoming ${sample.village} SC Alert: ${sample.name} (${data.priority})`);
    showToast(`Incoming Alert from ${sample.village} SC: ${sample.name} auto-flagged ${data.priority}!`, "danger");
    loadDashboard();
  }
}

async function advanceReferral(id) { await fetch(`/api/referrals/${id}/advance`, { method: "POST" }); showToast("Referral stage updated.", "success"); loadDashboard(); }
async function toggleFollowup(id) { await fetch(`/api/followups/${id}/toggle`, { method: "POST" }); loadDashboard(); }
async function adjustStock(id, delta) { await fetch(`/api/inventory/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ delta }) }); loadDashboard(); }
async function triggerSOS() {
  const res = await fetch("/api/sos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ patient_id: Number(document.getElementById("sosPatientSelect").value) }) });
  const data = await res.json();
  closeModal("sosModal"); showToast(data.message, "danger"); triggerMapSOSPulse("🚨 108 Ambulance Dispatched → District Hospital"); loadDashboard();
}

function startECG(priority) {
  const canvas = document.getElementById("ecgCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  const color = priority === "Urgent" ? "#f43f5e" : priority === "Priority" ? "#f59e0b" : "#10b981";
  const speed = priority === "Urgent" ? 3.2 : priority === "Priority" ? 2.4 : 1.7;
  let x = 0, phase = 0, prevX = 0, prevY = h / 2;

  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, w, h);

  function ecgY(t) {
    const p = t % 1;
    if (p > 0.10 && p < 0.16) return -6 * Math.sin(((p - 0.10) / 0.06) * Math.PI);
    if (p > 0.22 && p < 0.25) return 7;
    if (p >= 0.25 && p < 0.29) return -28;
    if (p >= 0.29 && p < 0.33) return 12;
    if (p > 0.42 && p < 0.54) return -9 * Math.sin(((p - 0.42) / 0.12) * Math.PI);
    return 0;
  }

  function frame() {
    ctx.fillStyle = "rgba(9, 9, 11, 0.08)";
    ctx.fillRect(x, 0, 14, h);
    phase += 0.012 * speed;
    const nextX = (x + speed) % w;
    const nextY = h / 2 + ecgY(phase);
    if (nextX > prevX) {
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(prevX, prevY); ctx.lineTo(nextX, nextY); ctx.stroke();
    }
    prevX = nextX; prevY = nextY; x = nextX;
    ecgAnimId = requestAnimationFrame(frame);
  }
  ecgAnimId = requestAnimationFrame(frame);
}

function filterByVillage(village) {
  searchQuery = village;
  document.getElementById("queueSearch").value = village;
  document.getElementById("mapStatusText").textContent = village ? `Filtered: ${village} Sub-Centre` : "All Sub-Centres synced · 350 kbps";
  renderQueue();
}

function triggerMapSOSPulse(statusMsg) {
  const dot = document.getElementById("sosPulseDot");
  const motion = document.getElementById("sosMotion");
  if (dot && motion) {
    dot.setAttribute("opacity", "1");
    motion.beginElement();
    document.getElementById("mapStatusText").textContent = statusMsg || "🚨 108 Ambulance Dispatched → District Hospital";
    setTimeout(() => dot.setAttribute("opacity", "0"), 6800);
  }
}

function startVoiceTriage() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) { showToast("Voice dictation requires Chrome/Edge.", "info"); return; }
  const btn = document.getElementById("voiceMicBtn");
  const rec = new SpeechRec();
  rec.lang = "en-IN";
  btn.classList.add("mic-recording");
  btn.querySelector("span").textContent = "Listening...";
  rec.onresult = (e) => {
    const box = document.querySelector('#triageForm textarea[name="complaint"]');
    box.value = (box.value ? box.value + " " : "") + e.results[0][0].transcript;
    updateLiveSeverity();
  };
  rec.onend = () => {
    btn.classList.remove("mic-recording");
    btn.querySelector("span").textContent = "Voice Dictate";
  };
  rec.start();
}

function openCmdPalette() {
  openModal("cmdModal");
  const input = document.getElementById("cmdInput");
  input.value = ""; input.focus();
  renderCmdResults("");
}

function renderCmdResults(q) {
  const actions = [
    { label: "⚡ Simulate Incoming Sub-Centre Emergency Alert", run: () => { closeModal("cmdModal"); simulateIncomingAlert(); } },
    { label: "Log New Digital Triage (Voice Ready)", run: () => { closeModal("cmdModal"); openTriageModal(); } },
    { label: "Switch to ASHA Frontline Field Mode", run: () => { closeModal("cmdModal"); setRole("asha"); } },
    { label: "Open Facility Quality & SLA Scorecard", run: () => { closeModal("cmdModal"); switchView("quality"); } },
    { label: "Toggle Offline / Low-Bandwidth Mode", run: () => { closeModal("cmdModal"); toggleOfflineMode(); } },
    { label: "Trigger Emergency 108 SOS Escalation", run: () => { closeModal("cmdModal"); openSOSModal(); } },
    { label: "↺ Reset Demo Database to Fresh Baseline", run: () => { closeModal("cmdModal"); resetDemoData(); } },
    ...(dashboardData?.patients || []).map((p) => ({ label: `Open EHR: ${p.name} (${p.abdm_id})`, run: () => { closeModal("cmdModal"); openEHRDrawer(p.id); } }))
  ].filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));

  const box = document.getElementById("cmdResults");
  box.innerHTML = "";
  actions.forEach((a) => {
    const btn = document.createElement("button");
    btn.className = "w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text)] transition";
    btn.textContent = a.label;
    btn.onclick = a.run;
    box.appendChild(btn);
  });
}

document.getElementById("cmdInput").addEventListener("input", (e) => renderCmdResults(e.target.value));
document.getElementById("queueSearch").addEventListener("input", (e) => { searchQuery = e.target.value.trim(); renderQueue(); });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmdPalette(); }
  if (e.key === "Escape") { closeModal("cmdModal"); closeModal("triageModal"); closeModal("sosModal"); closeModal("rxPrintModal"); closeDrawer(); }
});

document.addEventListener("DOMContentLoaded", () => {
  updateOfflineBadge();
  loadDashboard();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
});


function renderAuditLogs() {
  const box = document.getElementById("auditLogList");
  if (!box) return;
  const logs = dashboardData?.audit_logs || [];
  if (!logs.length) {
    box.innerHTML = `<div class="p-4 text-xs text-[var(--text-3)]">No audit events recorded yet.</div>`;
    return;
  }
  box.innerHTML = logs.map((l) => {
    const badge = l.severity === "danger" ? "pill-urgent" : l.severity === "warning" ? "pill-priority" : "pill-routine";
    return `
      <div class="px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs">
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center gap-2">
            <span class="font-mono text-[10px] px-2 py-0.5 rounded-full font-semibold ${badge}">${l.action}</span>
            <span class="font-medium text-[var(--text)]">${l.actor}</span>
          </div>
          <p class="text-[var(--text-2)] truncate">${l.details}</p>
        </div>
        <span class="font-mono text-[10.5px] text-[var(--text-3)] shrink-0">${l.created_at}</span>
      </div>`;
  }).join("");
}

async function resetDemoData() {
  const res = await fetch("/api/demo/reset", { method: "POST" });
  const data = await res.json();
  if (data.ok) {
    localStorage.removeItem(OFFLINE_KEY);
    updateOfflineBadge();
    showToast(data.message, "success");
    loadDashboard();
  }
}
