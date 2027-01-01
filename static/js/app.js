let dashboardData = null;
let currentFilter = "All";
let currentRefFilter = "All";
let currentFollowupFilter = "Pending";
let currentInvFilter = "All";
let currentAlertFilter = "all";
let searchQuery = "";
let isOffline = false;
let currentFHIR = null;
let lastEhrData = null;
let currentView = "queue";
let currentRole = "doctor";
let currentLang = "en";
let ecgAnimId = null;
let simIndex = 0;
let activeTeleVisitId = null;

const OFFLINE_KEY = "careaccess_offline_triage_queue";
const LANG_KEY = "careaccess_lang";
let rxMatchTimer = null;
let autoRefreshTimer = null;

const TRIAGE_SAMPLES = {
  preeclampsia: {
    name: "Rekha Kumari",
    age: 27,
    sex: "F",
    risk_category: "Maternal",
    bp_sys: 156,
    bp_dia: 100,
    hr: 106,
    spo2: 96,
    temp_f: 98.8,
    rbs: 112,
    village: "Belpur",
    worker: "ASHA Meera",
    allergies: "None known",
    complaint: "Severe headache and blurred vision at 33 weeks gestation",
  },
  cardiac: {
    name: "Harish Verma",
    age: 58,
    sex: "M",
    risk_category: "Cardiac",
    bp_sys: 164,
    bp_dia: 98,
    hr: 122,
    spo2: 91,
    temp_f: 98.4,
    rbs: 168,
    village: "Kasba",
    worker: "ANM Rekha",
    allergies: "Aspirin checked safe",
    complaint: "Acute chest tightness radiating to left arm and breathless",
  },
  fever: {
    name: "Anaya Singh",
    age: 5,
    sex: "F",
    risk_category: "Child",
    bp_sys: "",
    bp_dia: "",
    hr: 126,
    spo2: 94,
    temp_f: 103.2,
    rbs: "",
    village: "Rampur",
    worker: "ASHA Suman",
    allergies: "None known",
    complaint: "High fever for 3 days with rapid breathing and lethargy",
  },
};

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
    hr: 112,
    spo2: 94,
    temp_f: 99.1,
    complaint: "Postpartum bleeding and severe headache — urgent OB-GYN consult needed",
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
    hr: 124,
    spo2: 91,
    temp_f: 98.4,
    complaint: "Acute chest tightness and breathless after exertion",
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
    hr: 132,
    spo2: 90,
    temp_f: 103.6,
    complaint: "Pediatric high fever with rapid breathing — suspected hypoxia",
  },
];

const I18N = {
  en: {
    brand_sub: "PHC Gaganpur Hub",
    new_triage: "New Triage",
    nav_queue: "Triage Queue",
    nav_referrals: "Referrals",
    nav_followups: "Follow-Ups",
    nav_inventory: "Pharmacy & Labs",
    nav_rules: "Clinical Rules",
    nav_quality: "Quality & Audit",
    sos_btn: "Emergency 108 SOS",
    simulate_alert: "Simulate Alert",
    kpi_consults: "Consults Today",
    kpi_waiting: "Waiting Queue",
    kpi_referrals: "Active Referrals",
    kpi_followups: "Pending Follow-Ups",
    kpi_stock: "Stock Readiness",
    filter_all: "All",
    filter_urgent: "Urgent",
    filter_priority: "Priority",
    filter_routine: "Routine",
    col_patient: "Patient",
    col_facility: "Facility & Status",
    col_priority: "Priority & Trigger",
    col_vitals: "Vitals & Complaint",
    col_actions: "Actions",
    chart_7d_title: "7-Day Consult Volume & Urgent Escalations",
    chart_cohort_title: "Registered Risk Cohorts",
    asha_kicker: "Frontline Field Mode · Touch-Optimized",
    asha_title: "ASHA / ANM Quick Field Desk",
    asha_sub: "Record vitals, dictate complaints, inspect offline entries, or escalate emergencies with one tap.",
    asha_log_btn: "Log Patient or Voice Triage",
    asha_offline_btn: "Offline Sync Mode",
    asha_sos_title: "Emergency 108 Ambulance & District Escalation",
    vt_queue: "Triage & Teleconsultation Queue",
    vt_referrals: "Referral Continuity Pipeline",
    vt_followups: "High-Risk Follow-Ups & Home Visits",
    vt_inventory: "PHC Pharmacy & Diagnostic Stock",
    vt_rules: "Clinical Triage Rules & Protocols",
    vt_quality: "Facility Quality, SLA & Audit Trail",
    vt_asha: "ASHA Frontline Field Mode",
    rx_stock_title: "Live Pharmacy Stock Check",
    rx_stock_low: "Low Stock",
    rx_stock_exp: "Expiring Soon",
    rx_stock_ok: "In Stock",
    rx_restock_btn: "Restock to 90%",
    empty_queue_title: "No matching patients in queue",
    empty_queue_sub: "Adjust filters or record a new patient triage entry.",
    empty_queue_btn: "Log First Entry",
    empty_ref_title: "No referrals match this filter",
    empty_ref_sub: "Create a manual referral or escalate an urgent case from the queue.",
    empty_fu_title: "No follow-up visits in this view",
    empty_fu_sub: "Schedule a home visit or switch filter to view completed visits.",
    empty_inv_title: "No stock items match this filter",
    empty_inv_sub: "Add an essential medicine or switch to All Items.",
    btn_ehr: "EHR",
    btn_consult: "Consult",
    btn_mark_done: "Mark Done",
    btn_reopen: "Reopen",
    btn_advance: "Advance Stage",
    btn_restock: "Restock",
    alerts_all_clear: "All clear",
    alerts_empty_sub: "No active notifications in this category.",
    alerts_ack: "Acknowledge",
    alerts_acked: "Acknowledged",
  },
  hi: {
    brand_sub: "पीएचसी गगनपुर हब",
    new_triage: "नया ट्राइएज",
    nav_queue: "ट्राइएज कतार",
    nav_referrals: "रेफरल ट्रैकर",
    nav_followups: "फॉलो-अप",
    nav_inventory: "दवा और लैब",
    nav_rules: "क्लिनिकल नियम",
    nav_quality: "गुणवत्ता और ऑडिट",
    sos_btn: "आपातकालीन 108 SOS",
    simulate_alert: "अलर्ट सिमुलेट करें",
    kpi_consults: "आज के परामर्श",
    kpi_waiting: "प्रतीक्षा कतार",
    kpi_referrals: "सक्रिय रेफरल",
    kpi_followups: "लंबित फॉलो-अप",
    kpi_stock: "स्टॉक उपलब्धता",
    filter_all: "सभी",
    filter_urgent: "आपातकालीन",
    filter_priority: "प्राथमिकता",
    filter_routine: "सामान्य",
    col_patient: "मरीज",
    col_facility: "केंद्र और स्थिति",
    col_priority: "प्राथमिकता और कारण",
    col_vitals: "वाइटल्स और शिकायत",
    col_actions: "कार्य",
    chart_7d_title: "7-दिवसीय परामर्श और आपातकालीन मामले",
    chart_cohort_title: "पंजीकृत जोखिम समूह",
    asha_kicker: "फ्रंटलाइन फील्ड मोड · टच-अनुकूल",
    asha_title: "आशा / एएनएम त्वरित फील्ड डेस्क",
    asha_sub: "वाइटल्स दर्ज करें, आवाज से शिकायत लिखें, ऑफलाइन रिकॉर्ड देखें या तुरंत 108 आपातकाल भेजें।",
    asha_log_btn: "मरीज या वॉइस ट्राइएज दर्ज करें",
    asha_offline_btn: "ऑफलाइन सिंक मोड",
    asha_sos_title: "आपातकालीन 108 एम्बुलेंस और जिला रेफरल",
    vt_queue: "ट्राइएज और टेली-परामर्श कतार",
    vt_referrals: "रेफरल निरंतरता पाइपलाइन",
    vt_followups: "उच्च-जोखिम फॉलो-अप और गृह भेंट",
    vt_inventory: "पीएचसी दवा और जांच स्टॉक",
    vt_rules: "क्लिनिकल ट्राइएज नियम और प्रोटोकॉल",
    vt_quality: "गुणवत्ता, एसएलए और ऑडिट रिकॉर्ड",
    vt_asha: "आशा फ्रंटलाइन फील्ड मोड",
    rx_stock_title: "लाइव फार्मेसी स्टॉक जांच",
    rx_stock_low: "कम स्टॉक",
    rx_stock_exp: "शीघ्र समाप्ति",
    rx_stock_ok: "उपलब्ध",
    rx_restock_btn: "90% पुनः भरें",
    empty_queue_title: "कतार में कोई मिलता-जुलता मरीज नहीं",
    empty_queue_sub: "फ़िल्टर बदलें या नया मरीज ट्राइएज दर्ज करें।",
    empty_queue_btn: "पहली प्रविष्टि दर्ज करें",
    empty_ref_title: "इस फ़िल्टर में कोई रेफरल नहीं",
    empty_ref_sub: "नया रेफरल बनाएं या कतार से आपातकालीन मामला भेजें।",
    empty_fu_title: "इस दृश्य में कोई फॉलो-अप भेंट नहीं",
    empty_fu_sub: "गृह भेंट निर्धारित करें या पूर्ण भेंट देखने के लिए फ़िल्टर बदलें।",
    empty_inv_title: "इस फ़िल्टर में कोई स्टॉक आइटम नहीं",
    empty_inv_sub: "आवश्यक दवा जोड़ें या सभी आइटम देखें।",
    btn_ehr: "रिकॉर्ड",
    btn_consult: "परामर्श",
    btn_mark_done: "पूर्ण करें",
    btn_reopen: "पुनः खोलें",
    btn_advance: "आगे बढ़ाएं",
    btn_restock: "पुनः भरें",
    alerts_all_clear: "सब सामान्य है",
    alerts_empty_sub: "इस श्रेणी में कोई सक्रिय सूचना नहीं है।",
    alerts_ack: "स्वीकार करें",
    alerts_acked: "स्वीकृत",
  },
  kn: {
    brand_sub: "PHC ಗಗನ್‌ಪುರ ಹಬ್",
    new_triage: "ಹೊಸ ಟ್ರಯಾಜ್",
    nav_queue: "ಟ್ರಯಾಜ್ ಸರತಿ",
    nav_referrals: "ರೆಫರಲ್‌ಗಳು",
    nav_followups: "ಫಾಲೋ-ಅಪ್",
    nav_inventory: "ಔಷಧಿ ಮತ್ತು ಲ್ಯಾಬ್",
    nav_rules: "ಕ್ಲಿನಿಕಲ್ ನಿಯಮ",
    nav_quality: "ಗುಣಮಟ್ಟ ಮತ್ತು ಆಡಿಟ್",
    sos_btn: "ತುರ್ತು 108 SOS",
    simulate_alert: "ಎಚ್ಚರಿಕೆ ಪರೀಕ್ಷೆ",
    kpi_consults: "ಇಂದಿನ ಸಮಾಲೋಚನೆಗಳು",
    kpi_waiting: "ಕಾಯುತ್ತಿರುವ ಸರತಿ",
    kpi_referrals: "ಸಕ್ರಿಯ ರೆಫರಲ್‌ಗಳು",
    kpi_followups: "ಬಾಕಿ ಫಾಲೋ-ಅಪ್",
    kpi_stock: "ಸ್ಟಾಕ್ ಸಿದ್ಧತೆ",
    filter_all: "ಎಲ್ಲಾ",
    filter_urgent: "ತುರ್ತು",
    filter_priority: "ಆದ್ಯತೆ",
    filter_routine: "ಸಾಮಾನ್ಯ",
    col_patient: "ರೋಗಿ",
    col_facility: "ಕೇಂದ್ರ ಮತ್ತು ಸ್ಥಿತಿ",
    col_priority: "ಆದ್ಯತೆ ಮತ್ತು ಕಾರಣ",
    col_vitals: "ವೈಟಲ್ಸ್ ಮತ್ತು ದೂರು",
    col_actions: "ಕ್ರಿಯೆಗಳು",
    chart_7d_title: "7-ದಿನಗಳ ಸಮಾಲೋಚನೆ ಮತ್ತು ತುರ್ತು ಪ್ರಕರಣಗಳು",
    chart_cohort_title: "ನೋಂದಾಯಿತ ಅಪಾಯ ವರ್ಗಗಳು",
    asha_kicker: "ಫ್ರಂಟ್‌ಲೈನ್ ಫೀಲ್ಡ್ ಮೋಡ್ · ಟಚ್-ಸ್ನೇಹಿ",
    asha_title: "ಆಶಾ / ANM ತ್ವರಿತ ಫೀಲ್ಡ್ ಡೆಸ್ಕ್",
    asha_sub: "ವೈಟಲ್ಸ್ ದಾಖಲಿಸಿ, ಧ್ವನಿಯ ಮೂಲಕ ದೂರು ಹೇಳಿ, ಆಫ್‌ಲೈನ್ ದಾಖಲೆ ನೋಡಿ ಅಥವಾ 108 ತುರ್ತು ಕಳುಹಿಸಿ.",
    asha_log_btn: "ರೋಗಿ ಅಥವಾ ಧ್ವನಿ ಟ್ರಯಾಜ್ ದಾಖಲಿಸಿ",
    asha_offline_btn: "ಆಫ್‌ಲೈನ್ ಸಿಂಕ್ ಮೋಡ್",
    asha_sos_title: "ತುರ್ತು 108 ಆಂಬ್ಯುಲೆನ್ಸ್ ಮತ್ತು ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆ ರೆಫರಲ್",
    vt_queue: "ಟ್ರಯಾಜ್ ಮತ್ತು ಟೆಲಿ-ಸಮಾಲೋಚನೆ ಸರತಿ",
    vt_referrals: "ರೆಫರಲ್ ನಿರಂತರತೆ",
    vt_followups: "ಹೆಚ್ಚಿನ ಅಪಾಯದ ಫಾಲೋ-ಅಪ್ ಭೇಟಿಗಳು",
    vt_inventory: "PHC ಔಷಧಿ ಮತ್ತು ಲ್ಯಾಬ್ ಸ್ಟಾಕ್",
    vt_rules: "ಕ್ಲಿನಿಕಲ್ ಟ್ರಯಾಜ್ ನಿಯಮಗಳು",
    vt_quality: "ಗುಣಮಟ್ಟ, SLA ಮತ್ತು ಆಡಿಟ್ ದಾಖಲೆ",
    vt_asha: "ಆಶಾ ಫ್ರಂಟ್‌ಲೈನ್ ಫೀಲ್ಡ್ ಮೋಡ್",
    rx_stock_title: "ಲೈವ್ ಫಾರ್ಮಸಿ ಸ್ಟಾಕ್ ಪರಿಶೀಲನೆ",
    rx_stock_low: "ಕಡಿಮೆ ಸ್ಟಾಕ್",
    rx_stock_exp: "ಶೀಘ್ರ ಅವಧಿ ಮುಕ್ತಾಯ",
    rx_stock_ok: "ಲಭ್ಯವಿದೆ",
    rx_restock_btn: "90% ಮರುಭರ್ತಿ",
    empty_queue_title: "ಸರತಿಯಲ್ಲಿ ಹೊಂದಾಣಿಕೆಯ ರೋಗಿಗಳಿಲ್ಲ",
    empty_queue_sub: "ಫಿಲ್ಟರ್ ಬದಲಾಯಿಸಿ ಅಥವಾ ಹೊಸ ಟ್ರಯಾಜ್ ದಾಖಲಿಸಿ.",
    empty_queue_btn: "ಮೊದಲ ದಾಖಲೆ ಸೇರಿಸಿ",
    empty_ref_title: "ಈ ಫಿಲ್ಟರ್‌ನಲ್ಲಿ ರೆಫರಲ್‌ಗಳಿಲ್ಲ",
    empty_ref_sub: "ಹೊಸ ರೆಫರಲ್ ರಚಿಸಿ ಅಥವಾ ಸರತಿಯಿಂದ ತುರ್ತು ಪ್ರಕರಣ ಕಳುಹಿಸಿ.",
    empty_fu_title: "ಈ ವೀಕ್ಷಣೆಯಲ್ಲಿ ಫಾಲೋ-ಅಪ್ ಭೇಟಿಗಳಿಲ್ಲ",
    empty_fu_sub: "ಮನೆ ಭೇಟಿ ನಿಗದಿಪಡಿಸಿ ಅಥವಾ ಫಿಲ್ಟರ್ ಬದಲಾಯಿಸಿ.",
    empty_inv_title: "ಈ ಫಿಲ್ಟರ್‌ನಲ್ಲಿ ಸ್ಟಾಕ್ ಐಟಂಗಳಿಲ್ಲ",
    empty_inv_sub: "ಅಗತ್ಯ ಔಷಧಿ ಸೇರಿಸಿ ಅಥವಾ ಎಲ್ಲಾ ಐಟಂಗಳನ್ನು ನೋಡಿ.",
    btn_ehr: "ದಾಖಲೆ",
    btn_consult: "ಸಮಾಲೋಚನೆ",
    btn_mark_done: "ಪೂರ್ಣಗೊಳಿಸಿ",
    btn_reopen: "ಮರುತೆರೆಯಿರಿ",
    btn_advance: "ಮುಂದುವರಿಸಿ",
    btn_restock: "ಮರುಭರ್ತಿ",
    alerts_all_clear: "ಎಲ್ಲವೂ ಸರಿಯಿದೆ",
    alerts_empty_sub: "ಈ ವರ್ಗದಲ್ಲಿ ಯಾವುದೇ ಸಕ್ರಿಯ ಸೂಚನೆಗಳಿಲ್ಲ.",
    alerts_ack: "ಒಪ್ಪಿಕೊಳ್ಳಿ",
    alerts_acked: "ಒಪ್ಪಿಕೊಳ್ಳಲಾಗಿದೆ",
  },
};

