#!/usr/bin/env python3
"""Add open Amazon Bengaluru jobs from the A to Z location page.

Source: https://atoz.amazon/en-us/jobs/locations/india/bangalore
which is the public Amazon Jobs search for city Bengaluru, India
(https://www.amazon.jobs/en/search.json).

Only listings posted on or after 16 Oct 2026 are added. Older postings are
still open on Amazon, but this site expires a rolling listing 45 days after
postedDate, so an older official date would show as expired on 30 Nov 2026.
Nothing is invented: experience, location type, and requirements come from
the Amazon listing. Jobs already stored (same Amazon job id) are skipped.
New records are not pinned.
"""

from __future__ import annotations

import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

DATA = ROOT / "data" / "jobs-data.js"
TODAY = date(2026, 11, 30)
# postedDate + 45 days is still open on TODAY when posted >= 16 Oct 2026.
CUTOFF = date(2026, 10, 16)
NOTE = (
    "Job details can change after publishing. Always verify the opening on the "
    "employer's official channel before applying. InfoparkDaily is not a recruiter "
    "and never collects money for jobs. Never pay anyone for an application or interview."
)
SEARCH = "https://www.amazon.jobs/en/search.json"
BOILER = re.compile(
    r"our inclusive culture empowers|equal opportunity employer|"
    r"disability and need a workplace accommodation|we are an equal opportunity",
    re.I,
)
YEAR = re.compile(
    r"(\d+)\s*(?:\+|plus)?\s*(?:-|–|to)\s*(\d+)\s*(?:\+|plus)?\s*years?"
    r"|(\d+)\s*(?:\+|plus)\s*years?"
    r"|(\d+)\s*years?",
    re.I,
)


