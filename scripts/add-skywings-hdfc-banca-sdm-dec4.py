#!/usr/bin/env python3
"""HDFC Banca Sales Development Manager opening shared by Skywings Advisors, 4 Dec 2026 (WhatsApp).

Only details stated in the post; empty otherwise.
"""

from __future__ import annotations

import importlib.util
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

spec = importlib.util.spec_from_file_location("exl", ROOT / "scripts" / "add-exl-kochi-nov30.py")
exl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exl)

DATA = ROOT / "data" / "jobs-data.js"
TODAY = date(2026, 12, 4)
PHONE = "+91 62353 89875"
LOCS = "Kottayam · Idukki · Alappuzha · Thiruvananthapuram"

JOB = {
    "id": "skywings-hdfc-banca-sales-development-manager-kerala-dec26",
    "company": "Skywings Advisors Limited",
    "logo": "",
    "companyBlurb": f"Skywings Advisors · Sales Development Manager (SDM) – HDFC Banca · {LOCS} · Min 6 months",
    "location": LOCS,
    "roles": ["Sales Development Manager (SDM) – HDFC Banca"],
    "experience": "experienced",
    "experienceRange": "Minimum 6 months",
    "employmentType": "",
    "applyLink": "https://wa.me/916235389875",
    "applyDeadline": "Rolling",
    "postedDate": "2026-12-04",
    "source": "WhatsApp",
    "verified": False,
    "verificationNote": exl.NOTE,
    "tags": ["Sales", "BFSI", "Banking", "Insurance", "Kottayam", "Idukki", "Alappuzha", "Thiruvananthapuram"],
    "isWalkIn": False,
    "walkInDate": "",
    "email": "",
    "phone": PHONE,
    "website": "",
    "address": "",
    "industry": "BFSI",
    "companyDetails": "Opening for HDFC Banca shared by Skywings Advisors Limited.",
    "workDetails": (
        "Sales Development Manager (SDM) for HDFC Banca. Locations: Kottayam, Idukki, Alappuzha, Thiruvananthapuram. "
        "Candidates with at least 6 months of sales experience can apply. BFSI experience (banking / insurance / NBFC) preferred."
    ),
    "workStatus": "",
    "workMode": "",
    "experienceYears": "Minimum 6 months",
    "salaryRange": "",
    "qualification": "",
    "skills": [],
    "requirements": [
        "Minimum 6 months of sales experience",
        "BFSI experience (banking / insurance / NBFC) preferred",
    ],
    "responsibilities": [],
    "benefits": [],
    "howToApply": f"Share your updated resume on WhatsApp or call {PHONE} (Skywings Advisors Limited).",
    "hiringNotes": "From a WhatsApp job post by Skywings Advisors Limited, 4 Dec 2026. No salary or closing date is stated.",
    "description": "HDFC Banca is hiring Sales Development Managers in Kottayam, Idukki, Alappuzha and Thiruvananthapuram. Min 6 months sales experience; BFSI preferred.",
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