function t(key, fallback = "") {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || fallback || key;
}

function emptyStateHtml(title, subtitle, actionHtml = "") {
  return `
    <div class="py-10 px-4 text-center space-y-2.5">
      <img
        src="/src/assets/images/empty_clinic_illustration_1798787871199.jpg"
        alt=""
        referrerpolicy="no-referrer"
        class="w-40 aspect-[4/3] object-cover mx-auto rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]"
        onerror="this.style.display='none';"
      />
      <div class="text-sm font-semibold text-[var(--text)]">${esc(title)}</div>
      <p class="text-xs text-[var(--text-3)] max-w-xs mx-auto">${esc(subtitle)}</p>
      ${actionHtml}
    </div>`;
}

const SPEECH_LANG = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function showToast(msg, type = "info") {
  const c = document.getElementById("toastContainer");
  const el = document.createElement("div");
  const cls =
    type === "danger"
      ? "callout-urgent sev-urgent"
      : type === "success"
      ? "callout-routine sev-routine"
      : "bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)]";
  el.className = `pointer-events-auto px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium view-enter max-w-sm ${cls}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

function syncThemeIcon() {
  const icon = document.getElementById("themeIcon");
  if (!icon) return;
  icon.setAttribute("data-lucide", document.documentElement.classList.contains("dark") ? "sun" : "moon");
  if (window.lucide) lucide.createIcons();
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("careaccess_theme", isDark ? "dark" : "light");
  syncThemeIcon();
}

function sevClass(level) {
  if (level === "Urgent" || level === "Escalated") return "sev-urgent";
  if (level === "Priority") return "sev-priority";
  return "sev-routine";
}

function calloutClass(level) {
  if (level === "Urgent" || level === "Escalated") return "callout-urgent";
  if (level === "Priority") return "callout-priority";
  return "callout-routine";
}

function getViewTitle(view) {
  const key = {
    queue: "vt_queue",
    referrals: "vt_referrals",
    followups: "vt_followups",
    inventory: "vt_inventory",
    rules: "vt_rules",
    quality: "vt_quality",
  }[view];
  return key ? t(key, "CareAccess Hub") : "CareAccess Hub";
}

function setRole(role) {
  currentRole = role;
  const isAsha = role === "asha";
  document.getElementById("doctorWorkspace").classList.toggle("hidden", isAsha);
  document.getElementById("ashaWorkspace").classList.toggle("hidden", !isAsha);
  document.getElementById("mobileBottomNav").classList.toggle("hidden", isAsha);
  document.getElementById("viewHeading").textContent = isAsha
    ? t("vt_asha", "ASHA Frontline Field Mode")
    : getViewTitle(currentView);
  document.querySelectorAll("[data-role]").forEach((b) => {
    b.classList.toggle("active", b.dataset.role === role);
  });
  renderOfflineQueuePreview();
  if (window.lucide) lucide.createIcons();
}

function switchView(view) {
  if (currentRole === "asha") setRole("doctor");
  currentView = view;
  document.getElementById("viewHeading").textContent = getViewTitle(view);
  document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
  const activeEl = document.getElementById(`view-${view}`);
  if (activeEl) {
    activeEl.classList.remove("hidden", "view-enter");
    void activeEl.offsetWidth;
    activeEl.classList.add("view-enter");
  }
  document.querySelectorAll(".nav-item, .mobile-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === view);
  });
  if (view === "quality" && dashboardData) {
    renderQuality();
    renderAuditLogs();
  }
  if (view === "rules" && dashboardData) {
    renderRules();
  }
}

function setLanguage(lang) {
  if (!I18N[lang]) lang = "en";
  currentLang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore storage errors
  }
  const dict = I18N[lang];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (dict[k]) el.textContent = dict[k];
  });
  document.querySelectorAll("[data-lang]").forEach((b) => {
    b.classList.toggle("active", b.dataset.lang === lang);
  });
  const heading = document.getElementById("viewHeading");
  if (heading) {
    heading.textContent = currentRole === "asha" ? t("vt_asha") : getViewTitle(currentView);
  }
  if (dashboardData) {
    renderQueue();
    renderReferrals();
    renderFollowups();
    renderInventory();
    renderAlerts();
  }
}

function updateCounter(id, value, suffix = "") {
  const el = document.getElementById(id);
  if (el) el.textContent = `${value}${suffix}`;
}

async function loadDashboard(opts = {}) {
  const silent = Boolean(opts && opts.silent);
  try {
    const res = await fetch("/api/dashboard");
    if (!res.ok) throw new Error("Server returned error");
    dashboardData = await res.json();
    const k = dashboardData.kpis;

    updateCounter("kpiTeleconsults", k.teleconsults_today);
    updateCounter("kpiWaiting", k.waiting_queue);
    updateCounter("kpiReferrals", k.active_referrals);
    updateCounter("kpiFollowups", k.pending_followups);
    updateCounter("kpiStock", k.stock_health, "%");
    document.getElementById("kpiCompletedSub").textContent = `${k.completed_today || 0} closed`;
    document.getElementById("kpiUrgentSub").textContent = `${k.urgent_cases} urgent`;
    document.getElementById("kpiLowStockSub").textContent = `${k.low_stock_count} low`;

    document.getElementById("badgeQueue").textContent = dashboardData.queue.length;
    document.getElementById("badgeReferrals").textContent = k.active_referrals;
    document.getElementById("badgeFollowups").textContent = k.pending_followups;
    document.getElementById("badgeLowStock").textContent = k.low_stock_count > 0 ? `${k.low_stock_count} low` : "";

    populatePatientSelects();
    renderFacilityQuickGrid();
    renderQueue();
    renderReferrals();
    renderFollowups();
    renderInventory();
    renderRules();
    renderQuality();
    renderAuditLogs();
    renderAlerts();
    renderOfflineQueuePreview();
    if (window.lucide) lucide.createIcons();
    return true;
  } catch (err) {
    console.error(err);
    if (!silent) {
      document.getElementById("queueTableBody").innerHTML = `
        <tr><td colspan="5" class="py-10 text-center text-xs text-[var(--text-2)]">
          Unable to reach the server. Switch to Offline Mode to continue queueing records locally.
        </td></tr>`;
      showToast("Server unreachable — offline capture available.", "danger");
    }
    return false;
  }
}

async function manualRefresh() {
  const btn = document.getElementById("refreshBtn");
  const icon = btn ? btn.querySelector("svg, i") : null;
  if (icon) icon.classList.add("animate-spin");
  const ok = await loadDashboard({ silent: false });
  if (icon) setTimeout(() => icon.classList.remove("animate-spin"), 350);
  if (ok) showToast("Live clinic data refreshed.", "success");
}

function isUiOverlayOpen() {
  const side = document.getElementById("sideDrawer");
  const alerts = document.getElementById("alertsDrawer");
  if (side && !side.classList.contains("hidden")) return true;
  if (alerts && !alerts.classList.contains("hidden")) return true;
  return Boolean(document.querySelector('[id$="Modal"].flex'));
}

function populatePatientSelects() {
  const options = (dashboardData.patients || [])
    .map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(p.abdm_id)} · ${esc(p.village)})</option>`)
    .join("");
  ["sosPatientSelect", "refPatientSelect", "fuPatientSelect"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = options;
  });
}

