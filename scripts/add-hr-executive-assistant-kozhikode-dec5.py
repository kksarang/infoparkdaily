#!/usr/bin/env python3
"""HR cum Executive Assistant poster (HiLITE Business Park, Kozhikode), shared 5 Dec 2026.

The poster names no employer; applications go to careers.itjobs4u@gmail.com.
Only details printed on the poster; empty otherwise.
"""

from __future__ import annotations

import importlib.util
import sys
from datetime import date
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

spec = importlib.util.spec_from_file_location("exl", ROOT / "scripts" / "add-exl-kochi-nov30.py")
exl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exl)

DATA = ROOT / "data" / "jobs-data.js"
TODAY = date(2026, 12, 5)
EMAIL = "careers.itjobs4u@gmail.com"
SUBJECT = "HR Cum Executive Assistant"
VENUE = "HiLITE Business Park, Kozhikode"

JOB = {
    "id": "hr-cum-executive-assistant-hilite-kozhikode-dec26",
    "company": "Company not named (WhatsApp poster)",
    "logo": "",
    "companyBlurb": f"HR Cum Executive Assistant · {VENUE} · Full-time · 2–5 years",
    "location": VENUE,
    "roles": ["HR Cum Executive Assistant"],
    "experience": "experienced",
    "experienceRange": "2–5 years",
    "employmentType": "Full-time",
    "applyLink": f"mailto:{EMAIL}?subject={quote(SUBJECT)}",
    "applyDeadline": "Rolling",
    "postedDate": "2026-12-05",
    "source": "WhatsApp",
    "verified": False,
    "verificationNote": exl.NOTE,
    "tags": ["HR", "Admin", "Executive Assistant", "Kozhikode", "Calicut"],
    "isWalkIn": False,
    "walkInDate": "",
    "email": EMAIL,
    "phone": "",
    "website": "",
    "address": VENUE,
    "industry": "",
    "companyDetails": "The poster does not name the employer. Applications go to a Gmail address.",
    "workDetails": (
        f"HR Cum Executive Assistant at {VENUE}. Full-time. Handles recruitment, onboarding, payroll inputs and HR "
        "documents, and supports the Director with calendars, meetings, reports and official correspondence."
    ),
    "workStatus": "Full-time",
    "workMode": "",
    "experienceYears": "2–5 years",
    "salaryRange": "",
    "qualification": "Bachelor's degree in HR, Business Administration, or related field",
    "skills": ["Recruitment", "Payroll", "HR processes", "MS Office (Excel, Word, PowerPoint)", "Communication"],
    "requirements": [
        "Bachelor's degree in HR, Business Administration, or related field",
        "2–5 years of experience in HR & executive administration",
        "Excellent verbal & written communication skills",
        "Strong organizational & multitasking abilities",
        "Good knowledge of MS Office (Excel, Word, PowerPoint)",
        "Knowledge of recruitment, payroll, and HR processes",
        "Strong interpersonal & problem-solving skills",
    ],
    "responsibilities": [
        "Handle recruitment, onboarding, and employee records",
        "Coordinate payroll inputs, HR docs, and employee queries",
        "Manage Director calendars, appointments, and meetings",
        "Prepare reports, presentations, and meeting minutes",
        "Handle official correspondence and confidential documents",
        "Coordinate with departments and support management activities",
    ],
    "benefits": [],
    "howToApply": f"Send your resume to {EMAIL} with the subject \"{SUBJECT}\".",
    "hiringNotes": "From a hiring poster shared 5 Dec 2026. The employer is not named, and no salary or closing date is stated.",
    "description": "HR Cum Executive Assistant, full-time at HiLITE Business Park, Kozhikode. 2–5 years in HR & executive administration.",
    "startingDate": "",
}


def main() -> None:
    text = DATA.read_text(encoding="utf-8")
    if f'"{JOB["id"]}"' in text:
        print("Already added")
        return
    errs = [i for i in validate_job(JOB, TODAY) if i["severity"] == "error"]
    if errs:
        raise SystemExit(errs)
    needle = "var JOBS = [\n"
    assert needle in text
    DATA.write_text(text.replace(needle, needle + exl.render(JOB) + ",\n", 1), encoding="utf-8")
    print("Added", JOB["id"])


if __name__ == "__main__":
    main()
