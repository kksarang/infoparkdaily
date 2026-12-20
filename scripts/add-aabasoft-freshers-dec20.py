#!/usr/bin/env python3
"""20 Dec 2026: Aabasoft "Hiring Freshers Only" poster (8 roles), and close the older Aabasoft listings.

The user asked that only this poster shows as open for Aabasoft; every other Aabasoft listing still open on the
site is closed as of 19 Dec 2026 so it shows as expired. Poster details only; no walk-in date is given.
"""

from __future__ import annotations

import importlib.util
import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

spec = importlib.util.spec_from_file_location("prev", ROOT / "scripts" / "add-pixdynamics-and-hr-interns-dec15.py")
prev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prev)

DATA = ROOT / "data" / "jobs-data.js"
EXTRA = ROOT / "data" / "infopark-jobs-data.js"
TODAY = date(2026, 12, 20)
CLOSE_ON = "2026-12-19"

OLD_OPEN = [
    "ipv-aabasoft-technologies-india-private-limited-accounts-assistant-27174",
    "ipv-aabasoft-technologies-india-private-limited-senior-android-developer-27172",
    "ipv-aabasoft-technologies-india-private-limited-devops-engineer-26949",
    "ipv-aabasoft-technologies-india-private-limited-business-development-manager-cloud-services-26952",
    "ipv-aabasoft-technologies-india-private-limited-software-development-net-internship-26950",
    "ipv-aabasoft-technologies-india-private-limited-academic-counsellor-mumbai-location-26919",
    "aabasoft-bde-oct2026",
    "aabasoft-technical-support-executive-oct2026",
]

ROLES = [
    "Technical Support Executive",
    "Business Development Executive",
    "Banking Executive – Centralised Collection",
    "Banking Relation Officer",
    "International Customer Specialist",
    "Service Desk Coordinator",
    "Airport Ground Staff",
    "Sales and Finance Advisor",
]
VENUE = "Chakolas Heights, Seaport-Airport Rd, near Infopark South Gate, Chittethukara, Kochi, Kakkanad, Kerala 682037"
EMAIL = "jobs@aabasoft.in"

job = prev.base(
    id="aabasoft-hiring-freshers-8-roles-kochi-dec20",
    company="Aabasoft",
    logo="assets/logos/aabasoft.svg",
    companyBlurb="Aabasoft · Hiring freshers only · 8 roles · Any degree or diploma · Kakkanad, near Infopark South Gate",
    location="Kakkanad, Kochi (near Infopark South Gate)",
    roles=ROLES,
    experience="fresher",
    experienceRange="Freshers only",
    employmentType="",
    applyLink=f"mailto:{EMAIL}?subject=" + quote("Application – Aabasoft fresher openings"),
    postedDate=TODAY.isoformat(),
    source="Poster",
    verified=False,
    tags=["Freshers", "Customer Support", "Sales", "Banking", "Non IT", "Kochi"],
    email=EMAIL,
    phone="+91 80890 02222",
    website="https://www.aabasoft.com",
    address=VENUE,
    industry="IT / BPO",
    companyDetails="Aabasoft (Aabasoft Technologies India Private Limited), Kakkanad, Kochi.",
    workDetails=(
        "Aabasoft is hiring freshers for 8 positions: " + ", ".join(ROLES) + ". "
        "Good communication skills are needed in any of Malayalam, Tamil, Hindi or English. "
        f"Work location: {VENUE}."
    ),
    workMode="On-site",
    experienceYears="Freshers only",
    qualification="Any Degree or Diploma",
    skills=["Communication", "Malayalam", "Tamil", "Hindi", "English"],
    requirements=[
        "Freshers only",
        "Qualification: any degree or diploma",
        "Good communication skills in any of Malayalam, Tamil, Hindi or English",
    ],
    howToApply=f"Drop your CV to {EMAIL}, or call 8089002222 / 8089009751. Work location: {VENUE}.",
    hiringNotes="From an Aabasoft hiring poster shared on 20 Dec 2026. The poster gives no closing date or interview date.",
    description="Aabasoft, Kakkanad: 8 openings for freshers (any degree or diploma) — support, sales, banking, airport ground staff and more.",
)


def close_old(path: Path) -> int:
    text = path.read_text(encoding="utf-8")
    n = 0
    for jid in OLD_OPEN:
        start = text.find(f'    id: "{jid}",')
        if start < 0:
            continue
        end = text.find("\n  }", start)
        block = text[start:end]
        new = re.sub(r'(\n    applyDeadline: )"[^"]*",', rf'\1"{CLOSE_ON}",', block, count=1)
        note = "Closed on InfoparkDaily on 19 Dec 2026; Aabasoft's current openings are on its 20 Dec 2026 freshers poster."
        if note not in new:
            new = re.sub(
                r'(\n    hiringNotes: )"((?:[^"\\]|\\.)*)",',
                lambda m: m.group(1) + json.dumps((json.loads('"' + m.group(2) + '"') + " " + note).strip(), ensure_ascii=False) + ",",
                new,
                count=1,
            )
        if new != block:
            text = text[:start] + new + text[end:]
            n += 1
    path.write_text(text, encoding="utf-8")
    return n


def main() -> None:
    errs = [i for i in validate_job(job, TODAY) if i["severity"] == "error"]
    if errs:
        raise SystemExit(errs)
    for path in (DATA, EXTRA):
        print(f"Closed {close_old(path)} Aabasoft listings in {path.name}")
    added = prev.insert(DATA, "var JOBS = [\n", [job])
    print(f"Added {added} new Aabasoft listing")


if __name__ == "__main__":
    main()