function renderFacilityQuickGrid() {
  const box = document.getElementById("facilityQuickGrid");
  if (!box) return;
  const rows = dashboardData?.quality?.subcentres || [];
  box.innerHTML = rows
    .map((s) => {
      const active = searchQuery && searchQuery.toLowerCase() === (s.village || "").toLowerCase();
      return `
        <button type="button" onclick="filterByVillage('${esc(s.village)}')" class="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-muted)] transition ${active ? "bg-[var(--accent-soft)]" : ""}">
          <div class="min-w-0">
            <div class="font-semibold text-[var(--text)] truncate">${esc(s.facility)}</div>
            <div class="text-[11px] text-[var(--text-3)]">${s.patients} registered · ${s.active} active</div>
          </div>
          <span class="font-mono text-[11px] whitespace-nowrap ${s.urgent > 0 ? "sev-urgent" : "text-[var(--text-3)]"}">
            ${s.urgent > 0 ? `${s.urgent} urgent` : "Stable"}
          </span>
        </button>`;
    })
    .join("");
}

function setPriorityFilter(p) {
  currentFilter = p;
  document.querySelectorAll("[data-pfilter]").forEach((el) => {
    el.classList.toggle("active", el.dataset.pfilter === p);
  });
  renderQueue();
}

function filterByVillage(village) {
  searchQuery = village;
  document.getElementById("queueSearch").value = village;
  document.getElementById("mapStatusText").textContent = village ? `Filtered: ${village}` : "All facilities shown";
  document.getElementById("clearVillageBtn").classList.toggle("hidden", !village);
  renderFacilityQuickGrid();
  renderQueue();
}

function renderQueue() {
  if (!dashboardData) return;
  let rows = dashboardData.queue || [];
  if (currentFilter !== "All") rows = rows.filter((r) => r.triage_priority === currentFilter);
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    rows = rows.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.abdm_id || "").toLowerCase().includes(q) ||
        (r.village || "").toLowerCase().includes(q) ||
        (r.origin_facility || "").toLowerCase().includes(q),
    );
  }
  const tbody = document.getElementById("queueTableBody");
  if (!rows.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5">
          ${emptyStateHtml(
            t("empty_queue_title"),
            t("empty_queue_sub"),
            `<button type="button" onclick="openTriageModal()" class="btn-accent px-4 py-2 rounded-lg text-xs mt-1">${esc(t("empty_queue_btn"))}</button>`,
          )}
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((r) => {
      const topReason = (r.triage_reasons && r.triage_reasons[0]) || "Vitals evaluated";
      return `
        <tr class="hover:bg-[var(--surface-muted)]/60 transition">
          <td class="py-3.5 px-4 align-top">
            <div class="font-bold text-[var(--text)]">${esc(r.name)} <span class="font-normal text-xs text-[var(--text-3)]">${r.age}${esc(r.sex)}</span></div>
            <div class="font-mono text-[11px] text-[var(--text-3)] mt-0.5">${esc(r.abdm_id)} · ${esc(r.risk_category)}</div>
          </td>
          <td class="py-3.5 px-4 align-top text-xs">
            <div class="font-medium text-[var(--text)]">${esc(r.origin_facility)}</div>
            <div class="text-[var(--text-3)] mt-0.5">${esc(r.status)}</div>
          </td>
          <td class="py-3.5 px-4 align-top text-xs max-w-[210px]">
            <div class="font-mono ${sevClass(r.triage_priority)}">${esc(r.triage_priority)} · ${r.triage_score ?? 0}/10</div>
            <div class="text-[11px] text-[var(--text-2)] mt-0.5 truncate" title="${esc(topReason)}">${esc(topReason)}</div>
          </td>
          <td class="py-3.5 px-4 align-top text-xs max-w-xs">
            <div class="font-mono text-[11.5px] text-[var(--text)]">${esc(r.vitals)}</div>
            <div class="text-[var(--text-2)] truncate mt-0.5" title="${esc(r.complaint)}">${esc(r.complaint)}</div>
          </td>
          <td class="py-3.5 px-4 align-top text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" onclick="openEHRDrawer(${r.patient_id})" class="btn-outline px-2.5 py-1.5 rounded-md text-xs">${esc(t("btn_ehr"))}</button>
              <button type="button" onclick="openTeleDrawer(${r.id})" class="btn-accent px-3 py-1.5 rounded-md text-xs">${esc(t("btn_consult"))}</button>
            </div>
          </td>
        </tr>`;
    })
    .join("");
}

function setRefFilter(filter) {
  currentRefFilter = filter;
  document.querySelectorAll("[data-rfilter]").forEach((b) => b.classList.toggle("active", b.dataset.rfilter === filter));
  renderReferrals();
}

function renderReferrals() {
  if (!dashboardData) return;
  const stages = ["Sub-Centre", "PHC Hub", "Specialist", "District Hosp"];
  let list = dashboardData.referrals || [];
  if (currentRefFilter !== "All") list = list.filter((r) => r.status === currentRefFilter);

  const box = document.getElementById("referralList");
  if (!list.length) {
    box.innerHTML = emptyStateHtml(t("empty_ref_title"), t("empty_ref_sub"));
    return;
  }

  box.innerHTML = list
    .map(
      (ref) => `
      <div class="p-5 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="space-y-1 max-w-2xl">
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span class="font-bold text-[var(--text)]">${esc(ref.name)}</span>
              <span class="font-mono text-[11px] text-[var(--text-3)]">${esc(ref.abdm_id)}</span>
              <span class="text-xs ${sevClass(ref.urgency || ref.status)}">· ${esc(ref.urgency || ref.status)}</span>
              ${ref.ambulance_dispatched ? `<span class="text-xs sev-urgent">· 108 Ambulance (${esc(ref.ambulance_eta || "En route")})</span>` : ""}
            </div>
            <p class="text-xs text-[var(--text-2)]">${esc(ref.from_facility)} → ${esc(ref.to_facility)} · ${esc(ref.reason)}</p>
            ${ref.handover_notes ? `<p class="text-xs text-[var(--text-3)]">Handover: ${esc(ref.handover_notes)}</p>` : ""}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="openEHRDrawer(${ref.patient_id})" class="btn-outline px-3 py-1.5 rounded-md text-xs">${esc(t("btn_ehr"))}</button>
            ${
              ref.stage < 4
                ? `<button type="button" onclick="advanceReferral(${ref.id})" class="btn-accent px-3 py-1.5 rounded-md text-xs">${esc(t("btn_advance"))}</button>`
                : `<span class="text-xs sev-routine font-mono px-2">${esc(ref.status)}</span>`
            }
          </div>
        </div>
        <div class="grid grid-cols-4 gap-2">
          ${stages
            .map((s, idx) => {
              const done = ref.stage >= idx + 1;
              return `<div>
                <div class="h-1.5 rounded-full ${done ? "bg-[var(--accent)]" : "bg-[var(--border)]"}"></div>
                <div class="text-[11px] mt-1.5 ${done ? "text-[var(--text)] font-semibold" : "text-[var(--text-3)]"}">${idx + 1}. ${s}</div>
              </div>`;
            })
            .join("")}
        </div>
      </div>`,
    )
    .join("");
}

function setFollowupFilter(filter) {
  currentFollowupFilter = filter;
  document.querySelectorAll("[data-ffilter]").forEach((b) => b.classList.toggle("active", b.dataset.ffilter === filter));
  renderFollowups();
}

function renderFollowups() {
  if (!dashboardData) return;
  let list = dashboardData.followups || [];
  if (currentFollowupFilter === "Pending") list = list.filter((f) => f.completed === 0);
  if (currentFollowupFilter === "Completed") list = list.filter((f) => f.completed === 1);

  const renderRows = (items) => {
    if (!items.length) {
      return emptyStateHtml(t("empty_fu_title"), t("empty_fu_sub"));
    }
    return items
      .map(
        (f) => `
        <div class="p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 ${f.completed ? "opacity-60" : ""}">
          <div class="space-y-0.5 min-w-0">
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span class="font-bold ${f.completed ? "line-through" : ""}">${esc(f.name)}</span>
              <span class="text-xs text-[var(--text-3)]">${esc(f.category)} · ${esc(f.channel || "Home Visit")}</span>
              <span class="text-xs ${sevClass(f.priority || "Routine")}">· ${esc(f.priority || "Priority")}</span>
            </div>
            <p class="text-xs text-[var(--text-2)]">${esc(f.notes)}</p>
            <p class="font-mono text-[11px] text-[var(--text-3)]">${esc(f.assigned_asha)} · Due ${esc(f.due_date)} · ${esc(f.village)}${f.outcome ? ` · ${esc(f.outcome)}` : ""}</p>
          </div>
          <button type="button" onclick="toggleFollowup(${f.id})" class="${f.completed ? "btn-outline" : "btn-accent"} px-3.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0">
            ${f.completed ? esc(t("btn_reopen")) : esc(t("btn_mark_done"))}
          </button>
        </div>`,
      )
      .join("");
  };

  document.getElementById("followupList").innerHTML = renderRows(list);
  document.getElementById("ashaFollowupList").innerHTML = renderRows(dashboardData.followups || []);
}

function setInvFilter(filter) {
  currentInvFilter = filter;
  document.querySelectorAll("[data-ifilter]").forEach((b) => b.classList.toggle("active", b.dataset.ifilter === filter));
  renderInventory();
}

