#!/usr/bin/env python3
"""Add new Accenture India jobs from the public job search.

Source: https://www.accenture.com/in-en/careers/jobsearch
API: POST /api/accenture/elastic/findjobs (jobCountry=India, sort newest).

The search reports more than 10,000 open India jobs. This import keeps only
roles whose official label is "Posted within last 24 hours" and whose
requisition id is not already stored. Fields come from that API response.
Records are not pinned.
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

DATA = ROOT / "data" / "jobs-data.js"
TODAY = date(2026, 11, 30)
IST = timezone(timedelta(hours=5, minutes=30))
NOTE = (
    "Job details can change after publishing. Always verify the opening on the "
    "employer's official channel before applying. InfoparkDaily is not a recruiter "
    "and never collects money for jobs. Never pay anyone for an application or interview."
)
API = "https://www.accenture.com/api/accenture/elastic/findjobs"
BOUNDARY = "----accbound"
YEAR = re.compile(r"(\d+)\s*[-–]\s*(\d+)\s*years?", re.I)
REQ = re.compile(r"(?i)\b(?:atci-\d+-s\d+|aioc-s\d+|r\d{7,8})\b")


def fetch(start: int, size: int = 50) -> list[dict]:
    fields = {
        "startIndex": str(start),
        "maxResultSize": str(size),
        "jobKeyword": "",
        "jobCountry": "India",
        "jobLanguage": "en",
        "countrySite": "in-en",
        "sortBy": "1",
        "searchType": "vectorSearch",
        "enableQueryBoost": "true",
        "minScore": "0.6",
        "getFeedbackJudgmentEnabled": "true",
        "useCleanEmbedding": "true",
        "score": "true",
        "totalHits": "true",
        "debugQuery": "false",
        "jobFilters": "[]",
    }
    chunks = []
    for key, value in fields.items():
        chunks.append(
            f"--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"{key}\"\r\n\r\n{value}\r\n"
        )
    chunks.append(f"--{BOUNDARY}--\r\n")
    req = urllib.request.Request(
        API,
        data="".join(chunks).encode(),
        headers={
            "User-Agent": "Mozilla/5.0",
            "Accept": "application/json",
            "Content-Type": f"multipart/form-data; boundary={BOUNDARY}",
            "CSRF-Token": "",
            "Referer": "https://www.accenture.com/in-en/careers/jobsearch",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        payload = json.load(res)
    return payload.get("data") or []


def plain(value: str, limit: int = 700) -> str:
    text = re.sub(r"<br\s*/?>", "\n", value or "", flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    cut = re.search(r"important notice|fraudulent messages", text, re.I)
    if cut:
        text = text[: cut.start()].strip()
    if len(text) <= limit:
        return text
    stop = text.rfind(". ", 0, limit)
    return (text[: stop + 1] if stop > 200 else text[:limit]).strip()


def skills(values) -> list[str]:
    out = []
    for item in values or []:
        text = re.sub(r"\s+", " ", str(item or "")).strip()
        if not text or text.upper() in {"NA", "N/A", "NONE", "NULL"}:
            continue
        if text not in out:
            out.append(text[:80])
    return out[:8]


def experience_fields(years_text: str, title: str) -> tuple[str, str, str]:
    match = YEAR.search(years_text or "")
    intern = "intern" in title.lower()
    if not match:
        if intern:
            return "fresher", "Internship", "Internship"
        return "both", "", ""
    low, high = int(match.group(1)), int(match.group(2))
    label = f"{low}–{high} years"
    if intern or (low == 0 and high == 0):
        return "fresher", label, "Internship" if intern else "Full-time"
    if low == 0:
        return "both", label, "Internship" if intern else "Full-time"
    return "experienced", label, "Internship" if intern else "Full-time"


def employment(job: dict, fallback: str) -> str:
    raw = f"{job.get('employeeType') or ''} {job.get('jobScheduleDescription') or ''}".lower()
    if "intern" in raw or "intern" in (job.get("title") or "").lower():
        return "Internship"
    if "part" in raw:
        return "Part-time"
    if "full" in raw:
        return "Full-time"
    return fallback


def posted_iso(value: str) -> str:
    dt = datetime.fromisoformat(value)
    return dt.astimezone(IST).date().isoformat()


def apply_url(job: dict) -> str:
    url = (job.get("jobDetailUrl") or "").replace("{0}", "in-en")
    if url.startswith("http"):
        return url.split("&")[0]
    req_id = job.get("requisitionId") or ""
    return f"https://www.accenture.com/in-en/careers/jobdetails?id={req_id}_en"


def slug_id(title: str, req_id: str, city: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:48].strip("-") or "role"
    city_slug = re.sub(r"[^a-z0-9]+", "-", city.lower()).strip("-")[:24]
    req = re.sub(r"[^a-z0-9]+", "-", req_id.lower()).strip("-")
    parts = ["accenture", slug]
    if city_slug:
        parts.append(city_slug)
    parts.append(req)
    return "-".join(parts)[:140]


def build(job: dict) -> dict | None:
    title = re.sub(r"\s+", " ", job.get("title") or "").strip()
    req_id = (job.get("requisitionId") or "").strip()
    if not title or not req_id:
        return None
    if (job.get("postedDateText") or "") != "Posted within last 24 hours":
        return None
    cities = [c.strip() for c in (job.get("location") or []) if str(c).strip()]
    city = (job.get("feedCity") or (cities[0] if cities else "")).strip()
    place = ", ".join(cities) if cities else city or "India"
    if city and place != "India":
        location = f"{place}, India" if "india" not in place.lower() else place
    else:
        location = "India"
    exp, exp_range, exp_emp = experience_fields(job.get("yearsOfExperience") or "", title)
    emp = employment(job, exp_emp)
    must = skills(job.get("mustHaveSkills"))
    preferred = [f"Preferred: {s}" for s in skills(job.get("goodToHaveSkills"))]
    reqs = []
    if job.get("yearsOfExperience"):
        reqs.append(re.sub(r"\s+", " ", job["yearsOfExperience"]).strip())
    qual = plain(job.get("qualificationClean") or job.get("qualificationShort") or "", 160)
    if qual:
        reqs.append(qual)
    for edu in job.get("education") or []:
        if edu and edu not in reqs:
            reqs.append(str(edu))
    reqs.extend(must)
    reqs.extend(preferred)
    remote = (job.get("remoteType") or "").strip()
    if remote:
        mode = f"{remote} · {city}" if city else remote
    elif city:
        mode = city
    else:
        mode = "India"
    family = ""
    groups = job.get("jobFamilyGroup") or []
    if groups:
        family = str(groups[0])
    summary = plain(job.get("jobDescriptionClean") or job.get("jobOverview") or "", 280)
    if not summary:
        summary = f"{title} at Accenture, {location}."
    blurb_bits = ["Accenture", title, city or "India"]
    if exp_range:
        blurb_bits.append(exp_range)
    blurb_bits.append(emp.lower())
    posted = posted_iso(job["updateDate"]) if job.get("updateDate") else TODAY.isoformat()
    record = {
        "id": slug_id(title, req_id, city),
        "company": "Accenture",
        "logo": "",
        "companyBlurb": " · ".join(blurb_bits)[:220],
        "location": location,
        "roles": [title],
        "experience": exp,
        "experienceRange": exp_range,
        "employmentType": emp,
        "applyLink": apply_url(job),
        "applyDeadline": "Rolling",
        "postedDate": posted,
        "source": "Direct",
        "verified": True,
        "verificationNote": NOTE,
        "tags": [t for t in ["Accenture", city, family, "Freshers" if exp == "fresher" else ""] if t][:5],
        "isWalkIn": False,
        "walkInDate": "",
        "email": "",
        "phone": "",
        "website": "https://www.accenture.com/in-en/careers",
        "address": location,
        "industry": (family or "Consulting and technology")[:80],
        "companyDetails": "Accenture India.",
        "workDetails": plain(job.get("jobDescriptionClean") or "", 800) or summary,
        "workStatus": "",
        "workMode": mode[:80],
        "experienceYears": exp_range,
        "salaryRange": "",
        "qualification": qual,
        "skills": must[:6],
        "requirements": reqs[:12],
        "responsibilities": [],
        "benefits": [],
        "howToApply": f"Apply on Accenture Careers ({req_id}).",
        "hiringNotes": (
            f"Confirmed on Accenture India’s job search on 30 Nov 2026 ({req_id}). "
            f"Accenture labels it “{job.get('postedDateText')}”. "
            "No closing date or salary is stated. "
            "Accenture warns candidates about fraudulent messages that ask for payment."
        ),
        "description": summary,
        "startingDate": "",
    }
    return record


def js(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def render(job: dict) -> str:
    lines = ["  {"]
    for key, val in job.items():
        if isinstance(val, bool):
            lines.append(f"    {key}: {'true' if val else 'false'},")
        elif isinstance(val, list):
            if not val:
                lines.append(f"    {key}: [],")
            else:
                lines.append("    " + key + ": [" + ", ".join(js(x) for x in val) + "],")
        elif isinstance(val, str):
            lines.append(f"    {key}: {js(val)},")
        else:
            lines.append(f"    {key}: {json.dumps(val)},")
    lines.append("  }")
    return "\n".join(lines)


def main() -> None:
    rows = []
    start = 0
    while start < 250:
        batch = fetch(start, 50)
        if not batch:
            break
        rows.extend(batch)
        start += len(batch)
        if any((j.get("postedDateText") or "") != "Posted within last 24 hours" for j in batch):
            break
        print(f"  fetched {len(rows)}", flush=True)
    text = DATA.read_text(encoding="utf-8")
    known = {m.group(0).lower() for m in REQ.finditer(text)}
    kept = []
    seen = set()
    skipped_known = 0
    invalid = []
    for job in rows:
        req_id = (job.get("requisitionId") or "").lower()
        if req_id in known or req_id in seen:
            skipped_known += 1
            continue
        record = build(job)
        if record is None:
            continue
        problems = [i for i in validate_job(record, TODAY) if i["severity"] == "error"]
        if problems:
            invalid.append((record["id"], problems))
            continue
        seen.add(req_id)
        kept.append(record)
    print(f"rows {len(rows)} keep {len(kept)} known {skipped_known} invalid {len(invalid)}")
    for jid, probs in invalid[:8]:
        print(" ", jid, "; ".join(p["message"] for p in probs))
    if invalid:
        raise SystemExit("validation failed")
    if not kept:
        print("Nothing new")
        return
    block = ",\n".join(render(j) for j in kept) + ",\n"
    needle = "var JOBS = [\n"
    if needle not in text:
        raise SystemExit("JOBS array not found")
    DATA.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    from collections import Counter
    print("experience", Counter(j["experience"] for j in kept))
    print("cities", Counter(j["location"].split(",")[0] for j in kept).most_common(8))
    print("newest", kept[0]["roles"][0], kept[0]["location"], kept[0]["id"])


if __name__ == "__main__":
    main()