def fetch_page(offset: int, size: int = 100) -> dict:
    qs = urllib.parse.urlencode(
        [
            ("normalized_country_code[]", "IND"),
            ("normalized_city_name[]", "Bengaluru"),
            ("result_limit", str(size)),
            ("offset", str(offset)),
            ("sort", "recent"),
        ]
    )
    req = urllib.request.Request(
        SEARCH + "?" + qs,
        headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.load(res)


def fetch_all() -> list[dict]:
    jobs = []
    offset = 0
    total = None
    while True:
        data = fetch_page(offset)
        total = data.get("hits") or 0
        batch = data.get("jobs") or []
        if not batch:
            break
        jobs.extend(batch)
        offset += len(batch)
        print(f"  fetched {len(jobs)}/{total}", flush=True)
        if offset >= total:
            break
        time.sleep(0.2)
    return jobs


def plain(value: str, limit: int = 700) -> str:
    text = value or ""
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"</(p|li|div|h\d)>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    cut = BOILER.search(text)
    if cut:
        text = text[: cut.start()]
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{2,}", "\n", text).strip()
    text = re.sub(r"\s+\n", "\n", text)
    if len(text) <= limit:
        return text
    clipped = text[:limit]
    stop = max(clipped.rfind(". "), clipped.rfind("\n"))
    if stop > 200:
        clipped = clipped[: stop + 1]
    return clipped.strip()


def bullets(value: str, limit: int = 12) -> list[str]:
    text = value or ""
    parts = re.split(r"<br\s*/?>|</li>|</p>|\n|•", text, flags=re.I)
    out = []
    for part in parts:
        line = re.sub(r"<[^>]+>", " ", part)
        line = html.unescape(line)
        line = re.sub(r"\s+", " ", line).strip(" \t-–—*•")
        if len(line) < 3 or len(line) > 400:
            continue
        if BOILER.search(line):
            continue
        if line.upper() in {"NA", "N/A", "NONE", "- NA", "NULL"}:
            continue
        if line not in out:
            out.append(line)
        if len(out) >= limit:
            break
    return out


def parse_posted(value: str) -> date | None:
    text = (value or "").strip()
    for fmt in ("%B %d, %Y", "%b %d, %Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def year_floor(text: str) -> int | None:
    floors = []
    for m in YEAR.finditer(text or ""):
        if m.group(1):
            floors.append(int(m.group(1)))
        elif m.group(3):
            floors.append(int(m.group(3)))
        elif m.group(4):
            floors.append(int(m.group(4)))
    return min(floors) if floors else None


def year_phrase(text: str) -> str:
    m = YEAR.search(text or "")
    if not m:
        return ""
    phrase = re.sub(r"\s+", " ", m.group(0)).strip()
    return phrase


def loc_types(job: dict) -> list[str]:
    types = []
    for raw in job.get("locations") or []:
        loc = raw
        if isinstance(raw, str):
            try:
                loc = json.loads(raw)
            except json.JSONDecodeError:
                continue
        if isinstance(loc, dict):
            kind = str(loc.get("type") or "").upper()
            if kind and kind not in types:
                types.append(kind)
    return types


def work_mode(types: list[str]) -> str:
    labels = []
    for kind in types:
        if kind == "ONSITE":
            labels.append("On-site")
        elif kind == "VIRTUAL":
            labels.append("Virtual")
        elif kind == "HYBRID":
            labels.append("Hybrid")
    if not labels:
        return "Bengaluru"
    return " · ".join(labels) + " · Bengaluru"


def employment(job: dict, title: str) -> str:
    schedule = (job.get("job_schedule_type") or "").lower()
    if job.get("is_intern") or "intern" in title.lower() or "intern" in schedule:
        return "Internship"
    if "part" in schedule:
        return "Part-time"
    if "reduced" in schedule:
        return "Reduced-time"
    if "flex" in schedule:
        return "Flex-time"
    return "Full-time"


def experience_fields(job: dict, title: str, basic_lines: list[str]) -> tuple[str, str]:
    basic = " ".join(basic_lines)
    floor = year_floor(basic)
    title_l = title.lower()
    intern = job.get("is_intern") or "intern" in title_l
    new_grad = "new grad" in title_l or "new graduate" in title_l
    if intern and (floor is None or floor == 0):
        return "fresher", "Internship"
    if new_grad and (floor is None or floor == 0):
        return "fresher", "New grad"
    if floor is None:
        return "both", ""
    if floor == 0:
        return "both", year_phrase(basic)
    return "experienced", year_phrase(basic)


def slug_id(title: str, job_id: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    slug = slug[:64].strip("-") or "role"
    return f"amazon-{slug}-blr-{job_id}"


def already_known(text: str, job_id: str) -> bool:
    return (
        f"/jobs/{job_id}" in text
        or f"-{job_id}" in text
        or f"-{job_id}-" in text
    )


def build_record(job: dict) -> dict | None:
    title = re.sub(r"\s+", " ", (job.get("title") or "")).strip()
    job_id = str(job.get("id_icims") or "").strip()
    posted = parse_posted(job.get("posted_date") or "")
    if not title or not job_id or posted is None or posted < CUTOFF or posted > TODAY:
        return None
    path = job.get("job_path") or f"/en/jobs/{job_id}"
    if not path.startswith("/"):
        path = "/" + path
    apply = "https://www.amazon.jobs" + path
    basic = bullets(job.get("basic_qualifications") or "")
    preferred = ["Preferred: " + line for line in bullets(job.get("preferred_qualifications") or "", 6)]
    reqs = (basic + preferred)[:16]
    resp = bullets(job.get("description") or "", 8)
    # A narrative opening is not a duty list. Keep bullets that look like duties.
    if len(resp) == 1 and len(resp[0]) > 220:
        resp = []
    types = loc_types(job)
    mode = work_mode(types)
    emp = employment(job, title)
    exp, exp_range = experience_fields(job, title, basic)
    family = (job.get("job_family") or "").strip()
    category = (job.get("job_category") or "").strip()
    industry = family or category or "Amazon"
    legal = (job.get("company_name") or "").strip()
    team = ""
    team_obj = job.get("team") or {}
    if isinstance(team_obj, dict):
        team = (team_obj.get("label") or "").replace("-", " ").strip()
    detail_bits = [b for b in [legal, team, family or category] if b]
    about = "Amazon"
    if detail_bits:
        about = "Amazon (" + "; ".join(detail_bits) + ")"
    blurb_bits = ["Amazon", title, "Bengaluru"]
    if exp_range:
        blurb_bits.append(exp_range)
    blurb_bits.append(emp.lower() if emp != "Full-time" else "full-time")
    summary = plain(job.get("description_short") or job.get("description") or "", 280)
    if not summary:
        summary = f"{title} at Amazon, Bengaluru."
    qual = ""
    for line in basic:
        if re.search(r"bachelor|master|degree|diploma|graduate", line, re.I):
            qual = line[:160]
            break
    posted_label = posted.strftime("%-d %b %Y")
    notes = (
        f"Confirmed listed on Amazon Jobs for Bengaluru on 30 Nov 2026 (job {job_id}). "
        f"Official posting date: {posted_label}. "
        "Amazon does not state a closing date or a salary on this listing."
    )
    tags = ["Amazon", "Bengaluru"]
    if category:
        tags.append(category.split(",")[0].strip()[:40])
    if exp == "fresher":
        tags.append("Freshers")
    record = {
        "id": slug_id(title, job_id),
        "company": "Amazon",
        "logo": "",
        "companyBlurb": " · ".join(blurb_bits)[:220],
        "location": "Bengaluru, Karnataka",
        "roles": [title],
        "experience": exp,
        "experienceRange": exp_range,
        "employmentType": emp,
        "applyLink": apply,
        "applyDeadline": "Rolling",
        "postedDate": posted.isoformat(),
        "source": "Direct",
        "verified": True,
        "verificationNote": NOTE,
        "tags": tags[:6],
        "isWalkIn": False,
        "walkInDate": "",
        "email": "",
        "phone": "",
        "website": "https://www.amazon.jobs",
        "address": "Bengaluru, Karnataka, India",
        "industry": industry[:80],
        "companyDetails": about[:300],
        "workDetails": plain(job.get("description") or "", 900) or summary,
        "workStatus": "",
        "workMode": mode,
        "experienceYears": exp_range,
        "salaryRange": "",
        "qualification": qual,
        "skills": [],
        "requirements": reqs,
        "responsibilities": resp,
        "benefits": [],
        "howToApply": f"Apply on Amazon Jobs (job {job_id}).",
        "hiringNotes": notes,
        "description": summary,
        "startingDate": "",
    }
    return record


def js_str(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def render(job: dict) -> str:
    lines = ["  {"]
    for key, val in job.items():
        if isinstance(val, str):
            lines.append(f"    {key}: {js_str(val)},")
        elif isinstance(val, bool):
            lines.append(f"    {key}: {'true' if val else 'false'},")
        elif isinstance(val, list):
            if not val:
                lines.append(f"    {key}: [],")
            else:
                inner = ", ".join(js_str(x) for x in val)
                lines.append(f"    {key}: [{inner}],")
        else:
            lines.append(f"    {key}: {json.dumps(val)},")
    lines.append("  }")
    return "\n".join(lines)


def main() -> None:
    print("Fetching Bengaluru listings…")
    raw = fetch_all()
    text = DATA.read_text(encoding="utf-8")
    kept = []
    skipped_known = 0
    skipped_old = 0
    skipped_bad = 0
    issues = []
    seen = set()
    for job in raw:
        job_id = str(job.get("id_icims") or "")
        posted = parse_posted(job.get("posted_date") or "")
        if posted is None or posted < CUTOFF:
            skipped_old += 1
            continue
        if job_id and already_known(text, job_id):
            skipped_known += 1
            continue
        record = build_record(job)
        if record is None or record["id"] in seen:
            skipped_bad += 1
            continue
        seen.add(record["id"])
        problems = [i for i in validate_job(record, TODAY) if i["severity"] == "error"]
        if problems:
            issues.append((record["id"], problems))
            continue
        kept.append(record)
    kept.sort(key=lambda j: (j["postedDate"], j["id"]), reverse=True)
    print(f"raw {len(raw)} keep {len(kept)} known {skipped_known} older {skipped_old} bad {skipped_bad} invalid {len(issues)}")
    for jid, probs in issues[:12]:
        print("  INVALID", jid, "; ".join(p["message"] for p in probs))
    if issues:
        raise SystemExit("Validation errors; nothing written")
    if not kept:
        print("Nothing new")
        return
    block = ",\n".join(render(j) for j in kept) + ",\n"
    needle = "var JOBS = [\n"
    if needle not in text:
        raise SystemExit("JOBS array not found")
    DATA.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    print(f"Wrote {len(kept)} jobs")
    from collections import Counter
    print("experience", Counter(j["experience"] for j in kept))
    print("employment", Counter(j["employmentType"] for j in kept))
    print("newest", kept[0]["postedDate"], kept[0]["roles"][0], kept[0]["id"])
    print("oldest", kept[-1]["postedDate"], kept[-1]["roles"][0])


if __name__ == "__main__":
    main()