function renderInventory() {
  if (!dashboardData) return;
  let items = dashboardData.inventory || [];
  if (currentInvFilter === "Medicine" || currentInvFilter === "Diagnostic") {
    items = items.filter((i) => i.category === currentInvFilter);
  } else if (currentInvFilter === "Low") {
    items = items.filter((i) => i.stock_percent <= i.reorder_level);
  }

  const box = document.getElementById("inventoryList");
  if (!items.length) {
    box.innerHTML = emptyStateHtml(t("empty_inv_title"), t("empty_inv_sub"));
    return;
  }

  box.innerHTML = `
    <table class="w-full text-left border-collapse text-xs min-w-[700px]">
      <thead>
        <tr class="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-2)] font-semibold">
          <th class="py-3 px-4">Item &amp; Category</th>
          <th class="py-3 px-4">Batch / Expiry</th>
          <th class="py-3 px-4">Stock Level</th>
          <th class="py-3 px-4 text-right">Units</th>
          <th class="py-3 px-4 text-right">Actions</th>
        </tr>
      </thead>
          <tbody class="divide-y divide-[var(--border)]">
        ${items
          .map((item) => {
            const low = item.stock_percent <= item.reorder_level;
            const mExp = item.months_to_expiry;
            const expSoon = mExp !== null && mExp !== undefined && mExp <= 4;
            const expNote =
              mExp !== null && mExp !== undefined && mExp < 0
                ? `<div class="text-[11px] sev-urgent">Expired</div>`
                : expSoon
                ? `<div class="text-[11px] sev-priority">Expires in ${mExp === 0 ? "<1" : mExp} mo</div>`
                : "";
            return `
              <tr class="hover:bg-[var(--surface-muted)]/60 transition">
                <td class="py-3.5 px-4">
                  <div class="font-bold text-sm text-[var(--text)]">${esc(item.item_name)}</div>
                  <div class="text-[var(--text-3)]">${esc(item.category)} · Reorder at ${item.reorder_level}%</div>
                </td>
                <td class="py-3.5 px-4 font-mono text-[var(--text-2)]">
                  <div>${esc(item.batch_no || "—")}</div>
                  <div class="text-[11px] text-[var(--text-3)]">Exp ${esc(item.expiry_date || "—")}</div>
                  ${expNote}
                </td>
                <td class="py-3.5 px-4 min-w-[160px]">
                  <div class="flex items-center gap-3">
                    <div class="flex-1 h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                      <div class="h-full rounded-full ${low ? "bg-red-600" : "bg-[var(--accent)]"}" style="width:${item.stock_percent}%"></div>
                    </div>
                    <span class="font-mono w-12 text-right ${low ? "sev-urgent" : "text-[var(--text)]"}">${item.stock_percent}%</span>
                  </div>
                  ${low ? `<div class="text-[11px] sev-urgent mt-0.5">${item.stock_percent <= 15 ? "Critical — restock now" : "Below reorder threshold"}</div>` : ""}
                </td>
                <td class="py-3.5 px-4 text-right font-mono">${item.units_available} ${esc(item.unit_label || "units")}</td>
                <td class="py-3.5 px-4 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1.5">
                    <button type="button" onclick="adjustStock(${item.id}, -10)" class="btn-outline w-7 h-7 rounded-md font-mono" aria-label="Decrease stock">-</button>
                    <button type="button" onclick="adjustStock(${item.id}, 10)" class="btn-outline w-7 h-7 rounded-md font-mono" aria-label="Increase stock">+</button>
                    <button type="button" onclick="restockItem(${item.id})" class="${low || expSoon ? "btn-accent" : "btn-outline"} px-2.5 py-1.5 rounded-md text-xs">${esc(t("btn_restock"))}</button>
                  </div>
                </td>
              </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
}

function renderRules() {
  if (!dashboardData) return;
  const rules = dashboardData.rules || [];
  document.getElementById("rulesTableBody").innerHTML = rules
    .map(
      (r) => `
      <tr>
        <td class="py-3.5 px-4 font-bold text-[var(--text)] whitespace-nowrap">${esc(r.category)}</td>
        <td class="py-3.5 px-4 font-mono text-[11.5px] sev-urgent">${esc(r.urgent)}</td>
        <td class="py-3.5 px-4 font-mono text-[11.5px] sev-priority">${esc(r.priority)}</td>
        <td class="py-3.5 px-4 text-[var(--text-2)] leading-relaxed">${esc(r.rationale)}</td>
      </tr>`,
    )
    .join("");

  const protocols = dashboardData.protocols || [];
  document.getElementById("protocolsGrid").innerHTML = protocols
    .map(
      (p) => `
      <div class="p-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <h4 class="font-bold text-sm text-[var(--text)]">${esc(p.label)}</h4>
          <span class="font-mono text-[11px] text-[var(--text-3)]">Quick Rx template</span>
        </div>
        <p class="text-[var(--text-2)]"><strong>Dx:</strong> ${esc(p.diagnosis)}</p>
        <p class="text-[var(--text-2)]"><strong>Rx:</strong> ${esc(p.prescription)}</p>
        <p class="text-[var(--text-3)]"><strong>Labs:</strong> ${esc(p.diagnostics_ordered)}</p>
      </div>`,
    )
    .join("");
}

function renderQuality() {
  const q = dashboardData?.quality;
  if (!q) return;

  const cards = [
    { label: "Referral Progress", pct: q.referral_progress_pct, sub: "Sub-Centre to District", color: "#0f766e" },
    { label: "Follow-Up Coverage", pct: q.followup_coverage_pct, sub: "Completed home visits", color: "#b45309" },
    { label: "Stock Readiness", pct: q.stock_readiness_pct, sub: "Essential drugs & kits", color: "#15803d" },
    { label: "Teleconsult SLA", pct: q.teleconsult_sla_pct, sub: "Under 15 min response", color: "#0f766e" },
  ];

  const c = 2 * Math.PI * 24;
  document.getElementById("qualityRings").innerHTML = cards
    .map((card) => {
      const offset = c - (card.pct / 100) * c;
      return `
        <div class="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] flex items-center gap-4">
          <div class="relative w-14 h-14 shrink-0">
            <svg class="w-14 h-14" viewBox="0 0 60 60">
              <circle cx="30" cy="30" r="24" fill="none" stroke="var(--border)" stroke-width="5"></circle>
              <circle cx="30" cy="30" r="24" fill="none" stroke="${card.color}" stroke-width="5" stroke-linecap="round"
                stroke-dasharray="${c}" stroke-dashoffset="${offset}" class="ring-progress"></circle>
            </svg>
            <span class="absolute inset-0 flex items-center justify-center font-mono text-xs font-semibold">${card.pct}%</span>
          </div>
          <div class="min-w-0">
            <div class="text-xs font-bold truncate">${card.label}</div>
            <div class="text-[11px] text-[var(--text-3)] mt-0.5">${card.sub}</div>
          </div>
        </div>`;
    })
    .join("");

  // 7-Day Consult Volume & Urgent Escalation Bar Chart
  const trendBox = document.getElementById("trendChartContainer");
  if (trendBox) {
    const trends = q.trends_7d || [];
    const maxTotal = Math.max(...trends.map((d) => d.total || 0), 1);
    trendBox.innerHTML = trends
      .map((d, idx) => {
        const totalPct = Math.max(8, Math.round(((d.total || 0) / maxTotal) * 100));
        const urgentPct = d.urgent ? Math.max(6, Math.round(((d.urgent || 0) / maxTotal) * 100)) : 0;
        const delay = idx * 55;
        return `
          <div class="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
            <div class="font-mono text-[10.5px] text-[var(--text-2)] tabular-nums">${d.total || 0}</div>
            <div class="w-full max-w-[44px] flex-1 flex items-end justify-center gap-1">
              <div class="w-3 sm:w-4 rounded-t chart-bar-up ${d.is_today ? "bg-[var(--accent)]" : "bg-[var(--accent)]/60"}" style="height:${totalPct}%; animation-delay:${delay}ms" title="${esc(d.label)}: ${d.total} total"></div>
              <div class="w-2.5 sm:w-3 rounded-t chart-bar-up bg-red-600/90" style="height:${urgentPct}%; animation-delay:${delay + 45}ms" title="${esc(d.label)}: ${d.urgent} urgent"></div>
            </div>
            <div class="font-mono text-[10.5px] truncate ${d.is_today ? "font-bold text-[var(--text)]" : "text-[var(--text-3)]"}">${esc(d.label)}</div>
          </div>`;
      })
      .join("");
  }

  // Risk Cohort Breakdown Horizontal Bars
  const cohortBox = document.getElementById("cohortChartContainer");
  if (cohortBox) {
    const cohorts = q.cohort_breakdown || [];
    const totalCohorts = cohorts.reduce((sum, item) => sum + (item.count || 0), 0) || 1;
    const cohortColors = {
      Maternal: "#b45309",
      Cardiac: "#b91c1c",
      Child: "#0f766e",
      Chronic: "#475569",
      Routine: "#15803d",
    };
    cohortBox.innerHTML = cohorts
      .map((item, idx) => {
        const pct = Math.round(((item.count || 0) / totalCohorts) * 100);
        const barColor = cohortColors[item.cohort] || "var(--accent)";
        const delay = idx * 65;
        return `
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="font-medium text-[var(--text)]">${esc(item.cohort)}</span>
              <span class="font-mono text-[11px] text-[var(--text-2)] tabular-nums">${item.count} (${pct}%)</span>
            </div>
            <div class="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
              <div class="h-full rounded-full chart-bar-right" style="width:${pct}%; background:${barColor}; animation-delay:${delay}ms"></div>
            </div>
          </div>`;
      })
      .join("");
  }

  document.getElementById("avgWaitBadge").textContent = `Avg Wait: ${q.avg_wait_minutes} min`;
  const maxP = Math.max(...q.subcentres.map((s) => s.patients), 1);
  document.getElementById("subcentreBreakdown").innerHTML = q.subcentres
    .map(
      (s) => `
      <div class="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
        <div class="min-w-[160px] font-semibold">${esc(s.facility)}</div>
        <div class="flex-1 max-w-sm h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
          <div class="h-full rounded-full bg-[var(--accent)]" style="width:${Math.round((s.patients / maxP) * 100)}%"></div>
        </div>
        <div class="font-mono text-[11px] text-[var(--text-2)] whitespace-nowrap">
          ${s.patients} patient(s) ${s.urgent > 0 ? `<span class="sev-urgent ml-1">· ${s.urgent} urgent</span>` : ""}
        </div>
      </div>`,
    )
    .join("");
}

function renderAuditLogs() {
  const box = document.getElementById("auditLogList");
  if (!box) return;
  const logs = dashboardData?.audit_logs || [];
  if (!logs.length) {
    box.innerHTML = `<div class="p-6 text-xs text-[var(--text-3)]">No audit events recorded yet.</div>`;
    return;
  }
  box.innerHTML = logs
    .map((l) => {
      const cls = l.severity === "danger" ? "sev-urgent" : l.severity === "warning" ? "sev-priority" : "text-[var(--accent)]";
      return `
        <div class="px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs">
          <div class="min-w-0 space-y-0.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-[11px] font-semibold ${cls}">${esc(l.action)}</span>
              <span class="text-[var(--text-3)]">·</span>
              <span class="font-semibold text-[var(--text)]">${esc(l.actor)}</span>
            </div>
            <p class="text-[var(--text-2)] truncate">${esc(l.details)}</p>
          </div>
          <span class="font-mono text-[11px] text-[var(--text-3)] shrink-0">${esc(l.created_at)}</span>
        </div>`;
    })
    .join("");
}

function openDrawer() {
  const d = document.getElementById("sideDrawer");
  d.classList.remove("hidden");
  requestAnimationFrame(() => d.classList.add("drawer-open"));
}

