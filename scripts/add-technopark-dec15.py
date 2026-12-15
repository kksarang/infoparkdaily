#!/usr/bin/env python3
"""Add Technopark listings open on 15 Dec 2026 that are not stored yet.

Source: https://technopark.in/job-search (paginated-jobs API), with each job's detail page read the same day
for its description, skills, contact email and walk-in venue (Inertia data-page JSON).
Only details the listing states; empty otherwise. Portal batch: no pinOrder.
Cyberpark (cyberparks.in/careers) was checked the same day: no new listings.
"""

from __future__ import annotations

import html
import importlib.util
import json
import re
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("import_park_jobs", ROOT / "scripts" / "import-park-jobs-latest.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
TODAY = date(2026, 12, 15)
mod.TODAY = TODAY

sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402


def detail(tid: str) -> dict:
    page = mod.fetch(f"https://technopark.in/job-details/{tid}")
    m = re.search(r'data-page="([^"]+)"', page)
    if not m:
        return {}
    return (json.loads(html.unescape(m.group(1))).get("props") or {}).get("jobListing") or {}


def bullets(raw: str) -> list[str]:
    raw = re.sub(r"<li[^>]*>", "\n• ", raw or "", flags=re.I)
    return mod.bullets_from(mod.strip_html(raw))[:12]


def prose(raw: str, limit: int = 1500) -> str:
    """Paragraph text of an HTML block, without its bullet lists (those go to the list fields)."""
    no_lists = re.sub(r"(?is)<ul[^>]*>.*?</ul>|<ol[^>]*>.*?</ol>", " ", raw or "")
    text = mod.strip_html(no_lists)
    text = re.sub(r"^\s*Brief Description\s*", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > limit:
        text = text[:limit].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return text


def enrich(job: dict, d: dict) -> dict:
    tid = str(d.get("id"))
    title = job["roles"][0]
    desc_html = d.get("job_description") or ""
    skills_html = d.get("preferred_skills") or ""
    body = mod.strip_html(desc_html + "\n" + skills_html)
    exp, exp_range = mod.infer_exp_from_text(title, body)
    if exp_range and len(exp_range) > 40:
        exp_range = ""
    if re.search(r"\bintern(ship)?s?\b", title, re.I):
        exp = "fresher"
    elif re.search(r"\bfreshers?\b", title, re.I):
        exp = "fresher" if not exp_range or exp_range.startswith("0") else "both"
    job["experience"] = exp
    job["experienceRange"] = exp_range
    job["experienceYears"] = exp_range

    email = (d.get("contact_email") or "").strip()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        email = ""
    job["email"] = email

    work = prose(desc_html) or prose(skills_html)
    if work:
        job["workDetails"] = work
        job["description"] = work[:280].rsplit(" ", 1)[0] + ("…" if len(work) > 280 else "")
    job["responsibilities"] = bullets(desc_html)
    job["requirements"] = bullets(skills_html)

    company = d.get("company") or {}
    site = (company.get("website") or "").strip()
    if site and not site.startswith("http"):
        site = "http://" + site
    if site:
        job["website"] = site

    link = job["officialLinks"]["technoparkJob"]
    apply = [f"Apply via the Technopark listing: {link}"]
    if email:
        apply.append(f"Or email your resume to {email}.")
    job["howToApply"] = " ".join(apply)

    if d.get("is_walk_in"):
        venue = re.sub(r"\s+", " ", mod.strip_html(d.get("walk_in_address") or d.get("walk_in_address_content") or "")).strip(" ,")
        if venue:
            job["walkinLocation"] = venue
            job["address"] = venue

    notes = f"Checked on technopark.in on {TODAY.isoformat()} · job {tid}. Posted {job['postedDate']}, closes {job['applyDeadline']}."
    job["hiringNotes"] = notes
    return job


def main() -> None:
    jobs = mod.build_technopark()
    print(f"{len(jobs)} new open Technopark listings; reading detail pages…", flush=True)
    out, skipped = [], []
    for i, job in enumerate(jobs, 1):
        tid = job["id"].rsplit("-", 1)[1]
        try:
            d = detail(tid)
        except Exception as exc:  # noqa: BLE001
            d = {}
            print(f"  {tid}: detail fetch failed ({exc})")
        if d:
            enrich(job, d)
        errs = [x for x in validate_job(job, TODAY) if x["severity"] == "error"]
        if errs:
            skipped.append((job["id"], errs))
            continue
        out.append(job)
        if i % 25 == 0:
            print(f"  {i}/{len(jobs)}", flush=True)
        time.sleep(0.15)
    for jid, errs in skipped:
        print("SKIP", jid, errs)
    n1 = mod.insert_jobs(ROOT / "data" / "technopark-jobs-data.js", "TECHNOPARK_VERIFIED_JOBS", out)
    n2 = mod.insert_jobs(ROOT / "data" / "jobs-data.js", "JOBS", out)
    print(f"Added {n1} to technopark-jobs-data.js and {n2} to jobs-data.js; skipped {len(skipped)}")
    Path("/private/tmp/claude-501/s/651477568774/scratchpad/tp-dec15.json").write_text(
        json.dumps([{k: j[k] for k in ("id", "company", "roles", "experience", "experienceRange", "email", "postedDate", "applyDeadline", "isWalkIn")} for j in out], ensure_ascii=False, indent=1)
    )


if __name__ == "__main__":
    main()
