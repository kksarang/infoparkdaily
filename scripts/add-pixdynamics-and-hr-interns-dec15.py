#!/usr/bin/env python3
"""15 Dec 2026 batch.

1. PixDynamics (pixl) walk-in interview poster (Instagram): 19 Dec 2026, 10 AM onwards, 4 roles.
   Registration is mandatory through the poster's QR code, which leads to a Microsoft Form.
2. Infopark portal pages (new infopark.in/jobs/<company>/<slug> links), checked 15 Dec 2026:
   - Thomsun Infocare HR Intern - Payroll (new)
   - Orestes Technologies HR Intern (the earlier listing expired 1 Dec; the page is still up)
   - Digiora Technologies HR Intern and Nestsoft TechnoMaster internship: already listed, details filled in.
The portal pages show no posted or closing date, so new ones are Rolling.
Only details the sources state; empty otherwise.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from datetime import date
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

spec = importlib.util.spec_from_file_location("exl", ROOT / "scripts" / "add-exl-kochi-nov30.py")
exl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exl)

DATA = ROOT / "data" / "jobs-data.js"
EXTRA = ROOT / "data" / "infopark-jobs-data.js"
TODAY = date(2026, 12, 15)
POSTED = "2026-12-15"


def base(**kw) -> dict:
    job = {
        "id": "", "company": "", "logo": "", "companyBlurb": "", "location": "", "roles": [],
        "experience": "", "experienceRange": "", "employmentType": "Full-time", "applyLink": "",
        "applyDeadline": "Rolling", "postedDate": POSTED, "source": "", "verified": False,
        "verificationNote": exl.NOTE, "tags": [], "isWalkIn": False, "walkInDate": "",
        "email": "", "phone": "", "website": "", "address": "", "industry": "", "companyDetails": "",
        "workDetails": "", "workStatus": "", "workMode": "", "experienceYears": "", "salaryRange": "",
        "qualification": "", "skills": [], "requirements": [], "responsibilities": [], "benefits": [],
        "howToApply": "", "hiringNotes": "", "description": "", "startingDate": "",
    }
    job.update(kw)
    return job


# ---------- 1. PixDynamics walk-in ----------
PIX_FORM = "https://forms.cloud.microsoft/r/bYQV1bbPVn"
PIX_VENUE = "Carnival Infopark Phase 2, Infopark Phase 1, Kochi"
PIX_COMMON = ["Immediate joiners", "Good communication skills"]
PIX_ROLES = [
    ("sales", "Sales", "experienced", "0–3 years", ["Sales"]),
    ("marketing", "Marketing", "experienced", "1–5 years", ["Marketing"]),
    ("hr", "HR", "fresher", "Fresher", ["HR", "Freshers"]),
    ("project-manager", "Project Manager", "experienced", "3 years", ["Project Management"]),
]


def pix(slug, title, exp, rng, tags):
    if exp == "experienced" and rng.startswith("0"):
        exp = "both"
    return base(
        id=f"pixdynamics-walkin-{slug}-kochi-19dec26",
        company="PixDynamics Pvt Ltd",
        companyBlurb=f"PixDynamics (pixl) · {title} · Walk-in 19 Dec 2026, 10 AM onwards · Infopark, Kochi",
        location="Infopark, Kochi",
        roles=[title],
        experience=exp,
        experienceRange=rng,
        employmentType="",
        applyLink=PIX_FORM,
        applyDeadline="2026-12-19",
        source="Instagram",
        tags=["Walk-in", "Kochi", "Infopark"] + tags,
        isWalkIn=True,
        walkInDate="2026-12-19",
        walkinDates="19 Dec 2026 (Saturday)",
        walkinTime="10:00 AM onwards",
        walkinLocation=PIX_VENUE,
        email="hr@pixl.ai",
        address=PIX_VENUE,
        workDetails=f"{title} at PixDynamics (pixl). Walk-in interview on Saturday, 19 December 2026, from 10:00 AM.",
        experienceYears=rng,
        requirements=PIX_COMMON,
        howToApply=(
            f"Registration is mandatory: register on the form ({PIX_FORM}) before you walk in. "
            f"Walk in on Saturday, 19 Dec 2026, from 10:00 AM at {PIX_VENUE}. Email: hr@pixl.ai"
        ),
        hiringNotes=(
            "From PixDynamics' walk-in interview poster on Instagram (team_pixl.ai), seen 15 Dec 2026. "
            "The registration link is the poster's QR code. No salary is stated."
        ),
        description=f"PixDynamics walk-in interview for {title} — Sat 19 Dec 2026, 10 AM onwards, Infopark, Kochi. Register first.",
    )


# ---------- 2. Infopark portal pages ----------
THOMSUN_URL = "https://infopark.in/jobs/thomsun-infocare-llp/hr-intern-payroll"
THOMSUN_FORM = "https://forms.gle/DfsmFQtz11tgCrsf8"
thomsun = base(
    id="ipv-thomsun-infocare-llp-hr-intern-payroll-dec26",
    company="Thomsun Infocare LLP",
    companyBlurb="Thomsun Infocare LLP · HR Intern - Payroll · Infopark portal · 2 positions",
    location="Infopark, Kochi",
    roles=["HR Intern - Payroll"],
    experience="fresher",
    experienceRange="Fresher",
    employmentType="Internship",
    applyLink=THOMSUN_FORM,
    source="Infopark",
    verified=True,
    infoparkVerified=True,
    tags=["HR", "Payroll", "Internship", "Freshers"],
    vacancies=2,
    email="careers@thomsuninfocare.com",
    address="Infopark, Kochi, Kerala",
    companyDetails="Thomsun Infocare LLP — listed on the official Infopark jobs portal.",
    workDetails=(
        "We are looking for a proactive and detail-oriented HR Intern to support our HR operations team. "
        "This role offers hands-on exposure to core HR functions including payroll, employee services, and compliance. "
        "Immediate joiners are preferred. No of Positions: 2."
    ),
    workStatus="Internship",
    qualification="Master’s degree in Human Resources, Business Administration, or related field",
    requirements=[
        "Master’s degree in Human Resources, Business Administration, or related field",
        "Freshers are welcome to apply. No prior experience is required. Candidates with internship experience in Payroll will have an added advantage.",
        "Preference will be given to candidates with prior HR internship experience",
        "Strong communication and interpersonal skills",
        "High level of accuracy and attention to detail",
        "Willingness to learn and adapt in a dynamic work environment",
        "Immediate joiners preferred",
    ],
    responsibilities=[
        "Assist in end-to-end payroll processing and coordination with the finance team",
        "Support reconciliation of payroll-related accounts",
        "Coordinate visa processing (new applications and renewals)",
        "Handle leave management, including tracking and approvals",
        "Arrange air ticket bookings for business travel",
        "Assist in employee onboarding and offboarding processes",
        "Ensure compliance with visa regulations and HR policies",
        "Act as a point of contact for employee queries related to payroll and HR services",
        "Maintain accurate and updated employee records and documentation",
        "Collaborate with cross-functional teams to ensure smooth HR operations",
    ],
    howToApply=f"Applications are accepted only through the Google Form: {THOMSUN_FORM}. Official Infopark listing: {THOMSUN_URL}",
    hiringNotes="Checked on infopark.in on 15 Dec 2026. The page shows no posted or closing date.",
    description="HR Intern - Payroll at Thomsun Infocare, Infopark Kochi. 2 positions, freshers welcome, apply via Google Form.",
    officialLinks={"infoparkJob": THOMSUN_URL},
)

ORESTES_URL = "https://infopark.in/jobs/orestes-technologies-pvt-ltd/hr-intern-92"
orestes = base(
    id="ipv-orestes-technologies-pvt-ltd-hr-intern-dec26",
    company="Orestes Technologies Pvt Ltd",
    companyBlurb="Orestes Technologies Pvt Ltd · HR Intern · Infopark portal · 6-month internship",
    location="Infopark, Kochi",
    roles=["HR Intern"],
    experience="fresher",
    experienceRange="Fresher",
    employmentType="Internship",
    applyLink="mailto:aswathy@orestestech.com?subject=" + quote("HR Intern"),
    source="Infopark",
    verified=True,
    infoparkVerified=True,
    tags=["HR", "Internship", "Freshers"],
    email="aswathy@orestestech.com",
    phone="+91 80896 71177",
    address="Infopark, Kochi, Kerala",
    companyDetails="Orestes Technologies Pvt Ltd — listed on the official Infopark jobs portal.",
    workDetails=(
        "We are looking for a proactive and enthusiastic HR Intern to join our team for a 6-month internship. "
        "This role will provide hands-on exposure to various HR functions, enabling you to gain practical knowledge "
        "and experience in the field of Human Resources."
    ),
    workStatus="Internship",
    qualification="Pursuing or recently completed a degree in Human Resources, Business Administration, or related field",
    requirements=[
        "Pursuing or recently completed a degree in Human Resources, Business Administration, or related field",
        "Strong communication and interpersonal skills",
        "Good organizational skills and attention to detail",
        "Ability to handle confidential information with professionalism",
        "Proficient in MS Office (Word, Excel, PowerPoint)",
    ],
    responsibilities=[
        "Assist in the recruitment process (sourcing, screening resumes, coordinating interviews)",
        "Support onboarding and induction processes for new hires",
        "Maintain and update employee records and HR databases",
        "Support in employee engagement activities and HR initiatives",
        "Help in monitoring attendance, leave management, and payroll coordination",
        "Coordinate with internal teams and vendors for HR-related requirements",
        "Provide administrative support to the HR team as needed",
    ],
    howToApply=f"Share your resume to aswathy@orestestech.com. For further contact: 8089671177. Official Infopark listing: {ORESTES_URL}",
    hiringNotes=(
        "Checked on infopark.in on 15 Dec 2026. The page shows no posted or closing date. "
        "An earlier listing of this role closed on 1 Dec 2026."
    ),
    description="HR Intern (6-month internship) at Orestes Technologies, Infopark Kochi.",
    officialLinks={"infoparkJob": ORESTES_URL},
)

NEW_JOBS = [pix(*r) for r in PIX_ROLES] + [thomsun, orestes]

# ---------- 3. Fill in existing records ----------
ENRICH = {
    "ipv-digiora-technologies-pvt-ltd-hr-intern-14090": {
        "workDetails": "We are looking for an HR Intern who can be a part of our HR team for our Kochi office.",
        "responsibilities": [
            "Be actively involved in the entire recruitment process from preparing job descriptions, posting ads interviewing candidates, managing the hiring process to onboarding and orientation",
            "Support the management of disciplinary and grievance issues",
            "Maintain employee records (attendance, employee documents, etc.)",
            "Monitor employee progress and stay abreast on company climate and culture, ensuring it stays positive and productive",
            "Promote a positive and open work environment where employees feel comfortable speaking up about issues",
            "Motivate and effectively educate and connect department managers and employees regarding all HR matters",
            "Manage employee leaves effectively",
            "Implement and manage various employee engagement programs",
            "Update reports to the management whenever necessary",
            "Actively take part in all activities in the organisation",
        ],
        "requirements": [
            "Highly literate in Microsoft Suite (especially Excel)",
            "Should be organised and systematic",
            "Excellent communication and negotiation skills",
            "Problem-solving and decision-making aptitude",
            "Honest, ethical, and dependable",
            "Positive, go-getter attitude",
            "A proven leader with strong interpersonal skills",
            "Expert stress management skills and ability to make important decisions under pressure",
            "Attentive listener; understanding, empathetic, and personable",
        ],
        "howToApply": "Send your resume to careers@digiora.com. Official Infopark listing: https://infopark.in/jobs/digiora-technologies-pvt-ltd/hr-intern-65",
        "hiringNotes": "Details checked on infopark.in on 15 Dec 2026 (https://infopark.in/jobs/digiora-technologies-pvt-ltd/hr-intern-65).",
    },
    "ipv-nestsoft-technomaster-pvt-ltd-internship-project-guidance-in-kochi-thrissur-calicut-tr-26941": {
        "workDetails": (
            "Internship opportunities and academic project guidance for B.Tech, MCA, MBA, B.Com, BCA, B.Sc, Diploma and other students. "
            "Nestsoft offers online and offline internships, practical training and academic project guidance across technical, "
            "commerce and management domains, with internship and project certificates. This is a training programme for students, "
            "not a salaried job — ask about any fees before you join."
        ),
        "qualification": "B.Tech | MCA | MBA | B.Com | BCA | B.Sc | Diploma & other students",
        "responsibilities": [
            "IT & Software Development: Python, PHP, Java, Data Science, AI/ML, Cybersecurity, SEO, Cloud Computing, Software Testing, UI/UX, Flutter, MERN Stack & more",
            "Engineering: IoT, Robotics, Embedded Systems & related technologies",
            "Commerce & Management: Accounting, Banking, HR, Sales, Content Writing, Digital Marketing, Public Relations, Event Management, Economics, Business Analytics & more",
            "Mini & major academic project guidance",
        ],
        "howToApply": "Email join@nestsoft.com or call +91 98954 90866. Official Infopark listing: https://infopark.in/jobs/nestsoft-technomaster-pvt-ltd/internship-project-guidance-in-kochi-thrissur-calicut-trivandrum",
        "hiringNotes": "Details checked on infopark.in on 15 Dec 2026. Online and offline internships, practical training and academic project guidance for students.",
    },
}


def field_line(key: str, value) -> str:
    if isinstance(value, list):
        body = "[]" if not value else "[" + ", ".join(json.dumps(x, ensure_ascii=False) for x in value) + "]"
    else:
        body = json.dumps(value, ensure_ascii=False)
    return f"    {key}: {body},"


def enrich(path: Path) -> int:
    text = path.read_text(encoding="utf-8")
    changed = 0
    for jid, fields in ENRICH.items():
        start = text.find(f'    id: "{jid}",')
        if start < 0:
            continue
        end = text.find("\n  }", start)
        block = text[start:end]
        lines = block.split("\n")
        for key, value in fields.items():
            idx = next((i for i, l in enumerate(lines) if l.startswith(f"    {key}: ")), None)
            if idx is None:
                lines.insert(len(lines), field_line(key, value))
            else:
                lines[idx] = field_line(key, value)
        new_block = "\n".join(lines)
        if new_block != block:
            text = text[:start] + new_block + text[end:]
            changed += 1
    path.write_text(text, encoding="utf-8")
    return changed


def insert(path: Path, needle: str, jobs: list[dict]) -> int:
    text = path.read_text(encoding="utf-8")
    fresh = [j for j in jobs if f'id: "{j["id"]}"' not in text]
    if not fresh:
        return 0
    assert needle in text, needle
    block = ",\n".join(exl.render(j) for j in fresh) + ",\n"
    path.write_text(text.replace(needle, needle + block, 1), encoding="utf-8")
    return len(fresh)


def main() -> None:
    for job in NEW_JOBS:
        errs = [i for i in validate_job(job, TODAY) if i["severity"] == "error"]
        if errs:
            raise SystemExit(f"{job['id']}: {errs}")
    n = insert(DATA, "var JOBS = [\n", NEW_JOBS)
    print(f"Added {n} jobs to jobs-data.js")
    if EXTRA.exists():
        m = insert(EXTRA, "INFOPARK_VERIFIED_JOBS = [\n", [thomsun, orestes])
        print(f"Added {m} jobs to infopark-jobs-data.js")
    for path in (DATA, EXTRA):
        if path.exists():
            print(f"Filled in {enrich(path)} existing records in {path.name}")


if __name__ == "__main__":
    main()
