#!/usr/bin/env python3
"""Aabasoft walk-in drive poster shared 4 Dec 2026 (7–11 Dec 2026, Infopark South Gate).

One record per role. Only details printed on the poster; empty otherwise.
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
COMPANY = "Aabasoft"
EMAIL = "jobs@aabasoft.com"
PHONE = "+91 80890 02222, +91 80890 09751"
VENUE = (
    "Chakolas Heights, Seaport-Airport Rd, near Infopark South Gate, "
    "Chittethukara, Kochi, Kakkanad, Kerala – 682037"
)
DATES = "7, 8, 9, 10, 11 December 2026"
TIME = "9 AM – 5 PM"
REQS_COMMON = [
    "Good communication skills in Malayalam",
    "Immediate joiners preferred",
]
FRESHER_REQ = "Freshers: any degree or diploma candidates can apply"

ROLES = [
    ("technical-support-executive", "Technical Support Executive", "fresher", "Fresher", ["Customer Support", "Freshers"]),
    ("banking-executive-centralised-collection", "Banking Executive – Centralised Collection", "fresher", "Fresher", ["Banking", "Collections", "Freshers"]),
    ("business-development-executive", "Business Development Executive", "fresher", "Fresher", ["Sales", "Business Development", "Freshers"]),
    ("sales-and-finance-advisor", "Sales and Finance Advisor", "experienced", "Experienced", ["Sales", "Finance"]),
    ("academic-counsellor", "Academic Counsellor", "experienced", "1–2 years", ["Education", "Counselling"]),
]


def build(slug: str, title: str, exp: str, exp_range: str, tags: list[str]) -> dict:
    reqs = ([FRESHER_REQ] if exp == "fresher" else []) + REQS_COMMON
    if exp_range == "1–2 years":
        reqs = ["1–2 years of experience"] + reqs
    how = (
        f"Walk in on {DATES}, {TIME}, at {VENUE}. Carry your resume only. "
        f"Or email jobs@aabasoft.com. Phone: {PHONE}."
    )
    return {
        "id": f"aabasoft-walkin-{slug}-kochi-dec26",
        "company": COMPANY,
        "logo": "assets/logos/aabasoft.svg",
        "companyBlurb": f"Aabasoft · {title} · Walk-in 7–11 Dec 2026 · Infopark South Gate, Kakkanad",
        "location": "Kakkanad, Kochi (near Infopark)",
        "roles": [title],
        "experience": exp,
        "experienceRange": exp_range,
        "employmentType": "",
        "applyLink": f"mailto:{EMAIL}?subject={title.replace(' ', '%20').replace('–', '-')}",
        "applyDeadline": "2026-12-11",
        "postedDate": "2026-12-04",
        "source": "WhatsApp",
        "verified": False,
        "verificationNote": exl.NOTE,
        "tags": ["Walk-in", "Kochi"] + tags,
        "isWalkIn": True,
        "walkInDate": "2026-12-07",
        "walkinDates": "7–11 Dec 2026",
        "walkinTime": TIME,
        "walkinLocation": VENUE,
        "email": EMAIL,
        "phone": PHONE,
        "website": "https://www.aabasoft.com",
        "address": VENUE,
        "industry": "",
        "companyDetails": "",
        "workDetails": f"{title} at Aabasoft, Kochi. Walk-in drive on {DATES}, {TIME}.",
        "workStatus": "",
        "workMode": "",
        "experienceYears": exp_range,
        "salaryRange": "",
        "qualification": "Any degree or diploma (freshers)" if exp == "fresher" else "",
        "skills": ["Malayalam communication"],
        "requirements": reqs,
        "responsibilities": [],
        "benefits": [],
        "howToApply": how,
        "hiringNotes": f"From Aabasoft's walk-in drive poster. Walk-in: {DATES}, {TIME}. Carry resume only.",
        "description": f"Aabasoft walk-in drive for {title} — 7–11 Dec 2026, 9 AM–5 PM, near Infopark South Gate, Kakkanad.",
        "startingDate": "",
    }


def main() -> None:
    text = DATA.read_text(encoding="utf-8")
    records = [build(*r) for r in ROLES if f'"aabasoft-walkin-{r[0]}-kochi-dec26"' not in text]
    for rec in records:
        errs = [i for i in validate_job(rec, TODAY) if i["severity"] == "error"]
        if errs:
            raise SystemExit(f"{rec['id']}: {errs}")
    if not records:
        print("Nothing new")
        return
    needle = "var JOBS = [\n"
    assert needle in text
    block = ",\n".join(exl.render(j) for j in records) + ",\n"
    DATA.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    print(f"Added {len(records)} Aabasoft walk-in jobs")


if __name__ == "__main__":
    main()
