#!/usr/bin/env python3
"""Add Accenture Bengaluru jobs from the Experience: 0-2 years search.

Source: https://www.accenture.com/in-en/careers/jobsearch?ct=Bengaluru&jt=Experience%3A%200-2%20years
Rows: /tmp/acc-blr-02.json (the findjobs API, location Bengaluru + yearsOfExperience 0-2).

The search facet is 0-2 years. When the posting itself states a different range,
that range is stored. Records are not pinned.
"""

from __future__ import annotations

import html
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

DATA = ROOT / "data" / "jobs-data.js"
TODAY = date(2026, 12, 1)
IST = timezone(timedelta(hours=5, minutes=30))
WINDOW_START = date(2026, 10, 17)
NOTE = (
    "Job details can change after publishing. Always verify the opening on the "
    "employer's official channel before applying. InfoparkDaily is not a recruiter "
    "and never collects money for jobs. Never pay anyone for an application or interview."
)
STATE = {
    "Bengaluru": "Karnataka",
    "Chennai": "Tamil Nadu",
    "Hyderabad": "Telangana",
    "Mumbai": "Maharashtra",
    "Gurugram": "Haryana",
    "Noida": "Uttar Pradesh",
    "Pune": "Maharashtra",
    "Kolkata": "West Bengal",
    "Kochi": "Kerala",
}
RANGE = re.compile(r"(\d+)\s*(?:to|-|–)\s*(\d+)", re.I)
MIN_YEARS = re.compile(
    r"(?:minimum|at least)\s+(\d+)\s*year\(s\)\s+of experience is required", re.I
)


def plain(value: str) -> str:
    text = re.sub(r"(?i)<br\s*/?>", "\n", value or "")
    text = re.sub(r"(?i)</(?:p|div|li|h[1-6])>", "\n", text)
    text = re.sub(r"(?i)<li[^>]*>", "\n• ", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text).replace("\xa0", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{2,}", "\n", text)
    return text.strip()


def one_line(value: str, limit: int) -> str:
    text = re.sub(r"\s+", " ", value or "").strip()
    if len(text) <= limit:
        return text
    stop = text.rfind(" ", 0, limit)
    return (text[:stop] if stop > 80 else text[:limit]).strip()


def field(text: str, label: str) -> str:
    match = re.search(rf"{label}\s*:\s*(.+)", text, re.I)
    if not match:
        return ""
    value = match.group(1).strip()
    value = re.split(r"\b(?:Designation|Qualifications|Years of Experience|About Accenture|What would you do)\b", value, maxsplit=1, flags=re.I)[0]
    return re.sub(r"\s+", " ", value).strip(" .")


def parse_span(text: str) -> tuple[str, str] | None:
    raw = re.sub(r"\s+", " ", text or "").strip(" .")
    if re.search(r"month", raw, re.I):
        match = RANGE.search(raw)
        if match:
            return "both", f"{int(match.group(1))}–{int(match.group(2))} months"
    match = RANGE.search(raw)
    if not match or not re.search(r"year|yr|month", raw, re.I):
        return None
    low, high = int(match.group(1)), int(match.group(2))
    if low > high:
        low, high = high, low
    label = f"{low}–{high} years"
    return ("both" if low == 0 else "experienced"), label


def experience_of(job: dict, text: str) -> tuple[str, str, str]:
    """Return experience, range, and a note when the posting disagrees with the 0-2 search."""
    stated = field(text, "Years of Experience")
    parsed = parse_span(stated) if stated else None
    if parsed:
        note = ""
        if parsed[1] != "0–2 years":
            note = f"The posting states Years of Experience: {stated}. Accenture’s search lists it under Experience: 0-2 years."
        return parsed[0], parsed[1], note
    if stated and not re.search(r"\d", stated):
        return (
            "both",
            "",
            f"The posting’s years line says “{stated}” and does not give a number of years. Accenture’s search lists it under Experience: 0-2 years.",
        )
    window = text.split("About Accenture", 1)[0] + " " + text.split("What would you do", 1)[-1][:800]
    match = MIN_YEARS.search(window)
    if match:
        years = int(match.group(1))
        if years == 0:
            return "both", "0–2 years", ""
        return (
            "experienced",
            f"{years}+ years",
            f"The posting says minimum {years} year(s) of experience is required. Accenture’s search lists it under Experience: 0-2 years.",
        )
    span = re.search(r"(\d+\s*(?:to|-|–)\s*\d+)\s*yrs of", window, re.I)
    if span:
        parsed = parse_span(span.group(1) + " years")
        if parsed and parsed[1] != "0–2 years":
            return parsed[0], parsed[1], f"The posting says {span.group(1)} yrs. Accenture’s search lists it under Experience: 0-2 years."
    exp_line = re.search(r"Experience:\s*(\d+\s*(?:to|-|–)\s*\d+)\s*years", window, re.I)
    if exp_line:
        parsed = parse_span(exp_line.group(1) + " years")
        if parsed:
            note = "" if parsed[1] == "0–2 years" else f"The posting says Experience: {exp_line.group(1)} years."
            return parsed[0], parsed[1], note
    return "both", "0–2 years", ""


def bullets(block: str) -> list[str]:
    out, seen = [], set()
    for line in re.split(r"\n|•", block or ""):
        line = re.sub(r"\s+", " ", line).strip(" .–-")
        if len(line) < 25 or len(line) > 360:
            continue
        if re.search(r"about accenture|fraudulent|equal employment|www\.accenture", line, re.I):
            continue
        key = line.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(line)
        if len(out) >= 8:
            break
    return out


def posted_on(job: dict) -> tuple[str, str]:
    official = datetime.fromisoformat(job["updateDate"]).astimezone(IST).date()
    if official < WINDOW_START:
        return TODAY.isoformat(), (
            f"Accenture’s update date is {official.isoformat()}, which is older than 45 days. "
            "The listing was still open on 1 Dec 2026, so the stored posted date is the check date."
        )
    return official.isoformat(), ""


def place(cities: list[str]) -> tuple[str, str]:
    cities = [c for c in cities if c]
    if len(cities) == 1:
        state = STATE.get(cities[0])
        location = f"{cities[0]}, {state}" if state else cities[0]
        return location, f"On-site · {cities[0]}"
    location = ", ".join(cities) + ", India"
    return location, "On-site · " + ", ".join(cities)


def slug_id(title: str, req: str, city: str) -> str:
    def slug(value: str, limit: int) -> str:
        return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:limit].strip("-")
    return "-".join(
        part for part in ["accenture", slug(title, 48) or "role", slug(req, 40), slug(city, 24) or "india"] if part
    )[:140]


