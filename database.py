import sqlite3
from datetime import datetime, timedelta

DB_PATH = "careaccess.db"


def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    return conn


def log_audit(conn, actor, action, details, severity="info"):
    conn.execute(
        "INSERT INTO audit_logs (actor, action, details, severity) VALUES (?, ?, ?, ?)",
        (actor, action, details, severity),
    )


def init_db():
    conn = get_db()
    cur = conn.cursor()

    cur.executescript("""
    CREATE TABLE IF NOT EXISTS patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        abdm_id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        age INTEGER NOT NULL,
        sex TEXT NOT NULL,
        village TEXT NOT NULL,
        origin_facility TEXT NOT NULL,
        phone TEXT,
        risk_category TEXT DEFAULT 'Routine',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS visits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL,
        facility TEXT NOT NULL,
        doctor_or_worker TEXT NOT NULL,
        vitals TEXT NOT NULL,
        complaint TEXT NOT NULL,
        diagnosis TEXT,
        prescription TEXT,
        diagnostics_ordered TEXT,
        triage_priority TEXT NOT NULL,
        status TEXT NOT NULL,
        teleconsult_room TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS referrals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL,
        from_facility TEXT NOT NULL,
        to_facility TEXT NOT NULL,
        reason TEXT NOT NULL,
        stage INTEGER DEFAULT 1,
        ambulance_dispatched INTEGER DEFAULT 0,
        status TEXT DEFAULT 'Active',
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_name TEXT NOT NULL,
        category TEXT NOT NULL,
        stock_percent INTEGER NOT NULL,
        units_available INTEGER NOT NULL,
        reorder_level INTEGER DEFAULT 25,
        facility TEXT DEFAULT 'PHC Gaganpur'
    );

    CREATE TABLE IF NOT EXISTS followups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL,
        category TEXT NOT NULL,
        due_date TEXT NOT NULL,
        assigned_asha TEXT NOT NULL,
        notes TEXT,
        completed INTEGER DEFAULT 0,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        details TEXT NOT NULL,
        severity TEXT DEFAULT 'info',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    if cur.execute("SELECT COUNT(*) FROM patients").fetchone()[0] == 0:
        seed_data(cur)

    conn.commit()
    conn.close()


def reset_db():
    conn = get_db()
    cur = conn.cursor()
    cur.executescript("""
        DELETE FROM audit_logs;
        DELETE FROM followups;
        DELETE FROM referrals;
        DELETE FROM visits;
        DELETE FROM inventory;
        DELETE FROM patients;
        DELETE FROM sqlite_sequence;
    """)
    seed_data(cur)
    log_audit(conn, "System Admin", "DEMO_RESET", "Database restored to clean baseline dataset", "info")
    conn.commit()
    conn.close()


def seed_data(cur):
    now = datetime.now()
    t1 = (now - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M")
    t2 = (now - timedelta(hours=1, minutes=15)).strftime("%Y-%m-%d %H:%M")
    t3 = (now - timedelta(minutes=40)).strftime("%Y-%m-%d %H:%M")
    t4 = (now - timedelta(minutes=15)).strftime("%Y-%m-%d %H:%M")

    patients = [
        ("ABDM-91-0248", "Anita Devi", 28, "F", "Belpur", "Belpur Sub-centre", "9845011223", "Maternal"),
        ("ABDM-91-0311", "Rajesh Kumar", 54, "M", "Gaganpur", "Gaganpur PHC", "9845044556", "Cardiac"),
        ("ABDM-91-0182", "Mohan Lal", 62, "M", "Kasba", "Kasba Sub-centre", "9845077889", "Chronic"),
        ("ABDM-91-0402", "Sunita Bai", 31, "F", "Rampur", "Rampur Sub-centre", "9845099001", "Child"),
        ("ABDM-91-0519", "Kavita Sharma", 24, "F", "Devgarh", "Devgarh Sub-centre", "9845033221", "Maternal"),
    ]
    cur.executemany(
        """INSERT OR IGNORE INTO patients
           (abdm_id, name, age, sex, village, origin_facility, phone, risk_category)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        patients,
    )

    visits = [
        (
            1, "Belpur Sub-centre", "ASHA Meera / Dr. V. Mehta",
            "BP 148/96 · SpO2 97% · Temp 98.8°F",
            "Severe headaches & blurred vision (32 weeks gestation)",
            "Suspected Pre-eclampsia",
            "Labetalol 100mg stat; Magnesium sulfate standby; urgent OB-GYN transfer",
            "Urine Protein Dipstick, CBC, LFT",
            "Urgent", "In Call", "CareAccess-P47-AnitaDevi", t1
        ),
        (
            2, "Gaganpur PHC", "Dr. A. Sharma",
            "BP 152/94 · HR 104 · SpO2 95%",
            "Chest tightness radiating to left arm",
            "Acute Coronary Syndrome rule-out",
            "Aspirin 300mg chewed; Sorbitrate 5mg sublingual",
            "12-Lead ECG, Troponin-I Rapid Test",
            "Priority", "Waiting", "CareAccess-P47-RajeshKumar", t2
        ),
        (
            3, "Kasba Sub-centre", "ANM Rekha",
            "BP 130/84 · RBS 218 mg/dL · SpO2 98%",
            "Routine diabetic follow-up & tingling in feet",
            "Uncontrolled Type 2 Diabetes",
            "Metformin 500mg BD; Glimepiride 1mg OD",
            "HbA1c, Fasting Lipid Profile",
            "Routine", "Triage Complete", "CareAccess-P47-MohanLal", t3
        ),
        (
            4, "Rampur Sub-centre", "ASHA Suman",
            "Temp 101.4°F · HR 118 · SpO2 98%",
            "Pediatric consult — 3-year-old infant fever for 2 days",
            "Viral Pyrexia (rule out Malaria)",
            "Paracetamol Syrup 5ml SOS; ORS hydration",
            "Rapid Malaria Antigen Kit",
            "Routine", "Waiting", "CareAccess-P47-SunitaBai", t4
        ),
        (
            1, "Belpur Sub-centre", "ANM Priya",
            "BP 126/82 · Hb 10.2 g/dL",
            "Routine ANC Checkup (28 weeks)",
            "Mild Gestational Anemia",
            "Iron & Folic Acid (IFA) 1 tab daily; Calcium 500mg BD",
            "Hemoglobin check",
            "Routine", "Completed", "", (now - timedelta(days=28)).strftime("%Y-%m-%d %H:%M")
        ),
    ]
    cur.executemany(
        """INSERT INTO visits
           (patient_id, facility, doctor_or_worker, vitals, complaint, diagnosis, prescription,
            diagnostics_ordered, triage_priority, status, teleconsult_room, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        visits,
    )

    referrals = [
        (1, "Belpur Sub-centre", "District Hospital OB-GYN", "High-Risk Maternal Pre-eclampsia", 3, 1, "Active", t1),
        (2, "Gaganpur PHC", "District Hospital Cardiology", "Pending ECG & Cardiac Evaluation", 2, 0, "Active", t2),
        (5, "Devgarh Sub-centre", "Gaganpur PHC", "Severe Anemia (Hb 7.8 g/dL) in 3rd Trimester", 1, 0, "Active", t3),
    ]
    cur.executemany(
        """INSERT INTO referrals
           (patient_id, from_facility, to_facility, reason, stage, ambulance_dispatched, status, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        referrals,
    )

    inventory = [
        ("Paracetamol 500mg", "Medicine", 85, 850, 25, "PHC Gaganpur"),
        ("Iron & Folic Acid (IFA)", "Medicine", 96, 1200, 30, "PHC Gaganpur"),
        ("Metformin 500mg", "Medicine", 74, 520, 25, "PHC Gaganpur"),
        ("ORS Hydration Packets", "Medicine", 62, 310, 20, "PHC Gaganpur"),
        ("Oxytocin Injection", "Medicine", 18, 14, 25, "PHC Gaganpur"),
        ("Rapid Malaria Kits", "Diagnostic", 12, 18, 25, "PHC Gaganpur"),
        ("Hemoglobin Test Strips", "Diagnostic", 88, 440, 20, "PHC Gaganpur"),
        ("Troponin-I Cardiac Kits", "Diagnostic", 20, 8, 25, "PHC Gaganpur"),
    ]
    cur.executemany(
        """INSERT INTO inventory (item_name, category, stock_percent, units_available, reorder_level, facility)
           VALUES (?, ?, ?, ?, ?, ?)""",
        inventory,
    )

    followups = [
        (1, "Maternal", (now + timedelta(days=1)).strftime("%Y-%m-%d"), "ASHA Meera", "Check BP twice daily post-teleconsult", 0),
        (5, "Maternal", (now + timedelta(days=2)).strftime("%Y-%m-%d"), "ASHA Kavita", "Confirm iron sucrose infusion at PHC", 0),
        (3, "Chronic", (now + timedelta(days=3)).strftime("%Y-%m-%d"), "ANM Rekha", "Fasting blood glucose & foot check", 0),
        (4, "Child", (now + timedelta(days=1)).strftime("%Y-%m-%d"), "ASHA Suman", "Confirm fever resolution & malaria kit result", 0),
    ]
    cur.executemany(
        """INSERT INTO followups (patient_id, category, due_date, assigned_asha, notes, completed)
           VALUES (?, ?, ?, ?, ?, ?)""",
        followups,
    )

    audits = [
        ("ASHA Meera", "TRIAGE_URGENT", "Anita Devi (ABDM-91-0248) auto-flagged Urgent · OB-GYN referral created", "danger", t1),
        ("Dr. A. Sharma", "LAB_ORDERED", "12-Lead ECG & Troponin-I ordered for Rajesh Kumar (ABDM-91-0311)", "warning", t2),
        ("PHC Pharmacy", "LOW_STOCK_ALERT", "Rapid Malaria Kits (12%) & Oxytocin Injection (18%) below reorder threshold", "warning", t3),
    ]
    cur.executemany(
        "INSERT INTO audit_logs (actor, action, details, severity, created_at) VALUES (?, ?, ?, ?, ?)",
        audits,
    )


if __name__ == "__main__":
    init_db()
    print("Database initialized with WAL mode and audit trail.")
