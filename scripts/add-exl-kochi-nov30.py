#!/usr/bin/env python3
"""Add open EXL Kochi jobs from the Oracle candidate site.

Source: CX_2 location Kochi
https://fa-ewjt-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2/jobs?lastSelectedFacet=LOCATIONS&locationId=300000000467203&mode=job-location&selectedLocationsFacet=100001217567073

Only Kochi jobs posted on or after 16 Oct 2026 are added, so a rolling listing
stays open on 30 Nov 2026. Requisition ids already stored are skipped.
Experience comes from the posting's "Experience (In Years)" field. The
qualifications text is kept even when it states a different range.
Records are not pinned.
"""

from __future__ import annotations

import html
import json
import re
import sys
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

DATA = ROOT / "data" / "jobs-data.js"
TODAY = date(2026, 11, 30)
CUTOFF = date(2026, 10, 16)
IST = timezone(timedelta(hours=5, minutes=30))
HOST = "https://fa-ewjt-saasfaprod1.fa.ocs.oraclecloud.com"
SITE = "CX_2"
NOTE = (
    "Job details can change after publishing. Always verify the opening on the "
    "employer's official channel before applying. InfoparkDaily is not a recruiter "
    "and never collects money for jobs. Never pay anyone for an application or interview."
)
YEAR = re.compile(r"(\d+)\s*[-–—]\s*(\d+)")


def get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=50) as res:
        return json.load(res)


def fetch_list() -> list[dict]:
    url = (
        f"{HOST}/hcmRestApi/resources/latest/recruitingCEJobRequisitions"
        "?onlyData=true&expand=requisitionList.secondaryLocations,requisitionList.otherWorkLocations"
        f"&finder=findReqs;siteNumber={SITE},limit=200,offset=0,lastSelectedFacet=LOCATIONS,"
        "selectedLocationsFacet=100001217567073,sortBy=POSTING_DATES_DESC"
    )
    item = get_json(url)["items"][0]
    return item.get("requisitionList") or []


def fetch_detail(job_id: str) -> dict:
    url = (
        f"{HOST}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails"
        f"?expand=all&onlyData=true&finder=ById;Id={job_id},siteNumber={SITE}"
    )
    return get_json(url)["items"][0]


