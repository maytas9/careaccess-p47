import html
from datetime import datetime, timezone
from flask import Flask, jsonify, render_template, request, send_from_directory
from database import get_db, init_db, log_audit, reset_db

app = Flask(__name__)
init_db()


def _clean(val, default="", max_len=300):
    text = str(val if val is not None else default).strip()[:max_len]
    return html.escape(text, quote=True)


def _safe_int(val, default=None):
    try:
        if val in (None, ""):
            return default
        return int(float(val))
    except (ValueError, TypeError):
        return default


def _safe_float(val, default=None):
    try:
        if val in (None, ""):
            return default
        return float(val)
    except (ValueError, TypeError):
        return default


@app.after_request
def add_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    return response


@app.errorhandler(400)
def bad_request(err):
    return jsonify({"ok": False, "error": "Invalid request payload"}), 400


@app.errorhandler(404)
def not_found(err):
    if request.path.startswith("/api/"):
        return jsonify({"ok": False, "error": "Resource not found"}), 404
    return render_template("landing.html"), 404


@app.errorhandler(500)
def server_error(err):
    return jsonify({"ok": False, "error": "Internal server error"}), 500


def compute_triage_priority(bp_sys, bp_dia, spo2, temp_f, complaint, risk_category):
    """Rule-based clinical triage engine for frontline health workers."""
    text = (complaint or "").lower()
    red_flags = [
        "chest", "bleeding", "hemorrhage", "seizure", "unconscious",
        "blurred vision", "severe headache", "breathless", "hypoxia"
    ]
    if (
        (bp_sys and bp_sys >= 145)
        or (bp_dia and bp_dia >= 95)
        or (spo2 and spo2 < 92)
        or (temp_f and temp_f >= 103.0)
        or any(flag in text for flag in red_flags)
    ):
        return "Urgent"
    if (
        (bp_sys and bp_sys >= 135)
        or (spo2 and spo2 < 95)
        or (temp_f and temp_f >= 101.0)
        or risk_category in ("Maternal", "Cardiac")
    ):
        return "Priority"
    return "Routine"