function closeDrawer() {
  if (ecgAnimId) {
    cancelAnimationFrame(ecgAnimId);
    ecgAnimId = null;
  }
  const d = document.getElementById("sideDrawer");
  d.classList.remove("drawer-open");
  setTimeout(() => {
    d.classList.add("hidden");
    document.getElementById("drawerBody").innerHTML = "";
  }, 240);
}

function buildQRSvg(payload) {
  try {
    const qr = qrcode(0, "M");
    qr.addData(payload);
    qr.make();
    return qr.createSvgTag({ cellSize: 3, margin: 2 });
  } catch {
    return `<div class="p-3 border border-neutral-300 font-mono text-[10px]">QR:${esc(payload)}</div>`;
  }
}

function openPrintSlip(patient, visit) {
  const pid = patient.patient_id || patient.id;
  const followupsPool =
    (lastEhrData && lastEhrData.patient && lastEhrData.patient.id === pid && lastEhrData.followups) ||
    (dashboardData?.followups || []).filter((f) => f.patient_id === pid);
  const nextFollowup = followupsPool
    .filter((f) => f.completed === 0)
    .sort((a, b) => String(a.due_date || "").localeCompare(String(b.due_date || "")))[0];
  const reasons = Array.isArray(visit?.triage_reasons) ? visit.triage_reasons : [];
  const qrPayload = `ABDM:${patient.abdm_id}|${patient.name}|${visit?.triage_priority || "Routine"}|${visit?.diagnosis || "Consult"}|PHC-Gaganpur`;
  const qrSvg = buildQRSvg(qrPayload);

  document.getElementById("printSlipArea").innerHTML = `
    <div class="flex items-start justify-between border-b border-neutral-200 pb-4">
      <div>
        <div class="text-base font-extrabold tracking-tight">CareAccess P47 · PHC Gaganpur Hub</div>
        <div class="text-[11px] text-neutral-500">ABDM / HL7-FHIR Continuity Prescription Slip</div>
      </div>
      <div class="text-right font-mono text-[11px] text-neutral-600">
        <div>${new Date().toLocaleDateString()}</div>
        <div class="font-semibold text-neutral-900">${esc(patient.abdm_id)}</div>
      </div>
    </div>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-8 space-y-1">
        <div class="text-sm font-bold">${esc(patient.name)} <span class="font-normal text-neutral-500">(${patient.age}${esc(patient.sex)})</span></div>
        <div class="text-neutral-600">Village: <strong>${esc(patient.village)}</strong> · ${esc(patient.origin_facility)}</div>
        <div class="text-neutral-600">Risk: <strong>${esc(patient.risk_category)}</strong> · Allergies: <strong>${esc(patient.allergies || "None recorded")}</strong></div>
        ${
          visit
            ? `<div class="text-neutral-700">Triage Priority: <strong class="font-mono">${esc(visit.triage_priority || "Routine")} (Score ${visit.triage_score ?? 0}/10)</strong></div>
               <div class="font-mono text-[11px] bg-neutral-100 px-2.5 py-1.5 rounded mt-1.5">${esc(visit.vitals)}</div>`
            : ""
        }
      </div>
      <div class="col-span-4 flex flex-col items-center">
        <div class="p-1.5 border border-neutral-200 rounded-lg bg-white">${qrSvg}</div>
        <span class="font-mono text-[9px] text-neutral-500 mt-1">SCAN FOR ABDM ID</span>
      </div>
    </div>

    ${
      visit
        ? `
      <div class="border-t border-neutral-200 pt-4 space-y-2.5">
        <div><span class="text-neutral-500 text-[10px] font-semibold">Chief Complaint</span><p class="mt-0.5">${esc(visit.complaint)}</p></div>
        ${
          reasons.length
            ? `<div><span class="text-neutral-500 text-[10px] font-semibold">Triggered Triage Rationale</span><p class="mt-0.5 text-[11px] text-neutral-700">${esc(reasons.join(" · "))}</p></div>`
            : ""
        }
        <div><span class="text-neutral-500 text-[10px] font-semibold">Clinical Diagnosis</span><p class="mt-0.5 font-semibold">${esc(visit.diagnosis || "Pending evaluation")}</p></div>
        <div><span class="text-neutral-500 text-[10px] font-semibold">Prescription (Rx)</span><p class="mt-0.5 whitespace-pre-line">${esc(visit.prescription || "As advised during consultation")}</p></div>
        <div><span class="text-neutral-500 text-[10px] font-semibold">Diagnostics Ordered</span><p class="mt-0.5">${esc(visit.diagnostics_ordered || "None")}</p></div>
      </div>`
        : ""
    }

    <div class="border-t border-neutral-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-700 bg-neutral-50 px-3 py-2 rounded">
      <span><strong>Next Follow-Up:</strong> ${nextFollowup ? `${esc(nextFollowup.due_date)} (${esc(nextFollowup.assigned_asha)} · ${esc(nextFollowup.channel || "Home Visit")})` : "As clinically needed / return if symptoms worsen"}</span>
    </div>

    <div class="border-t border-neutral-200 pt-3 flex items-center justify-between text-[11px] text-neutral-500">
      <span>Digitally Signed · PHC Gaganpur Desk</span>
      <span class="font-mono font-semibold text-neutral-800">${esc(visit?.signed_by || "Dr. A. Sharma")}</span>
    </div>
  `;
  openModal("rxPrintModal");
  if (window.lucide) lucide.createIcons();
}

async function openEHRDrawer(patientId) {
  const res = await fetch(`/api/patients/${patientId}/record`);
  if (!res.ok) {
    showToast("Could not load patient record.", "danger");
    return;
  }
  const data = await res.json();
  lastEhrData = data;
  currentFHIR = data.fhir_bundle;
  const p = data.patient;

  document.getElementById("drawerTitle").textContent = p.name;
  document.getElementById("drawerMeta").textContent = `${p.abdm_id} · ${p.age}${p.sex} · ${p.village}`;

  document.getElementById("drawerBody").innerHTML = `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] text-xs">
      <div><div class="text-[var(--text-3)]">Blood Group</div><div class="font-mono font-semibold mt-0.5">${esc(p.blood_group || "Unknown")}</div></div>
      <div><div class="text-[var(--text-3)]">Risk Cohort</div><div class="font-semibold mt-0.5">${esc(p.risk_category)}</div></div>
      <div><div class="text-[var(--text-3)]">Allergies</div><div class="font-semibold mt-0.5 truncate" title="${esc(p.allergies)}">${esc(p.allergies || "None known")}</div></div>
      <div><div class="text-[var(--text-3)]">Origin</div><div class="font-semibold mt-0.5 truncate">${esc(p.origin_facility)}</div></div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <button type="button" onclick="openPrintSlip(lastEhrData.patient, lastEhrData.visits[0])" class="btn-outline px-3 py-2 rounded-lg text-xs">ABDM QR / Print Rx</button>
      <button type="button" onclick="downloadFHIR()" class="btn-accent px-3 py-2 rounded-lg text-xs">Export FHIR JSON</button>
      <button type="button" onclick="closeDrawer(); openReferralModal(${p.id});" class="btn-outline px-3 py-2 rounded-lg text-xs">New Referral</button>
    </div>

    <div class="space-y-3">
      <h3 class="text-xs font-bold text-[var(--text-2)]">Longitudinal Encounters (${data.visits.length})</h3>
      ${data.visits
        .map(
          (v) => `
          <div class="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] space-y-1.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-[var(--text)]">${esc(v.facility)} · <span class="${sevClass(v.triage_priority)}">${esc(v.triage_priority)}</span></span>
              <span class="font-mono text-[11px] text-[var(--text-3)]">${esc(v.created_at)}</span>
            </div>
            <div class="font-mono text-[11px] text-[var(--text)]">${esc(v.vitals)}</div>
            <p class="text-[var(--text-2)]">${esc(v.complaint)}</p>
            ${v.diagnosis ? `<p class="text-[var(--text)]"><strong>Diagnosis:</strong> ${esc(v.diagnosis)}</p>` : ""}
            ${v.prescription ? `<p class="text-[var(--text-2)]"><strong>Rx:</strong> ${esc(v.prescription)}</p>` : ""}
            ${v.diagnostics_ordered ? `<p class="text-[var(--text-3)]"><strong>Labs:</strong> ${esc(v.diagnostics_ordered)}</p>` : ""}
            ${v.soap_notes ? `<pre class="mt-2 p-2.5 rounded-lg bg-[var(--surface-muted)] font-mono text-[11px] whitespace-pre-wrap text-[var(--text-2)]">${esc(v.soap_notes)}</pre>` : ""}
          </div>`,
        )
        .join("")}
    </div>

    ${
      data.referrals.length
        ? `<div class="space-y-2">
            <h3 class="text-xs font-bold text-[var(--text-2)]">Referral History</h3>
            ${data.referrals
              .map(
                (r) => `<div class="p-3 rounded-lg border border-[var(--border)] text-xs flex items-center justify-between gap-2">
                  <span>${esc(r.from_facility)} → ${esc(r.to_facility)}</span>
                  <span class="font-mono ${sevClass(r.status)}">Stage ${r.stage}/4 · ${esc(r.status)}</span>
                </div>`,
              )
              .join("")}
          </div>`
        : ""
    }
  `;
  openDrawer();
}

