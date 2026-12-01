#!/usr/bin/env python3
"""Add Technopark listings that were open on 1 Dec 2026 and not already stored.

Source: https://technopark.in/job-search (detail pages fetched the same day).
Portal batch: no pinOrder.
"""

from __future__ import annotations

import importlib.util
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "import_park_jobs", ROOT / "scripts" / "import-park-jobs-latest.py"
)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
mod.TODAY = date(2026, 12, 1)

sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

RAW = json.loads(Path("/tmp/tp-new.json").read_text())

# experience, experienceRange, employmentType, workMode, salaryRange
# Only ranges and modes the Technopark listing itself states.
META = {
    34565: ("both", "0–1 year", "Internship", "", ""),
    34564: ("both", "", "Internship", "", ""),
    34563: ("fresher", "", "Internship", "", ""),
    34562: ("fresher", "", "Internship", "", ""),
    34561: ("experienced", "3+ years", "Full-time", "", ""),
    34560: ("experienced", "2+ years as a trainer; 7+ experience in medical coding", "Full-time", "", ""),
    34559: ("experienced", "4+ years", "Full-time", "", ""),
    34558: ("experienced", "3+ years", "Full-time", "", ""),
    34557: ("experienced", "4+ years", "Full-time", "", ""),
    34556: ("fresher", "", "Internship", "", ""),
    34555: ("both", "0–3 years", "Full-time", "", ""),
    34554: ("experienced", "1–1.5 years", "Full-time", "", ""),
    34553: ("both", "", "Full-time", "", ""),
    34552: ("both", "", "Full-time", "", ""),
    34551: ("experienced", "8–16 years", "Full-time", "", ""),
    34550: ("experienced", "3+ years", "Full-time", "", ""),
    34549: ("experienced", "4+ years", "Full-time", "", ""),
    34548: ("experienced", "2–3 years", "Full-time", "", ""),
    34547: ("experienced", "2+ years", "Full-time", "", ""),
    34546: ("both", "", "Full-time", "", ""),
    34545: ("fresher", "", "Full-time", "On-site", "7-14 LPA"),
    34544: ("experienced", "3–6 years", "Full-time", "On-site", "Up to ₹20 LPA"),
    34543: ("experienced", "5+ years", "Full-time", "", ""),
    34542: ("experienced", "6+ years", "Full-time", "Remote", "20-30 LPA"),
    34541: ("both", "", "Full-time", "", ""),
    34540: ("experienced", "3+ years", "Full-time", "", ""),
    34539: ("experienced", "2+ years", "Full-time", "", ""),
}

HEADING = re.compile(
    r"^(required|preferred|education|technical|qualifications|what you|what success|"
    r"why join|key responsibilities|key expectation|requirements|specialty expertise|"
    r"overview|required skills|required qualifications)\b",
    re.I,
)


def clean_item(line: str) -> str:
    line = re.sub(r"^[\s\*•\-–—➢●]+", "", line)
    line = re.sub(r"^\s*o\s+", "", line)
    return re.sub(r"\s+", " ", line).strip(" .")


def requirements(row: dict) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for raw in row["skills"]:
        item = clean_item(raw)
        if len(item) < 12 or len(item) > 320:
            continue
        if HEADING.match(item):
            continue
        if item.lower().startswith("http"):
            continue
        key = item.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(item)
        if len(out) >= 12:
            break
    return out


def one_line(text: str, limit: int) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0]


def build() -> list[dict]:
    jobs = []
    for row in sorted(RAW, key=lambda r: r["posted"], reverse=True):
        tid = int(row["id"])
        exp, exp_range, emp, mode, salary = META[tid]
        company = row["company"]
        title = row["title"]
        link = f"https://technopark.in/job-details/{tid}?job={mod.quote(title)}"
        address = re.sub(r"\s+", " ", row.get("address") or "").strip(" ,")
        if tid == 34548 and row.get("walk_addr"):
            address = re.sub(r"\s+", " ", row["walk_addr"]).strip(" ,")
        logo = row.get("logo") or ""
        if logo.startswith("/"):
            logo = "https://technopark.in" + logo
        email = (row.get("email") or "").strip()
        desc = one_line(row.get("desc") or "", 1400)
        reqs = requirements(row)
        apply_bits = [f"Apply via the Technopark listing: {link}"]
        if email:
            apply_bits.append(f"Email {email}.")
        extra = re.search(r"https://softnotions\.com/careers/\S+", desc + " " + " ".join(row["skills"]))
        if extra:
            apply_bits.append(f"Company page: {extra.group(0).rstrip('.')}")
        walk = bool(row.get("walk"))
        notes = (
            f"Checked 1 Dec 2026 on technopark.in, job {tid}. "
            f"Posted {row['posted']}. Closes {row['closing']}."
        )
        if walk:
            notes += " Walk-in on 1 Dec 2026, 10:00–16:00, at the Technopark campus venue on the listing."
        if salary:
            notes += f" The listing states salary {salary}."
        if mode == "Remote":
            notes += " The listing says the role is remote."
        elif mode == "On-site":
            notes += " The listing says work from office in Trivandrum."
        job = {
            "id": f"tpv-{mod.slugify(company)}-{mod.slugify(title)}-{tid}",
            "company": company,
            "logo": logo,
            "companyBlurb": f"{company} · {title} · Technopark · closes {row['closing']}",
            "location": "Technopark, Trivandrum",
            "roles": [title],
            "experience": exp,
            "experienceRange": exp_range,
            "employmentType": emp,
            "applyLink": link,
            "applyDeadline": row["closing"],
            "postedDate": row["posted"],
            "source": "Technopark",
            "verified": True,
            "technoparkVerified": True,
            "verificationNote": mod.NOTE,
            "tags": mod.infer_tags(title),
            "isWalkIn": walk,
            "walkInDate": "2026-12-01" if walk else "",
            "walkinTime": "10:00 – 16:00" if walk else "",
            "email": email,
            "phone": "",
            "website": "https://technopark.in/job-search",
            "address": address or "Technopark, Trivandrum, Kerala",
            "industry": row.get("type") or "IT/ITeS",
            "companyDetails": f"{company}. {address}." if address else company,
            "workDetails": desc,
            "workStatus": "Full-time",
            "workMode": mode or "On-site · Technopark",
            "experienceYears": exp_range,
            "salaryRange": salary,
            "qualification": "",
            "skills": [],
            "requirements": reqs,
            "responsibilities": [],
            "benefits": [],
            "howToApply": " ".join(apply_bits),
            "hiringNotes": notes,
            "description": one_line(desc, 280),
            "startingDate": "",
            "officialLinks": {"technoparkJob": link},
        }
        jobs.append(job)
    return jobs


def main() -> None:
    jobs = build()
    bad = []
    for job in jobs:
        issues = [i for i in validate_job(job, date(2026, 12, 1)) if i["severity"] != "info"]
        if issues:
            bad.append((job["id"], issues))
        print(
            f"{job['postedDate']} {job['experience']:11} {job['experienceRange'] or '—':22} "
            f"{job['employmentType']:11} {job['company'][:28]:28} {job['roles'][0][:48]}"
        )
    if bad:
        for jid, issues in bad:
            print("INVALID", jid, issues)
        raise SystemExit(1)
    print(f"valid {len(jobs)}")
    mod.insert_jobs(ROOT / "data" / "technopark-jobs-data.js", "TECHNOPARK_VERIFIED_JOBS", jobs)
    mod.insert_jobs(ROOT / "data" / "jobs-data.js", "JOBS", jobs)


if __name__ == "__main__":
    main()