def build(job: dict) -> dict:
    title = re.sub(r"\s+", " ", job.get("title") or "").strip()
    req = (job.get("requisitionId") or "").strip()
    text = plain(job.get("jobDescription") or "")
    exp, exp_range, exp_note = experience_of(job, text)
    cities = [c.strip() for c in (job.get("location") or []) if str(c).strip()]
    location, mode = place(cities or ["Bengaluru"])
    remote = (job.get("remoteType") or "").strip()
    if remote.lower() == "remote":
        mode = "Remote"
    elif remote.lower() == "on-site":
        mode = mode if mode.startswith("On-site") else f"On-site · {cities[0]}"
    skill = field(text, "Skill required")
    qual = field(text, "Qualifications")
    if re.search(r"to be filled|recruiter", qual, re.I):
        qual = ""
    years_line = field(text, "Years of Experience")
    duties = ""
    if re.search(r"what would you do", text, re.I):
        duties = re.split(r"what would you do\??", text, maxsplit=1, flags=re.I)[-1]
    resp = bullets(duties)
    summary = one_line(duties, 280) or one_line(f"{title} at Accenture, {location}.", 280)
    reqs = []
    if years_line:
        reqs.append(f"Years of experience: {years_line}")
    elif exp_range:
        reqs.append(f"Experience: {exp_range}")
    if qual:
        reqs.append(f"Qualification: {qual}")
    if skill:
        reqs.append(f"Skill required: {skill}")
    for item in job.get("mustHaveSkills") or []:
        item = re.sub(r"\s+", " ", str(item)).strip()
        if item and item.upper() not in {"NA", "N/A"} and item not in reqs:
            reqs.append(item)
    for item in job.get("goodToHaveSkills") or []:
        item = re.sub(r"\s+", " ", str(item)).strip()
        if item and item.upper() not in {"NA", "N/A"}:
            line = f"Preferred: {item}"
            if line not in reqs:
                reqs.append(line)
    for edu in job.get("education") or []:
        edu = str(edu).strip()
        if edu and edu not in reqs and not re.search(r"tbd|recruiter", edu, re.I):
            reqs.append(edu)
    posted, date_note = posted_on(job)
    family = ""
    groups = job.get("jobFamilyGroup") or []
    if groups:
        family = str(groups[0])
    guid = job.get("guid") or f"{req}_en"
    link = f"https://www.accenture.com/in-en/careers/jobdetails?id={guid}"
    notes = [
        f"Checked on Accenture India’s Bengaluru search (Experience: 0-2 years) on 1 Dec 2026 ({req}).",
        f"Accenture labels it “{job.get('postedDateText') or 'date not shown'}”.",
        "No closing date or salary is stated.",
    ]
    if exp_note:
        notes.append(exp_note)
    if date_note:
        notes.append(date_note)
    notes.append("Accenture warns candidates about fraudulent messages that ask for payment.")
    blurb = " · ".join(bit for bit in ["Accenture", title, cities[0] if cities else "Bengaluru", exp_range, "full-time"] if bit)
    skills = []
    if skill:
        skills.append(skill[:80])
    for item in job.get("skill") or []:
        item = re.sub(r"\s+", " ", str(item)).strip()
        if item and item not in skills:
            skills.append(item[:80])
        if len(skills) >= 6:
            break
    return {
        "id": slug_id(title, req, cities[0] if cities else "india"),
        "company": "Accenture",
        "logo": "",
        "companyBlurb": blurb[:220],
        "location": location,
        "roles": [title],
        "experience": exp,
        "experienceRange": exp_range,
        "employmentType": "Full-time",
        "applyLink": link,
        "applyDeadline": "Rolling",
        "postedDate": posted,
        "source": "Direct",
        "verified": True,
        "verificationNote": NOTE,
        "tags": [t for t in ["Accenture", cities[0] if cities else "", family] if t][:5],
        "isWalkIn": False,
        "walkInDate": "",
        "email": "",
        "phone": "",
        "website": "https://www.accenture.com/in-en/careers",
        "address": location,
        "industry": (family or "Consulting and technology")[:80],
        "companyDetails": "Accenture. Consulting, technology and operations.",
        "workDetails": one_line(duties, 900) or summary,
        "workStatus": "Full time",
        "workMode": mode[:80],
        "experienceYears": exp_range,
        "salaryRange": "",
        "qualification": qual[:160],
        "skills": skills,
        "requirements": reqs[:12],
        "responsibilities": resp,
        "benefits": [],
        "howToApply": f"Apply on Accenture Careers ({req}).",
        "hiringNotes": " ".join(notes),
        "description": summary,
        "startingDate": "",
    }


