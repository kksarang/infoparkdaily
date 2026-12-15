#!/usr/bin/env python3
"""Add Amazon campus roles (intern / new graduate) in Karnataka, Tamil Nadu and Kerala, 15 Dec 2026.

Source: the A to Z search the user shared (states Karnataka, Tamil Nadu, Kerala; hire type campus intern
and campus full-time), read through the public Amazon Jobs search (https://www.amazon.jobs/en/search.json).
That feed has no campus flag set, so campus roles are picked by title. Of 1,163 listings in the three states:
- added: SDE I Intern (job 10627794) and Software Dev Engineer I, University Talent Acquisition (job 10623018);
- skipped: "Sourcing Recruiter, Amazon University Talent Acquisition" posts (need 1+ years of recruiting
  experience, so not campus hires) and Financial Analyst Intern 10498382 (posted 11 Aug 2026, past this
  site's 45-day window for undated listings).
Uses the record builder from scripts/add-amazon-bangalore-nov30.py.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("amz", ROOT / "scripts" / "add-amazon-bangalore-nov30.py")
amz = importlib.util.module_from_spec(spec)
spec.loader.exec_module(amz)
amz.TODAY = date(2026, 12, 15)
amz.CUTOFF = date(2026, 11, 1)

sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

RAW = Path("/private/tmp/claude-501/s/651477568774/scratchpad/amz-all.json")
WANT = {"10627794", "10623018"}


def main() -> None:
    rows = {j["id_icims"]: j for j in json.loads(RAW.read_text()) if j["id_icims"] in WANT}
    text = amz.DATA.read_text(encoding="utf-8")
    jobs = []
    for jid in sorted(WANT):
        row = rows[jid]
        if amz.already_known(text, jid):
            print("already stored", jid)
            continue
        rec = amz.build_record(row)
        rec["hiringNotes"] = rec["hiringNotes"].replace(
            "Confirmed listed on Amazon Jobs for Bengaluru on 30 Nov 2026",
            "Confirmed listed on Amazon Jobs (campus roles, Karnataka / Tamil Nadu / Kerala) on 15 Dec 2026",
        )
        if "Intern" in rec["roles"][0]:
            rec["experience"] = "fresher"
            rec["employmentType"] = "Internship"
            rec["experienceRange"] = "Students (graduating 2028)"
            rec["experienceYears"] = rec["experienceRange"]
        else:
            rec["experience"] = "fresher"
            rec["experienceRange"] = rec["experienceRange"] or "New graduates"
            rec["experienceYears"] = rec["experienceRange"]
        if "Freshers" not in rec["tags"]:
            rec["tags"] = (rec["tags"] + ["Freshers"])[:6]
        errs = [i for i in validate_job(rec, amz.TODAY) if i["severity"] == "error"]
        if errs:
            raise SystemExit(f"{rec['id']}: {errs}")
        jobs.append(rec)
        print(rec["id"], "|", rec["experience"], rec["experienceRange"], "|", rec["employmentType"], "|", rec["postedDate"])
    if jobs:
        block = ",\n".join(amz.render(j) for j in jobs) + ",\n"
        needle = "var JOBS = [\n"
        amz.DATA.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    print(f"Added {len(jobs)} Amazon campus jobs")


if __name__ == "__main__":
    main()