function openTeleDrawer(visitId) {
  const v = (dashboardData?.queue || []).find((x) => x.id === visitId);
  if (!v) return;
  activeTeleVisitId = visitId;
  const room = v.teleconsult_room || `CareAccess-P47-${v.id}`;
  const protocols = dashboardData.protocols || [];
  const hrDisplay = v.hr || (v.triage_priority === "Urgent" ? 116 : v.triage_priority === "Priority" ? 96 : 74);

  document.getElementById("drawerTitle").textContent = `Consultation · ${v.name}`;
  document.getElementById("drawerMeta").textContent = `${v.abdm_id} · ${v.triage_priority} (Score ${v.triage_score ?? 0}/10) · ${v.origin_facility}`;

  document.getElementById("drawerBody").innerHTML = `
    <!-- Structured Vitals Strip -->
    <div class="grid grid-cols-5 gap-2 text-center text-xs">
      <div class="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div class="text-[10px] text-[var(--text-3)]">BP</div>
        <div class="font-mono font-semibold mt-0.5 ${(v.bp_sys >= 145 || v.bp_dia >= 95) ? "sev-urgent" : ""}">${v.bp_sys && v.bp_dia ? `${v.bp_sys}/${v.bp_dia}` : "—"}</div>
      </div>
      <div class="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div class="text-[10px] text-[var(--text-3)]">HR</div>
        <div class="font-mono font-semibold mt-0.5 ${hrDisplay >= 115 ? "sev-urgent" : ""}">${hrDisplay} bpm</div>
      </div>
      <div class="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div class="text-[10px] text-[var(--text-3)]">SpO2</div>
        <div class="font-mono font-semibold mt-0.5 ${(v.spo2 && v.spo2 < 92) ? "sev-urgent" : ""}">${v.spo2 ? `${v.spo2}%` : "—"}</div>
      </div>
      <div class="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div class="text-[10px] text-[var(--text-3)]">Temp</div>
        <div class="font-mono font-semibold mt-0.5 ${(v.temp_f && v.temp_f >= 103) ? "sev-urgent" : ""}">${v.temp_f ? `${v.temp_f}°F` : "—"}</div>
      </div>
      <div class="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div class="text-[10px] text-[var(--text-3)]">RBS</div>
        <div class="font-mono font-semibold mt-0.5 ${(v.rbs && v.rbs >= 200) ? "sev-priority" : ""}">${v.rbs ? `${v.rbs}` : "—"}</div>
      </div>
    </div>

    <!-- Explainable Triage Rationale -->
    <div class="p-4 rounded-xl ${calloutClass(v.triage_priority)} space-y-1.5 text-xs">
      <div class="flex items-center justify-between">
        <span class="font-bold ${sevClass(v.triage_priority)}">${esc(v.triage_priority)} Priority Assessment</span>
        <span class="font-mono text-[11px] text-[var(--text-2)]">Score ${v.triage_score ?? 0}/10</span>
      </div>
      <ul class="list-disc pl-4 space-y-0.5 text-[var(--text-2)]">
        ${(v.triage_reasons || ["No clinical alerts triggered."]).map((r) => `<li>${esc(r)}</li>`).join("")}
      </ul>
      ${v.clinical_protocol ? `<p class="pt-1 text-[var(--text)]"><strong>Protocol:</strong> ${esc(v.clinical_protocol)}</p>` : ""}
    </div>

    <!-- Consult Mode Switcher (Default: Notes & Rhythm, Optional: Video) -->
    <div class="seg-group">
      <button type="button" id="tabNotesBtn" onclick="switchConsultTab('notes')" class="seg-btn active">Clinical Notes &amp; Rx</button>
      <button type="button" id="tabVideoBtn" onclick="switchConsultTab('video', '${esc(room)}')" class="seg-btn">Video Room (Jitsi)</button>
    </div>

    <div id="consultNotesPane" class="space-y-4">
      <!-- Simulated Rhythm Monitor -->
      <div class="rounded-xl border border-[var(--border)] bg-[#0b1110] p-3 space-y-1.5">
        <div class="flex items-center justify-between text-[11px] font-mono text-[#a3b5ae]">
          <span>Lead II Rhythm Simulation</span>
          <span class="font-semibold text-[#2dd4bf]">${hrDisplay} BPM</span>
        </div>
        <canvas id="ecgCanvas" width="560" height="72" class="w-full h-[72px] rounded"></canvas>
      </div>

      <!-- One-click Protocol Templates -->
      <div class="space-y-1.5">
        <div class="text-xs font-semibold text-[var(--text-2)]">Apply Quick Protocol Template</div>
        <div class="flex flex-wrap gap-1.5">
          ${protocols
            .map(
              (p) => `<button type="button" onclick="applyProtocolTemplate('${esc(p.id)}')" class="btn-outline px-2.5 py-1.5 rounded-md text-xs">${esc(p.label)}</button>`,
            )
            .join("")}
        </div>
      </div>

      <form onsubmit="savePrescription(event, ${v.id})" class="space-y-3 text-xs">
        <div>
          <label class="block text-[var(--text-2)] mb-1 font-medium">Diagnosis</label>
          <input id="rxDx" value="${esc(v.diagnosis || "")}" class="field-input" placeholder="Primary clinical impression" />
        </div>
        <div>
          <label class="block text-[var(--text-2)] mb-1 font-medium">Digital Prescription (Rx)</label>
          <textarea id="rxMed" rows="2" oninput="scheduleRxStockCheck()" class="field-input" placeholder="Medication, dose, frequency, duration">${esc(v.prescription || "")}</textarea>
        </div>
        <div>
          <label class="block text-[var(--text-2)] mb-1 font-medium">Diagnostics / Labs Ordered</label>
          <input id="rxLab" value="${esc(v.diagnostics_ordered || "")}" oninput="scheduleRxStockCheck()" class="field-input" placeholder="e.g., 12-Lead ECG, CBC, Rapid Malaria Kit" />
        </div>
        <div id="rxStockCheckBox" class="space-y-1.5"></div>
        <div>
          <label class="block text-[var(--text-2)] mb-1 font-medium">SOAP Notes</label>
          <textarea id="rxSoap" rows="3" class="field-input font-mono text-[11.5px]" placeholder="S: / O: / A: / P:">${esc(v.soap_notes || "")}</textarea>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[var(--text-2)] mb-1 font-medium">Signing Physician</label>
            <input id="rxSigner" value="${esc(v.signed_by || "Dr. A. Sharma")}" class="field-input" />
          </div>
          <div>
            <label class="block text-[var(--text-2)] mb-1 font-medium">Visit Status</label>
            <select id="rxStat" class="field-input">
              <option ${v.status === "Waiting" ? "selected" : ""}>Waiting</option>
              <option ${v.status === "In Call" ? "selected" : ""}>In Call</option>
              <option ${v.status === "Triage Complete" ? "selected" : ""}>Triage Complete</option>
              <option value="Completed">Completed (Close Visit)</option>
            </select>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-2">
          <button type="button" onclick="printCurrentTeleRx(${v.id})" class="btn-outline px-3.5 py-2.5 rounded-lg text-xs">Print QR Rx</button>
          <button type="submit" class="btn-accent flex-1 py-2.5 rounded-lg text-xs">Save Rx &amp; Update EHR</button>
        </div>
      </form>
    </div>

    <div id="consultVideoPane" class="hidden space-y-3 text-xs">
      <p class="text-[var(--text-2)]">Low-bandwidth teleconsultation room (350 kbps audio-first recommended). If your browser blocks embedded camera permissions, open directly in a new tab.</p>
      <div id="jitsiFrameContainer" class="rounded-xl overflow-hidden border border-[var(--border)] bg-black h-72 flex items-center justify-center text-white/70 text-xs">
        Click Video Room tab to load room.
      </div>
      <div class="flex justify-end">
        <a href="https://meet.jit.si/${encodeURIComponent(room)}" target="_blank" rel="noopener noreferrer" class="btn-outline px-3 py-1.5 rounded-md text-xs">Open room in new tab</a>
      </div>
    </div>
  `;

  openDrawer();
  startECG(v.triage_priority, hrDisplay);
  checkRxStockLive();
}

function scheduleRxStockCheck() {
  clearTimeout(rxMatchTimer);
  rxMatchTimer = setTimeout(checkRxStockLive, 220);
}