def plain_lines(value: str, limit: int = 10) -> list[str]:
    text = value or ""
    text = re.sub(r"<li[^>]*>", "\n• ", text, flags=re.I)
    text = re.sub(r"<br\s*/?>|</p>|</li>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    out = []
    for line in re.split(r"[\n•]+", text):
        line = re.sub(r"\s+", " ", line).strip(" \t-–—*")
        if len(line) < 3 or len(line) > 400 or line in out:
            continue
        out.append(line)
        if len(out) >= limit:
            break
    return out


def flex_value(item: dict, prompt: str) -> str:
    for field in item.get("requisitionFlexFields") or []:
        if (field.get("Prompt") or "").strip().lower() == prompt.lower():
            return re.sub(r"\s+", " ", str(field.get("Value") or "")).strip()
    return ""


def posted_iso(item: dict) -> str:
    raw = item.get("ExternalPostedStartDate") or ""
    if raw:
        dt = datetime.fromisoformat(raw)
        return dt.astimezone(IST).date().isoformat()
    return (item.get("PostedDate") or "")[:10]


def experience_fields(years_value: str, qualification: str) -> tuple[str, str]:
    source = years_value or qualification
    match = YEAR.search(source or "")
    if not match:
        return "both", ""
    low, high = int(match.group(1)), int(match.group(2))
    label = f"{low}–{high} years"
    if low == 0:
        return "both", label
    return "experienced", label


def skill_names(item: dict) -> list[str]:
    out = []
    for skill in item.get("skills") or []:
        name = re.sub(r"\s+", " ", str(skill.get("Skill") or "")).strip()
        if name and name not in out and len(name) <= 80:
            out.append(name)
    return out[:8]


def slug_id(title: str, job_id: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:48].strip("-") or "role"
    return f"exl-{slug}-kochi-{job_id}"


def build(item: dict) -> dict:
    title = re.sub(r"\s+", " ", item.get("Title") or "").strip()
    job_id = str(item["Id"])
    role = flex_value(item, "Job Role")
    years = flex_value(item, "Experience (In Years)")
    quals = plain_lines(item.get("ExternalQualificationsStr") or "", 8)
    duties = plain_lines(item.get("ExternalResponsibilitiesStr") or item.get("ExternalDescriptionStr") or "", 8)
    if duties == quals:
        duties = []
    exp, exp_range = experience_fields(years, " ".join(quals))
    workplace = (item.get("WorkplaceType") or "").strip()
    if workplace.lower() == "hybrid":
        mode = "Hybrid · Kochi"
    elif workplace:
        mode = f"{workplace} · Kochi"
    else:
        mode = "Kochi"
    function = (item.get("JobFunction") or item.get("Category") or "Business operations").strip()
    posted = posted_iso(item)
    summary_src = plain_lines(item.get("ShortDescriptionStr") or item.get("ExternalDescriptionStr") or "", 2)
    summary = summary_src[0][:280] if summary_src else f"{title} at EXL, Kochi."
    reqs = []
    if years:
        reqs.append(f"Experience: {years} years")
    reqs.extend(quals)
    qual_years = YEAR.search(" ".join(quals) or "")
    flex_years = YEAR.search(years or "")
    extra = ""
    if qual_years and flex_years and qual_years.groups() != flex_years.groups():
        extra = (
            f" The qualifications text says {qual_years.group(1)}–{qual_years.group(2)} years. "
            f"The posting’s experience field says {years} years."
        )
    blurb = ["EXL", title]
    if role:
        blurb.append(role)
    blurb.append("Kochi")
    if exp_range:
        blurb.append(exp_range)
    blurb.append(workplace or "Kochi")
    skills = skill_names(item)
    return {
        "id": slug_id(title, job_id),
        "company": "EXL",
        "logo": "",
        "companyBlurb": " · ".join(blurb)[:220],
        "location": "Kochi, Kerala",
        "roles": [title],
        "experience": exp,
        "experienceRange": exp_range,
        "employmentType": "Full-time",
        "applyLink": f"{HOST}/hcmUI/CandidateExperience/en/sites/{SITE}/job/{job_id}",
        "applyDeadline": "Rolling",
        "postedDate": posted,
        "source": "Direct",
        "verified": True,
        "verificationNote": NOTE,
        "tags": [t for t in ["EXL", "Kochi", function.split("&")[0].strip()[:32], "Freshers" if exp == "fresher" else ""] if t][:5],
        "isWalkIn": False,
        "walkInDate": "",
        "email": "",
        "phone": "",
        "website": "https://www.exlservice.com",
        "address": "Kochi, Kerala, India",
        "industry": function[:80],
        "companyDetails": "EXL (exlService). Kochi, Kerala." + (f" Role: {role}." if role else ""),
        "workDetails": summary,
        "workStatus": "",
        "workMode": mode,
        "experienceYears": exp_range,
        "salaryRange": "",
        "qualification": quals[0][:180] if quals else "",
        "skills": skills,
        "requirements": reqs[:12],
        "responsibilities": duties[:8],
        "benefits": [],
        "howToApply": f"Apply on EXL’s careers site (job {job_id}).",
        "hiringNotes": (
            f"Confirmed on EXL’s Oracle careers site for Kochi on 30 Nov 2026 (job {job_id}). "
            f"Official posting date: {posted}. Workplace: {workplace or 'not stated'}. "
            + (f"Experience field: {years} years. " if years else "No years of experience are stated. ")
            + "No closing date or salary is stated."
            + extra
        ),
        "description": summary,
        "startingDate": "",
    }


def js(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def render(job: dict) -> str:
    lines = ["  {"]
    for key, val in job.items():
        if isinstance(val, bool):
            lines.append(f"    {key}: {'true' if val else 'false'},")
        elif isinstance(val, list):
            lines.append(
                f"    {key}: []," if not val else "    " + key + ": [" + ", ".join(js(x) for x in val) + "],"
            )
        elif isinstance(val, str):
            lines.append(f"    {key}: {js(val)},")
        else:
            lines.append(f"    {key}: {json.dumps(val)},")
    lines.append("  }")
    return "\n".join(lines)


def main() -> None:
    print("Fetching Kochi list…")
    rows = fetch_list()
    text = DATA.read_text(encoding="utf-8")
    picked = []
    for row in rows:
        posted = (row.get("PostedDate") or "")[:10]
        if not posted or date.fromisoformat(posted) < CUTOFF:
            continue
        job_id = str(row["Id"])
        if f"/job/{job_id}" in text or f"-{job_id}" in text:
            continue
        picked.append(job_id)
    print(f"list {len(rows)} to fetch {len(picked)}")
    records = []
    invalid = []
    for job_id in picked:
        item = fetch_detail(job_id)
        record = build(item)
        problems = [i for i in validate_job(record, TODAY) if i["severity"] == "error"]
        if problems:
            invalid.append((record["id"], problems))
        else:
            records.append(record)
        time.sleep(0.12)
    records.sort(key=lambda j: j["postedDate"], reverse=True)
    print(f"keep {len(records)} invalid {len(invalid)}")
    for jid, probs in invalid[:8]:
        print(" ", jid, "; ".join(p["message"] for p in probs))
    if invalid:
        raise SystemExit("validation failed")
    if not records:
        print("Nothing new")
        return
    block = ",\n".join(render(j) for j in records) + ",\n"
    needle = "var JOBS = [\n"
    DATA.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    from collections import Counter
    print("experience", Counter(j["experience"] for j in records))
    print("workplace", Counter(j["workMode"].split(" · ")[0] for j in records))
    print("newest", records[0]["postedDate"], records[0]["roles"][0], records[0]["id"])


if __name__ == "__main__":
    main()