def render(job: dict) -> str:
    lines = ["  {"]
    for key, val in job.items():
        if isinstance(val, bool):
            lines.append(f"    {key}: {'true' if val else 'false'},")
        elif isinstance(val, list):
            lines.append("    " + key + ": [" + ", ".join(json.dumps(x, ensure_ascii=False) for x in val) + "],")
        elif isinstance(val, str):
            lines.append(f"    {key}: {json.dumps(val, ensure_ascii=False)},")
        else:
            lines.append(f"    {key}: {json.dumps(val)},")
    lines.append("  }")
    return "\n".join(lines)


def main() -> None:
    rows = json.loads(Path("/tmp/acc-blr-02.json").read_text())
    text = DATA.read_text(encoding="utf-8")
    known = {m.group(1) for m in re.finditer(r"jobdetails\?id=([A-Za-z0-9-]+?)(?:_en|&|\")", text)}
    known_ids = set(re.findall(r'^\s+id: "([^"]+)"', text, re.M))
    kept, invalid = [], []
    skipped = 0
    for job in rows:
        req = job.get("requisitionId") or ""
        if req in known:
            skipped += 1
            continue
        record = build(job)
        if record["id"] in known_ids:
            skipped += 1
            continue
        problems = [i for i in validate_job(record, TODAY) if i["severity"] == "error"]
        if problems:
            invalid.append((record["id"], problems))
            continue
        known.add(req)
        known_ids.add(record["id"])
        kept.append(record)
    print(f"rows {len(rows)} keep {len(kept)} known {skipped} invalid {len(invalid)}")
    from collections import Counter
    print("experience", Counter((j["experience"], j["experienceRange"]) for j in kept).most_common())
    print("posted", Counter(j["postedDate"][:7] for j in kept))
    print("refreshed", sum("check date" in j["hiringNotes"] for j in kept))
    if invalid:
        for jid, probs in invalid[:12]:
            print(" ", jid, "; ".join(p["message"] for p in probs))
        raise SystemExit("validation failed")
    if not kept:
        print("Nothing new")
        return
    kept.sort(key=lambda j: j["postedDate"], reverse=True)
    block = ",\n".join(render(j) for j in kept) + ",\n"
    needle = "var JOBS = [\n"
    if needle not in text:
        raise SystemExit("JOBS array not found")
    DATA.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    print("wrote", len(kept))


if __name__ == "__main__":
    main()