async function checkRxStockLive() {
  const box = document.getElementById("rxStockCheckBox");
  const rxEl = document.getElementById("rxMed");
  const labEl = document.getElementById("rxLab");
  if (!box || !rxEl || !labEl) return;

  const prescription = rxEl.value.trim();
  const diagnostics_ordered = labEl.value.trim();
  if (!prescription && !diagnostics_ordered) {
    box.innerHTML = "";
    return;
  }

  try {
    const res = await fetch("/api/inventory/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prescription, diagnostics_ordered }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const matches = data.matches || [];
    if (!matches.length) {
      box.innerHTML = "";
      return;
    }

    box.innerHTML = `
      <div class="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3 space-y-2">
        <div class="text-[11px] font-semibold text-[var(--text-2)]">${esc(t("rx_stock_title"))} (${matches.length})</div>
        <div class="space-y-1.5">
          ${matches
            .map((m) => {
              const statusCls = m.low_stock ? "sev-urgent" : m.expiring_soon ? "sev-priority" : "sev-routine";
              const statusLabel = m.low_stock ? t("rx_stock_low") : m.expiring_soon ? t("rx_stock_exp") : t("rx_stock_ok");
              const expInfo = m.expiring_soon && m.months_to_expiry !== null ? ` · Exp ${m.months_to_expiry === 0 ? "<1" : m.months_to_expiry} mo` : "";
              return `
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[var(--surface)] border border-[var(--border)] rounded-md px-2.5 py-2">
                  <div class="min-w-0">
                    <div class="font-semibold text-[var(--text)] truncate">${esc(m.item_name)}</div>
                    <div class="font-mono text-[10.5px] ${statusCls}">
                      ${esc(statusLabel)} · ${m.stock_percent}% (${m.units_available} ${esc(m.unit_label || "units")})${esc(expInfo)}
                    </div>
                  </div>
                  ${
                    m.low_stock || m.expiring_soon
                      ? `<button type="button" onclick="restockFromConsult(${m.id})" class="btn-accent px-2.5 py-1 rounded text-[10.5px] whitespace-nowrap shrink-0">${esc(t("rx_restock_btn"))}</button>`
                      : ""
                  }
                </div>`;
            })
            .join("")}
        </div>
      </div>`;
  } catch {
    // Silent when offline
  }
}

async function restockFromConsult(itemId) {
  const res = await fetch(`/api/inventory/${itemId}/restock`, { method: "POST" });
  if (res.ok) {
    showToast("Item restocked to 90% and pharmacy alert cleared.", "success");
    await loadDashboard({ silent: true });
    checkRxStockLive();
  }
}

function switchConsultTab(mode, room = "") {
  const isVideo = mode === "video";
  document.getElementById("tabNotesBtn").classList.toggle("active", !isVideo);
  document.getElementById("tabVideoBtn").classList.toggle("active", isVideo);
  document.getElementById("consultNotesPane").classList.toggle("hidden", isVideo);
  document.getElementById("consultVideoPane").classList.toggle("hidden", !isVideo);
  if (isVideo && room) {
    const host = document.getElementById("jitsiFrameContainer");
    if (!host.querySelector("iframe")) {
      host.innerHTML = `<iframe src="https://meet.jit.si/${encodeURIComponent(room)}#config.prejoinPageEnabled=false" allow="camera; microphone; fullscreen" class="w-full h-full border-0"></iframe>`;
    }
  }
}

function applyProtocolTemplate(templateId) {
  const tpl = (dashboardData?.protocols || []).find((p) => p.id === templateId);
  if (!tpl) return;
  document.getElementById("rxDx").value = tpl.diagnosis;
  document.getElementById("rxMed").value = tpl.prescription;
  document.getElementById("rxLab").value = tpl.diagnostics_ordered;
  document.getElementById("rxSoap").value = tpl.soap_notes;
  showToast(`Applied ${tpl.label} protocol template.`, "info");
  checkRxStockLive();
}

function printCurrentTeleRx(visitId) {
  const v = (dashboardData?.queue || []).find((x) => x.id === visitId);
  if (!v) return;
  const draftVisit = {
    ...v,
    diagnosis: document.getElementById("rxDx").value,
    prescription: document.getElementById("rxMed").value,
    diagnostics_ordered: document.getElementById("rxLab").value,
    signed_by: document.getElementById("rxSigner").value,
  };
  openPrintSlip(v, draftVisit);
}

async function savePrescription(e, visitId) {
  e.preventDefault();
  const res = await fetch(`/api/visits/${visitId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diagnosis: document.getElementById("rxDx").value,
      prescription: document.getElementById("rxMed").value,
      diagnostics_ordered: document.getElementById("rxLab").value,
      soap_notes: document.getElementById("rxSoap").value,
      signed_by: document.getElementById("rxSigner").value,
      status: document.getElementById("rxStat").value,
    }),
  });
  if (res.ok) {
    closeDrawer();
    showToast("Digital Rx & SOAP note saved to patient EHR.", "success");
    loadDashboard();
  }
}

function downloadFHIR() {
  if (!currentFHIR) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(currentFHIR, null, 2)], { type: "application/json" }));
  a.download = `${currentFHIR.patient.id}-FHIR.json`;
  a.click();
  showToast("ABDM / HL7-FHIR JSON exported.", "success");
}

// Modals
function openModal(id) {
  const el = document.getElementById(id);
  el.classList.remove("hidden");
  el.classList.add("flex");
}
function closeModal(id) {
  const el = document.getElementById(id);
  el.classList.add("hidden");
  el.classList.remove("flex");
}
function openTriageModal() {
  openModal("triageModal");
  updateLiveSeverity();
}
function openSOSModal() {
  openModal("sosModal");
}
function openReferralModal(patientId = null) {
  if (patientId) document.getElementById("refPatientSelect").value = String(patientId);
  openModal("referralModal");
}
function openFollowupModal() {
  const dateInput = document.getElementById("fuDueDate");
  if (dateInput && !dateInput.value) {
    const tomorrow = new Date(Date.now() + 86400000);
    dateInput.value = tomorrow.toISOString().slice(0, 10);
  }
  openModal("followupModal");
}
function openInventoryModal() {
  openModal("inventoryModal");
}

let livePreviewTimer = null;
function updateLiveSeverity() {
  clearTimeout(livePreviewTimer);
  livePreviewTimer = setTimeout(async () => {
    const f = Object.fromEntries(new FormData(document.getElementById("triageForm")).entries());
    try {
      const res = await fetch("/api/triage/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const data = await res.json();
      if (!data.ok) return;
      const box = document.getElementById("liveAssessmentBox");
      const badge = document.getElementById("livePriorityBadge");
      const reason = document.getElementById("liveReasonPreview");
      box.className = `p-3.5 rounded-lg space-y-1 ${calloutClass(data.priority)}`;
      badge.className = `font-mono text-xs ${sevClass(data.priority)}`;
      badge.textContent = `${data.priority} · ${data.score}/10`;
      reason.textContent = (data.reasons || []).join(" · ");
    } catch {
      // Offline preview fallback
      const sys = Number(f.bp_sys || 0);
      const spo2 = Number(f.spo2 || 100);
      const lvl = sys >= 145 || (spo2 > 0 && spo2 < 92) ? "Urgent" : sys >= 135 ? "Priority" : "Routine";
      document.getElementById("livePriorityBadge").textContent = `${lvl} (offline check)`;
    }
  }, 150);
}

// Offline Queue
function getOfflineQueue() {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_KEY) || "[]");
  } catch {
    return [];
  }
}

function updateOfflineBadge() {
  const n = getOfflineQueue().length;
  const b = document.getElementById("offlineCountBadge");
  b.textContent = `${n} queued`;
  b.classList.toggle("hidden", n === 0);
  document.querySelectorAll(".offline-count-badge").forEach((el) => {
    el.textContent = `${n}q`;
    el.classList.toggle("hidden", n === 0);
  });
  renderOfflineQueuePreview();
}

function renderOfflineQueuePreview() {
  const box = document.getElementById("offlineQueuePreview");
  const count = document.getElementById("ashaQueueCount");
  const q = getOfflineQueue();
  if (count) count.textContent = String(q.length);
  if (!box) return;
  if (!q.length) {
    box.innerHTML = `<div class="p-4 text-[var(--text-3)]">All records synced. Toggle Offline Mode to queue new entries locally.</div>`;
    return;
  }
  box.innerHTML = q
    .map(
      (item) => `<div class="px-5 py-3 flex items-center justify-between gap-2">
        <div>
          <div class="font-semibold text-[var(--text)]">${esc(item.name || "Patient")} · ${esc(item.village || "Sub-centre")}</div>
          <div class="text-[var(--text-2)]">${esc(item.complaint || "")}</div>
        </div>
        <span class="font-mono text-[11px] sev-priority">Pending sync</span>
      </div>`,
    )
    .join("");
}

function toggleOfflineMode() {
  isOffline = !isOffline;
  const label = isOffline ? "Offline Mode" : "Online · Auto-Sync";
  document.getElementById("connLabel").textContent = label;
  document.querySelectorAll(".conn-label").forEach((el) => (el.textContent = label));
  const ashaStatus = document.getElementById("ashaOfflineStatus");
  if (ashaStatus) {
    ashaStatus.textContent = isOffline ? "OFFLINE" : "ONLINE";
    ashaStatus.className = `font-mono text-xs ${isOffline ? "sev-priority" : "sev-routine"}`;
  }
  const b = document.getElementById("syncBanner");
  b.classList.toggle("hidden", !isOffline);
  b.classList.toggle("flex", isOffline);
  if (!isOffline) syncOfflineNow();
}

async function syncOfflineNow() {
  const q = getOfflineQueue();
  if (!q.length) {
    showToast("No offline entries waiting to sync.", "info");
    return;
  }
  const res = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: q }),
  });
  const data = await res.json();
  if (data.ok) {
    localStorage.removeItem(OFFLINE_KEY);
    updateOfflineBadge();
    showToast(`Synced ${data.synced_count} offline triage record(s).`, "success");
    loadDashboard();
  }
}

function fillTriageSample(key) {
  const sample = TRIAGE_SAMPLES[key];
  const form = document.getElementById("triageForm");
  if (!sample || !form) return;
  for (const [k, v] of Object.entries(sample)) {
    const el = form.elements.namedItem(k);
    if (el) el.value = v;
  }
  updateLiveSeverity();
}

function renderAlerts() {
  if (!dashboardData) return;
  const alerts = dashboardData.alerts || [];
  const unread = dashboardData.unread_alerts_count || 0;
  const lowStockAlerts = alerts.filter((a) => a.type === "low_stock");
  const expiryAlerts = alerts.filter((a) => a.type === "expiry");

  // Header bell badge
  const bellCount = document.getElementById("alertsBellCount");
  if (bellCount) {
    bellCount.textContent = unread > 99 ? "99+" : String(unread);
    bellCount.classList.toggle("hidden", unread === 0);
  }
  const drawerMeta = document.getElementById("alertsDrawerMeta");
  if (drawerMeta) {
    drawerMeta.textContent = `${unread} unread · ${lowStockAlerts.length} low stock · ${expiryAlerts.length} expiring`;
  }

  // Last reminder dispatch note
  const noteEl = document.getElementById("lastDispatchNote");
  if (noteEl) {
    const d = dashboardData.last_dispatch;
    if (d) {
      noteEl.textContent = `Last reminder sent ${d.sent_at} (${d.item_count} item(s) via ${d.channel}).`;
      noteEl.classList.remove("hidden");
    } else {
      noteEl.classList.add("hidden");
    }
  }

  // Inline Queue Pharmacy Alert Strip
  const queueStrip = document.getElementById("queueStockAlertStrip");
  const queueText = document.getElementById("queueStockAlertText");
  if (queueStrip && queueText) {
    if (lowStockAlerts.length > 0) {
      const names = lowStockAlerts.slice(0, 2).map((a) => a.title.replace(/^(Critical|Low) stock:\s*/, "")).join(", ");
      const extra = lowStockAlerts.length > 2 ? ` +${lowStockAlerts.length - 2} more` : "";
      queueText.textContent = `${lowStockAlerts.length} essential item(s) below reorder threshold (${names}${extra}).`;
      queueStrip.classList.remove("hidden");
      queueStrip.classList.add("flex");
    } else {
      queueStrip.classList.add("hidden");
      queueStrip.classList.remove("flex");
    }
  }

  // Inline Inventory Alert Banner
  const invBanner = document.getElementById("inventoryAlertBanner");
  const invTitle = document.getElementById("invBannerTitle");
  const invText = document.getElementById("invBannerText");
  if (invBanner && invTitle && invText) {
    if (lowStockAlerts.length > 0 || expiryAlerts.length > 0) {
      invTitle.textContent = `${lowStockAlerts.length} low-stock item(s)${expiryAlerts.length ? ` · ${expiryAlerts.length} expiring soon` : ""}`;
      invText.textContent = [...lowStockAlerts, ...expiryAlerts]
        .slice(0, 3)
        .map((a) => a.title)
        .join(" · ");
      invBanner.classList.remove("hidden");
      invBanner.classList.add("flex");
    } else {
      invBanner.classList.add("hidden");
      invBanner.classList.remove("flex");
    }
  }

  // Browser Notification button label sync
  const notifyBtn = document.getElementById("browserNotifyBtn");
  if (notifyBtn) {
    if (!("Notification" in window)) {
      notifyBtn.textContent = "Browser Alerts Unavailable";
    } else if (Notification.permission === "granted") {
      notifyBtn.textContent = "Browser Alerts Active";
    } else if (Notification.permission === "denied") {
      notifyBtn.textContent = "Alerts Blocked in Browser";
    } else {
      notifyBtn.textContent = "Enable Browser Alerts";
    }
  }

  // Drawer list
  const listEl = document.getElementById("alertsList");
  if (!listEl) return;
  let filtered = alerts;
  if (currentAlertFilter !== "all") {
    filtered = alerts.filter((a) => a.type === currentAlertFilter);
  }
  if (!filtered.length) {
    listEl.innerHTML = `<div class="p-8 text-center text-xs text-[var(--text-3)] space-y-1">
      <div class="font-semibold text-[var(--text)]">${esc(t("alerts_all_clear"))}</div>
      <p>${esc(t("alerts_empty_sub"))}</p>
    </div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((a) => {
      const actionBtn =
        a.recommended_action === "restock"
          ? `<button type="button" onclick="restockItem(${a.entity_id})" class="btn-accent px-2.5 py-1 rounded text-[11px] whitespace-nowrap">${esc(t("btn_restock"))}</button>`
          : a.recommended_action === "consult"
          ? `<button type="button" onclick="closeAlertsDrawer(); openTeleDrawer(${a.entity_id});" class="btn-accent px-2.5 py-1 rounded text-[11px] whitespace-nowrap">Open Consult</button>`
          : `<button type="button" onclick="closeAlertsDrawer(); switchView('followups');" class="btn-outline px-2.5 py-1 rounded text-[11px] whitespace-nowrap">View Visits</button>`;
      const typeLabel = a.type === "low_stock" ? "Low Stock" : a.type === "expiry" ? "Expiry" : "Clinical";
      return `
        <div class="p-4 space-y-2 text-xs ${a.acknowledged ? "opacity-55" : "bg-[var(--surface)]"}">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-mono text-[10.5px] ${sevClass(a.severity)}">${esc(a.severity)} · ${typeLabel}</div>
              <div class="font-bold text-[var(--text)] mt-0.5">${esc(a.title)}</div>
            </div>
            <span class="font-mono text-[10px] text-[var(--text-3)] shrink-0">${esc(a.created_at)}</span>
          </div>
          <p class="text-[var(--text-2)] leading-relaxed">${esc(a.message)}</p>
          <div class="flex items-center gap-2 pt-0.5">
            ${actionBtn}
            ${
              a.acknowledged
                ? `<span class="text-[11px] text-[var(--text-3)]">${esc(t("alerts_acked"))}</span>`
                : `<button type="button" onclick="acknowledgeAlert('${esc(a.id)}')" class="btn-outline px-2.5 py-1 rounded text-[11px] whitespace-nowrap">${esc(t("alerts_ack"))}</button>`
            }
          </div>
        </div>`;
    })
    .join("");
}

function setAlertFilter(filter) {
  currentAlertFilter = filter;
  document.querySelectorAll("[data-afilter]").forEach((b) => b.classList.toggle("active", b.dataset.afilter === filter));
  renderAlerts();
}

function openAlertsDrawer(filter = null) {
  if (filter) setAlertFilter(filter);
  const d = document.getElementById("alertsDrawer");
  d.classList.remove("hidden");
  requestAnimationFrame(() => d.classList.add("drawer-open"));
  renderAlerts();
}

function closeAlertsDrawer() {
  const d = document.getElementById("alertsDrawer");
  if (!d) return;
  d.classList.remove("drawer-open");
  setTimeout(() => d.classList.add("hidden"), 240);
}

async function acknowledgeAlert(alertId) {
  await fetch(`/api/alerts/${encodeURIComponent(alertId)}/acknowledge`, { method: "POST" });
  loadDashboard();
}

async function acknowledgeAllAlerts() {
  await fetch("/api/alerts/acknowledge-all", { method: "POST" });
  showToast("All notifications marked as read.", "success");
  loadDashboard();
}

async function sendReorderDigest() {
  const res = await fetch("/api/alerts/digest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel: "District Drug Store + SMS" }),
  });
  const data = await res.json();
  if (data.ok) {
    showToast(data.message, data.count > 0 ? "success" : "info");
    loadDashboard();
  }
}

async function enableBrowserNotifications() {
  if (!("Notification" in window)) {
    showToast("This browser does not support desktop notifications.", "info");
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === "granted") {
    showToast("Browser alerts enabled for low-stock warnings.", "success");
    fireBrowserNotification("CareAccess Alerts Enabled", "You will be notified immediately when stock drops below reorder thresholds.");
  } else {
    showToast("Browser notification permission was not granted; in-app alerts stay active.", "info");
  }
  renderAlerts();
}

function fireBrowserNotification(title, body) {
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body });
    }
  } catch {
    // Ignore blocked notification contexts (e.g., sandboxed iframes)
  }
}