def _insert_triage(data, source="ONLINE"):
    conn = get_db()
    cur = conn.cursor()

    name = _clean(data.get("name"), "Unknown Patient", 100) or "Unknown Patient"
    age = max(0, min(120, _safe_int(data.get("age"), 30)))
    sex = _clean(data.get("sex"), "F", 10)
    village = _clean(data.get("village"), "Belpur", 80) or "Belpur"
    facility = _clean(data.get("origin_facility"), f"{village} Sub-centre", 100) or f"{village} Sub-centre"
    phone = _clean(data.get("phone"), "", 20)
    risk_category = _clean(data.get("risk_category"), "Routine", 30)
    abdm_id = _clean(data.get("abdm_id"), "", 40) or f"ABDM-91-{datetime.now().strftime('%H%M%S')}"

    bp_sys = _safe_int(data.get("bp_sys"))
    bp_dia = _safe_int(data.get("bp_dia"))
    spo2 = _safe_int(data.get("spo2"))
    temp_f = _safe_float(data.get("temp_f"))
    complaint = _clean(data.get("complaint"), "General checkup", 300) or "General checkup"
    worker = _clean(data.get("worker"), "ASHA Frontline Worker", 80) or "ASHA Frontline Worker"

    vitals_parts = []
    if bp_sys and bp_dia:
        vitals_parts.append(f"BP {bp_sys}/{bp_dia}")
    if spo2:
        vitals_parts.append(f"SpO2 {spo2}%")
    if temp_f:
        vitals_parts.append(f"Temp {temp_f}°F")
    vitals_str = " · ".join(vitals_parts) if vitals_parts else "Vitals recorded"

    priority = compute_triage_priority(bp_sys, bp_dia, spo2, temp_f, complaint, risk_category)

    existing = cur.execute("SELECT id FROM patients WHERE abdm_id = ?", (abdm_id,)).fetchone()
    if existing:
        patient_id = existing["id"]
    else:
        cur.execute(
            """INSERT INTO patients (abdm_id, name, age, sex, village, origin_facility, phone, risk_category)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (abdm_id, name, age, sex, village, facility, phone, risk_category),
        )
        patient_id = cur.lastrowid

    safe_name = "".join(ch for ch in name if ch.isalnum()) or "Patient"
    room_slug = f"CareAccess-P47-{safe_name}-{patient_id}"
    cur.execute(
        """INSERT INTO visits
           (patient_id, facility, doctor_or_worker, vitals, complaint, triage_priority, status, teleconsult_room)
           VALUES (?, ?, ?, ?, ?, ?, 'Waiting', ?)""",
        (patient_id, facility, worker, vitals_str, complaint, priority, room_slug),
    )
    visit_id = cur.lastrowid

    if priority == "Urgent":
        cur.execute(
            """INSERT INTO referrals (patient_id, from_facility, to_facility, reason, stage, ambulance_dispatched, status)
               VALUES (?, ?, 'District Hospital Emergency', ?, 2, 1, 'Active')""",
            (patient_id, facility, f"Auto-escalated Urgent Triage: {complaint}"),
        )

    sev = "danger" if priority == "Urgent" else "warning" if priority == "Priority" else "info"
    log_audit(
        conn,
        worker,
        f"TRIAGE_{source}",
        f"{name} ({abdm_id}) logged from {facility} · Auto-priority: {priority}",
        sev,
    )

    conn.commit()
    conn.close()
    return {"patient_id": patient_id, "visit_id": visit_id, "priority": priority}


@app.route("/")
def landing():
    return render_template("landing.html")


@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")


@app.route("/sw.js")
def service_worker():
    return send_from_directory("static", "sw.js", mimetype="application/javascript")


@app.route("/manifest.json")
def manifest():
    return send_from_directory("static", "manifest.json", mimetype="application/manifest+json")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "CareAccess-P47"})


@app.route("/api/audit", methods=["GET"])
def get_audit():
    conn = get_db()
    rows = conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 30").fetchall()
    conn.close()
    return jsonify({"ok": True, "logs": [dict(r) for r in rows]})


@app.route("/api/demo/reset", methods=["POST"])
def demo_reset():
    reset_db()
    return jsonify({"ok": True, "message": "Demo dataset reset to clean baseline."})


@app.route("/api/dashboard", methods=["GET"])
def get_dashboard():
    conn = get_db()
    cur = conn.cursor()

    queue_rows = cur.execute("""
        SELECT v.*, p.abdm_id, p.name, p.age, p.sex, p.village, p.origin_facility, p.risk_category
        FROM visits v
        JOIN patients p ON v.patient_id = p.id
        WHERE v.status != 'Completed'
        ORDER BY
            CASE v.triage_priority
                WHEN 'Urgent' THEN 1
                WHEN 'Priority' THEN 2
                ELSE 3
            END,
            v.created_at DESC
    """).fetchall()

    referrals = cur.execute("""
        SELECT r.*, p.name, p.abdm_id, p.age, p.sex, p.risk_category
        FROM referrals r
        JOIN patients p ON r.patient_id = p.id
        ORDER BY r.stage DESC, r.updated_at DESC
    """).fetchall()

    inventory = cur.execute("SELECT * FROM inventory ORDER BY stock_percent ASC").fetchall()

    followups = cur.execute("""
        SELECT f.*, p.name, p.abdm_id, p.village
        FROM followups f
        JOIN patients p ON f.patient_id = p.id
        ORDER BY f.completed ASC, f.due_date ASC
    """).fetchall()

    patients = cur.execute("SELECT * FROM patients ORDER BY id DESC").fetchall()

    audit_logs = cur.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 20").fetchall()

    subcentre_rows = cur.execute("""
        SELECT origin_facility AS facility,
               COUNT(DISTINCT p.id) AS patients,
               SUM(CASE WHEN v.triage_priority = 'Urgent' AND v.status != 'Completed' THEN 1 ELSE 0 END) AS urgent
        FROM patients p
        LEFT JOIN visits v ON v.patient_id = p.id
        GROUP BY origin_facility
        ORDER BY patients DESC
    """).fetchall()

    total_visits = cur.execute("SELECT COUNT(*) FROM visits").fetchone()[0]
    waiting_count = sum(1 for r in queue_rows if r["status"] in ("Waiting", "Triage Complete"))
    urgent_count = sum(1 for r in queue_rows if r["triage_priority"] == "Urgent")
    active_referrals = sum(1 for r in referrals if r["status"] != "Completed")
    pending_followups = sum(1 for f in followups if f["completed"] == 0)
    completed_followups = sum(1 for f in followups if f["completed"] == 1)
    low_stock_items = sum(1 for i in inventory if i["stock_percent"] <= i["reorder_level"])
    avg_stock = round(sum(i["stock_percent"] for i in inventory) / len(inventory)) if inventory else 100

    referral_progress_pct = (
        round((sum(r["stage"] for r in referrals) / (len(referrals) * 4)) * 100)
        if referrals else 100
    )
    followup_coverage_pct = (
        round((completed_followups / len(followups)) * 100)
        if followups else 100
    )
    teleconsult_sla_pct = max(72, min(98, 96 - urgent_count * 2))

    conn.close()
    return jsonify({
        "kpis": {
            "teleconsults_today": total_visits + 37,
            "waiting_queue": waiting_count,
            "urgent_cases": urgent_count,
            "active_referrals": active_referrals,
            "pending_followups": pending_followups,
            "stock_health": avg_stock,
            "low_stock_count": low_stock_items,
        },
        "quality": {
            "referral_progress_pct": referral_progress_pct,
            "followup_coverage_pct": followup_coverage_pct,
            "stock_readiness_pct": avg_stock,
            "teleconsult_sla_pct": teleconsult_sla_pct,
            "avg_wait_minutes": 9 + waiting_count,
            "subcentres": [dict(s) for s in subcentre_rows],
        },
        "queue": [dict(r) for r in queue_rows],
        "referrals": [dict(r) for r in referrals],
        "inventory": [dict(i) for i in inventory],
        "followups": [dict(f) for f in followups],
        "patients": [dict(p) for p in patients],
        "audit_logs": [dict(a) for a in audit_logs],
    })


@app.route("/api/triage", methods=["POST"])
def create_triage():
    data = request.get_json(silent=True) or {}
    result = _insert_triage(data, source="ONLINE")
    return jsonify({"ok": True, **result}), 201


@app.route("/api/sync", methods=["POST"])
def sync_offline_queue():
    payload = request.get_json(silent=True) or {}
    items = payload.get("items", [])
    if not isinstance(items, list):
        return jsonify({"ok": False, "error": "items must be a list"}), 400
    results = [_insert_triage(item, source="OFFLINE_SYNC") for item in items if isinstance(item, dict)]
    return jsonify({"ok": True, "synced_count": len(results), "results": results})


@app.route("/api/patients/<int:patient_id>/record", methods=["GET"])
def get_patient_record(patient_id):
    conn = get_db()
    patient = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not patient:
        conn.close()
        return jsonify({"error": "Patient not found"}), 404

    visits = conn.execute(
        "SELECT * FROM visits WHERE patient_id = ? ORDER BY created_at DESC", (patient_id,)
    ).fetchall()
    referrals = conn.execute(
        "SELECT * FROM referrals WHERE patient_id = ? ORDER BY updated_at DESC", (patient_id,)
    ).fetchall()
    followups = conn.execute(
        "SELECT * FROM followups WHERE patient_id = ? ORDER BY due_date ASC", (patient_id,)
    ).fetchall()
    conn.close()

    p = dict(patient)
    v_list = [dict(v) for v in visits]

    fhir_bundle = {
        "resourceType": "Bundle",
        "type": "document",
        "standard": "ABDM / HL7-FHIR-R4-Lite",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "patient": {
            "id": p["abdm_id"],
            "name": p["name"],
            "gender": p["sex"],
            "age": p["age"],
            "address": p["village"],
        },
        "encounters": [
            {
                "date": v["created_at"],
                "facility": v["facility"],
                "vitals": v["vitals"],
                "complaint": v["complaint"],
                "diagnosis": v["diagnosis"],
                "prescription": v["prescription"],
                "diagnostics": v["diagnostics_ordered"],
            }
            for v in v_list
        ],
    }

    return jsonify({
        "patient": p,
        "visits": v_list,
        "referrals": [dict(r) for r in referrals],
        "followups": [dict(f) for f in followups],
        "fhir_bundle": fhir_bundle,
    })


@app.route("/api/visits/<int:visit_id>", methods=["PATCH"])
def update_visit(visit_id):
    data = request.get_json(silent=True) or {}
    conn = get_db()
    fields = []
    values = []
    for key in ("status", "diagnosis", "prescription", "diagnostics_ordered", "triage_priority"):
        if key in data:
            fields.append(f"{key} = ?")
            values.append(_clean(data[key], "", 500))
    if fields:
        values.append(visit_id)
        conn.execute(f"UPDATE visits SET {', '.join(fields)} WHERE id = ?", values)
        log_audit(conn, "Dr. A. Sharma", "RX_UPDATED", f"Updated EHR/Rx for Visit #{visit_id} ({data.get('status', 'Updated')})", "info")
        conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/api/referrals/<int:ref_id>/advance", methods=["POST"])
def advance_referral(ref_id):
    conn = get_db()
    ref = conn.execute(
        "SELECT r.*, p.name FROM referrals r JOIN patients p ON r.patient_id = p.id WHERE r.id = ?",
        (ref_id,),
    ).fetchone()
    if not ref:
        conn.close()
        return jsonify({"error": "Referral not found"}), 404
    new_stage = min(4, ref["stage"] + 1)
    new_status = "Completed" if new_stage == 4 else "Active"
    conn.execute(
        "UPDATE referrals SET stage = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (new_stage, new_status, ref_id),
    )
    log_audit(conn, "PHC Referral Desk", "REFERRAL_ADVANCED", f"{ref['name']} moved to Stage {new_stage}/4 ({new_status})", "info")
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "stage": new_stage, "status": new_status})


@app.route("/api/sos", methods=["POST"])
def trigger_sos():
    data = request.get_json(silent=True) or {}
    patient_id = _safe_int(data.get("patient_id"), 1)
    reason = _clean(data.get("reason"), "Emergency SOS Escalation from PHC Hub", 240)
    conn = get_db()
    patient = conn.execute("SELECT name, abdm_id FROM patients WHERE id = ?", (patient_id,)).fetchone()
    p_label = f"{patient['name']} ({patient['abdm_id']})" if patient else f"Patient #{patient_id}"
    conn.execute(
        """INSERT INTO referrals (patient_id, from_facility, to_facility, reason, stage, ambulance_dispatched, status)
           VALUES (?, 'PHC Gaganpur Hub', 'District Hospital Emergency', ?, 4, 1, 'Escalated')""",
        (patient_id, reason),
    )
    conn.execute(
        "UPDATE visits SET status = 'Escalated', triage_priority = 'Urgent' WHERE patient_id = ? AND status != 'Completed'",
        (patient_id,),
    )
    log_audit(conn, "PHC Emergency Desk", "SOS_108_DISPATCH", f"108 Ambulance & EHR transferred for {p_label}", "danger")
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "message": "Emergency escalated. Longitudinal EHR transferred & 108 Ambulance dispatched."})


@app.route("/api/inventory/<int:item_id>", methods=["PATCH"])
def update_inventory(item_id):
    data = request.get_json(silent=True) or {}
    delta = _safe_int(data.get("delta"), 0)
    conn = get_db()
    item = conn.execute("SELECT * FROM inventory WHERE id = ?", (item_id,)).fetchone()
    if not item:
        conn.close()
        return jsonify({"error": "Item not found"}), 404
    new_pct = max(0, min(100, item["stock_percent"] + delta))
    new_units = max(0, item["units_available"] + delta * 10)
    conn.execute(
        "UPDATE inventory SET stock_percent = ?, units_available = ? WHERE id = ?",
        (new_pct, new_units, item_id),
    )
    sev = "warning" if new_pct <= item["reorder_level"] else "info"
    log_audit(conn, "PHC Pharmacy", "STOCK_UPDATED", f"{item['item_name']} adjusted to {new_pct}% ({new_units} units)", sev)
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "stock_percent": new_pct, "units_available": new_units})


@app.route("/api/followups/<int:fid>/toggle", methods=["POST"])
def toggle_followup(fid):
    conn = get_db()
    conn.execute(
        "UPDATE followups SET completed = CASE WHEN completed = 1 THEN 0 ELSE 1 END WHERE id = ?",
        (fid,),
    )
    log_audit(conn, "ASHA / ANM Desk", "FOLLOWUP_TOGGLED", f"Updated completion status for Follow-Up Task #{fid}", "info")
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