async function restockAllLow() {
  const res = await fetch("/api/inventory/restock-all", { method: "POST" });
  const data = await res.json();
  if (data.ok) {
    showToast(
      data.count > 0
        ? `Restocked ${data.count} low-stock item(s) to 90% and cleared alerts.`
        : "No items are currently below reorder threshold.",
      data.count > 0 ? "success" : "info",
    );
    loadDashboard();
  }
}

async function submitTriage(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  if (isOffline) {
    const q = getOfflineQueue();
    q.push(payload);
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(q));
    updateOfflineBadge();
    closeModal("triageModal");
    e.target.reset();
    showToast("Saved to local offline queue.", "info");
    return;
  }
  const res = await fetch("/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (data.ok) {
    closeModal("triageModal");
    e.target.reset();
    const extra = data.priority === "Urgent" ? " · District referral & 108 standby created" : "";
    showToast(`Logged · Priority: ${data.priority}${extra}`, data.priority === "Urgent" ? "danger" : "success");
    if (data.priority === "Urgent") {
      fireBrowserNotification("Urgent Patient Triaged", `${payload.name} flagged Urgent — auto-referral created.`);
    }
    loadDashboard();
  }
}

async function submitReferral(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    patient_id: Number(fd.get("patient_id")),
    to_facility: fd.get("to_facility"),
    urgency: fd.get("urgency"),
    reason: fd.get("reason"),
    handover_notes: fd.get("handover_notes"),
    ambulance_dispatched: fd.get("ambulance_dispatched") === "on",
  };
  const res = await fetch("/api/referrals", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    closeModal("referralModal");
    e.target.reset();
    switchView("referrals");
    showToast("Referral created and logged.", "success");
    loadDashboard();
  }
}

async function submitFollowup(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  payload.patient_id = Number(payload.patient_id);
  const res = await fetch("/api/followups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    closeModal("followupModal");
    e.target.reset();
    showToast("Follow-up visit scheduled.", "success");
    loadDashboard();
  }
}

async function submitInventoryItem(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  const res = await fetch("/api/inventory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (res.ok) {
    closeModal("inventoryModal");
    e.target.reset();
    if (data.triggered_alert) {
      showToast(`${data.triggered_alert.title} — added to Notifications.`, "danger");
      fireBrowserNotification(data.triggered_alert.title, data.triggered_alert.message);
    } else {
      showToast("Stock item added to pharmacy register.", "success");
    }
    loadDashboard();
  }
}

async function simulateIncomingAlert() {
  const sample = SIM_ALERTS[simIndex % SIM_ALERTS.length];
  simIndex += 1;
  const res = await fetch("/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sample),
  });
  const data = await res.json();
  if (data.ok) {
    if (currentRole === "doctor") switchView("queue");
    triggerMapSOSPulse(`Incoming ${sample.village} alert: ${sample.name} (${data.priority})`);
    showToast(`Incoming alert: ${sample.name} flagged ${data.priority}.`, "danger");
    fireBrowserNotification(`Incoming ${sample.village} Alert`, `${sample.name} auto-flagged ${data.priority}`);
    loadDashboard();
  }
}

async function advanceReferral(id) {
  await fetch(`/api/referrals/${id}/advance`, { method: "POST" });
  showToast("Referral stage advanced.", "success");
  loadDashboard();
}
async function toggleFollowup(id) {
  await fetch(`/api/followups/${id}/toggle`, { method: "POST" });
  loadDashboard();
}
async function adjustStock(id, delta) {
  const res = await fetch(`/api/inventory/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ delta }),
  });
  const data = await res.json();
  if (data.triggered_alert) {
    showToast(`${data.triggered_alert.title} (${data.stock_percent}%) — check Notifications.`, "danger");
    fireBrowserNotification(data.triggered_alert.title, data.triggered_alert.message);
  }
  loadDashboard();
}
async function restockItem(id) {
  const res = await fetch(`/api/inventory/${id}/restock`, { method: "POST" });
  if (res.ok) {
    showToast("Restock order confirmed (stock replenished to 90%).", "success");
    loadDashboard();
  }
}

async function triggerSOS() {
  const res = await fetch("/api/sos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      patient_id: Number(document.getElementById("sosPatientSelect").value),
      reason: document.getElementById("sosReasonInput").value,
    }),
  });
  const data = await res.json();
  closeModal("sosModal");
  showToast(data.message, "danger");
  triggerMapSOSPulse("108 Ambulance dispatched to District Hospital");
  loadDashboard();
}

function triggerMapSOSPulse(msg) {
  const dot = document.getElementById("sosPulseDot");
  const motion = document.getElementById("sosMotion");
  if (dot && motion) {
    dot.setAttribute("opacity", "1");
    motion.beginElement();
    document.getElementById("mapStatusText").textContent = msg;
    setTimeout(() => dot.setAttribute("opacity", "0"), 6000);
  }
}

function startECG(priority, hr = 76) {
  const canvas = document.getElementById("ecgCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const color = priority === "Urgent" ? "#f87171" : priority === "Priority" ? "#fbbf24" : "#2dd4bf";
  const speed = Math.max(1.6, Math.min(3.6, hr / 36));
  let x = 0;
  let phase = 0;
  let prevX = 0;
  let prevY = h / 2;

  ctx.fillStyle = "#0b1110";
  ctx.fillRect(0, 0, w, h);

  function ecgY(t) {
    const p = t % 1;
    if (p > 0.1 && p < 0.16) return -6 * Math.sin(((p - 0.1) / 0.06) * Math.PI);
    if (p > 0.22 && p < 0.25) return 7;
    if (p >= 0.25 && p < 0.29) return -26;
    if (p >= 0.29 && p < 0.33) return 11;
    if (p > 0.42 && p < 0.54) return -8 * Math.sin(((p - 0.42) / 0.12) * Math.PI);
    return 0;
  }

  function frame() {
    ctx.fillStyle = "rgba(11, 17, 16, 0.08)";
    ctx.fillRect(x, 0, 16, h);
    phase += 0.011 * speed;
    const nextX = (x + speed) % w;
    const nextY = h / 2 + ecgY(phase);
    if (nextX > prevX) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(nextX, nextY);
      ctx.stroke();
    }
    prevX = nextX;
    prevY = nextY;
    x = nextX;
    ecgAnimId = requestAnimationFrame(frame);
  }
  ecgAnimId = requestAnimationFrame(frame);
}

function startVoiceTriage() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    showToast("Voice dictation requires Chrome or Edge.", "info");
    return;
  }
  const btn = document.getElementById("voiceMicBtn");
  const rec = new SpeechRec();
  rec.lang = SPEECH_LANG[currentLang] || "en-IN";
  btn.classList.add("mic-active");
  btn.querySelector("span").textContent = "Listening...";
  rec.onresult = (e) => {
    const box = document.querySelector('#triageForm textarea[name="complaint"]');
    box.value = (box.value ? box.value + " " : "") + e.results[0][0].transcript;
    updateLiveSeverity();
  };
  rec.onend = () => {
    btn.classList.remove("mic-active");
    btn.querySelector("span").textContent = "Voice Dictate";
  };
  rec.onerror = () => {
    btn.classList.remove("mic-active");
    btn.querySelector("span").textContent = "Voice Dictate";
    showToast("Could not capture audio. Please type complaint.", "info");
  };
  rec.start();
}

function openCmdPalette() {
  openModal("cmdModal");
  const input = document.getElementById("cmdInput");
  input.value = "";
  input.focus();
  renderCmdResults("");
}

function renderCmdResults(q) {
  const actions = [
    { label: "Open Low-Stock Alerts & Notifications", run: () => { closeModal("cmdModal"); openAlertsDrawer("low_stock"); } },
    { label: "Send Reorder Reminder Digest", run: () => { closeModal("cmdModal"); sendReorderDigest(); } },
    { label: "Restock All Low-Stock Items", run: () => { closeModal("cmdModal"); restockAllLow(); } },
    { label: "New Digital Triage Intake", run: () => { closeModal("cmdModal"); openTriageModal(); } },
    { label: "Simulate Incoming Emergency Alert", run: () => { closeModal("cmdModal"); simulateIncomingAlert(); } },
    { label: "Create Manual Referral", run: () => { closeModal("cmdModal"); openReferralModal(); } },
    { label: "Schedule Follow-Up Visit", run: () => { closeModal("cmdModal"); openFollowupModal(); } },
    { label: "Open Clinical Triage Rules", run: () => { closeModal("cmdModal"); switchView("rules"); } },
    { label: "Switch to ASHA Field Mode", run: () => { closeModal("cmdModal"); setRole("asha"); } },
    { label: "Toggle Offline Sync Mode", run: () => { closeModal("cmdModal"); toggleOfflineMode(); } },
    { label: "Emergency 108 SOS Escalation", run: () => { closeModal("cmdModal"); openSOSModal(); } },
    { label: "Reset Demo Baseline", run: () => { closeModal("cmdModal"); resetDemoData(); } },
    ...(dashboardData?.patients || []).map((p) => ({
      label: `Patient EHR: ${p.name} (${p.abdm_id})`,
      run: () => { closeModal("cmdModal"); openEHRDrawer(p.id); },
    })),
  ].filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));

  const box = document.getElementById("cmdResults");
  box.innerHTML = "";
  if (!actions.length) {
    box.innerHTML = `<div class="px-3 py-4 text-[var(--text-3)]">No matching commands.</div>`;
    return;
  }
  actions.forEach((a) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text)] transition";
    btn.textContent = a.label;
    btn.onclick = a.run;
    box.appendChild(btn);
  });
}

async function resetDemoData() {
  const res = await fetch("/api/demo/reset", { method: "POST" });
  const data = await res.json();
  if (data.ok) {
    localStorage.removeItem(OFFLINE_KEY);
    updateOfflineBadge();
    filterByVillage("");
    showToast(data.message, "success");
    loadDashboard();
  }
}

document.getElementById("cmdInput").addEventListener("input", (e) => renderCmdResults(e.target.value));
document.getElementById("queueSearch").addEventListener("input", (e) => {
  searchQuery = e.target.value.trim();
  document.getElementById("clearVillageBtn").classList.toggle("hidden", !searchQuery);
  renderQueue();
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openCmdPalette();
  }
  if (e.key === "Escape") {
    ["cmdModal", "triageModal", "sosModal", "rxPrintModal", "referralModal", "followupModal", "inventoryModal"].forEach(closeModal);
    closeDrawer();
    closeAlertsDrawer();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  syncThemeIcon();
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang && I18N[savedLang]) setLanguage(savedLang);
  } catch {
    // Ignore storage errors
  }
  updateOfflineBadge();
  loadDashboard();

  autoRefreshTimer = setInterval(() => {
    if (isOffline || document.hidden || isUiOverlayOpen()) return;
    loadDashboard({ silent: true });
  }, 15000);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
});
