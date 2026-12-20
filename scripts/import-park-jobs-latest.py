#!/usr/bin/env python3
"""Import latest open jobs from Infopark / Technopark / Cyberpark portals."""

from __future__ import annotations

import json
import re
import urllib.request
from datetime import date, datetime, timedelta
from html import unescape
from pathlib import Path
import time
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
UA = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}
TODAY = date(2026, 11, 30)  # bump when re-importing
INFOPARK_MIN_POSTED = "2026-10-13"  # portal still lists multi-year-old rows
NOTE = (
    "Job details can change after publishing. Always verify the opening on the "
    "employer's official channel before applying. InfoparkDaily is not a recruiter "
    "and never collects money for jobs. Never pay anyone for an application or interview."
)


def fetch(url: str, data: bytes | None = None) -> str:
    headers = dict(UA)
    if data is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"
        headers["X-Requested-With"] = "XMLHttpRequest"
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=45) as resp:
        return resp.read().decode("utf-8", "replace")


def fetch_json(url: str) -> list | dict:
    return json.loads(fetch(url))


def js_str(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:56].rstrip("-") or "job"


def infer_exp(title: str) -> tuple[str, str]:
    t = title.lower()
    intern = bool(re.search(r"\bintern(?:ship)?s?\b|\bapprentices?", t))
    fresh = intern or any(k in t for k in ["fresher", "trainee", "junior", "jr.", "graduate", "office boy"])
    senior = any(
        k in t
        for k in [
            "senior",
            "lead",
            "principal",
            "architect",
            "manager",
            "director",
            "vp",
            "vice president",
            "head ",
            "ceo",
        ]
    )
    if fresh and not senior:
        return "fresher", "Fresher / Trainee / Intern"
    if senior and not fresh:
        return "experienced", "Experienced"
    return "both", ""


def infer_tags(title: str) -> list[str]:
    t = title.lower()
    tags = []
    mapping = [
        ("IT", ["developer", "engineer", "software", ".net", "java", "python", "react", "flutter", "qa", "devops", "architect", "analyst"]),
        ("Marketing", ["marketing", "seo", "content", "ads", "brand"]),
        ("Sales", ["sales", "business development", "bd ", "lead generation"]),
        ("Design", ["design", " ui", "ux", "graphic", "video editor"]),
        ("HR", ["hr ", "human resource", "recruiter", "talent acquisition", "accountant"]),
    ]
    for tag, keys in mapping:
        if any(k in t for k in keys):
            tags.append(tag)
    return tags[:3] or ["IT"]


def parse_deadline(text: str) -> str:
    text = text.strip()
    for fmt in ("%d %b %Y", "%d %B %Y", "%d-%m-%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(text, fmt).date().isoformat()
        except ValueError:
            continue
    return (TODAY + timedelta(days=21)).isoformat()


GENERIC_INFOPARK_REQ = "Match experience and qualifications on the official Infopark job detail page"
EMAIL_RE = re.compile(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", re.I)
SKIP_EMAIL_RE = re.compile(r"(infopark\.in|example\.com|wixpress|sentry\.io|noreply|donotreply)", re.I)
GOOGLE_FORM_RE = re.compile(r"https://(?:docs\.google\.com/forms/[^\s\"'<>]+|forms\.gle/[^\s\"'<>]+)", re.I)
INFOPARK_APPLY_RE = re.compile(r"https://infopark\.in/company-jobs/details/(\d+)/(\d+)")


def strip_html(html: str) -> str:
    html = re.sub(r"(?is)<script[^>]*>.*?</script>", " ", html)
    html = re.sub(r"(?is)<style[^>]*>.*?</style>", " ", html)
    html = re.sub(r"<br\s*/?>", "\n", html, flags=re.I)
    html = re.sub(r"</(?:p|div|li|h[1-6]|tr)>", "\n", html, flags=re.I)
    html = re.sub(r"<[^>]+>", " ", html)
    text = unescape(html).replace("**", "")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    return text.strip()


def clean_lines(text: str) -> list[str]:
    return [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]


def bullets_from(text: str) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for line in clean_lines(text):
        m = re.match(r"^(?:[\*\-•]+)\s+(.*)$", line)
        item = (m.group(1) if m else "").strip(" .")
        if not item:
            continue
        if len(item) < 12 or len(item) > 320:
            continue
        if re.match(r"^(key responsibilities|responsibilities|requirements|benefits|how to apply)\b", item, re.I):
            continue
        key = item.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(item)
        if len(out) >= 18:
            break
    return out


def section_after(text: str, heading: str, stops: list[str]) -> str:
    m = re.search(rf"(?:^|\n)\s*{heading}\s*:?\s*(?:\n|$)", text, re.I)
    if not m:
        return ""
    rest = text[m.end() :]
    ends = [s.start() for s in (re.search(rf"(?:^|\n)\s*{stop}\s*:?\s*(?:\n|$)", rest, re.I) for stop in stops) if s]
    return rest[: min(ends)].strip() if ends else rest.strip()


def pick_emails(*chunks: str) -> list[str]:
    found: list[str] = []
    seen: set[str] = set()
    for chunk in chunks:
        for email in EMAIL_RE.findall(chunk or ""):
            email = email.strip(".,;:()[]<>").lower()
            if SKIP_EMAIL_RE.search(email) or email in seen:
                continue
            seen.add(email)
            found.append(email)
    return found


def pick_phone(*chunks: str) -> str:
    for chunk in chunks:
        for m in re.finditer(
            r"(?:\+91[\s\-.]*)?([6-9](?:\d[\s\-.]*){9})",
            chunk or "",
        ):
            digits = re.sub(r"\D", "", m.group(1))
            if len(digits) == 10:
                return f"+91 {digits[:5]} {digits[5:]}"
    return ""


def format_phone_display(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if len(digits) == 10:
        return f"+91 {digits[:5]} {digits[5:]}"
    return raw.strip()


def infer_exp_from_text(title: str, body: str) -> tuple[str, str]:
    exp, exp_range = infer_exp(title)
    blob = f"{title}\n{body}"
    year_re = re.compile(
        r"(\d+\s*(?:\+|plus)?(?:\s*(?:to|-|–)\s*\d+)?)\s*\+?\s*years?",
        re.I,
    )
    m = None
    for candidate in year_re.finditer(blob):
        pre = blob[max(0, candidate.start() - 48) : candidate.start()].lower()
        post = blob[candidate.end() : candidate.end() + 24].lower()
        company_age = bool(re.search(r"(more than|over)\s*$", pre)) and (
            "experience" not in post or "delivery" in post
        )
        if company_age:
            continue
        m = candidate
        break
    if m and exp != "fresher":
        token = re.sub(r"\s+", " ", m.group(1)).strip().replace("plus", "+")
        window = blob[max(0, m.start() - 80) : m.end() + 40].lower()
        if re.search(r"fresher", window) and re.search(r"up to|upto", window):
            exp = "both"
            exp_range = f"Freshers to {token} years"
        else:
            exp_range = f"{token} years".replace("years years", "years")
            if exp == "both":
                exp = "experienced"
    return exp, exp_range


def parse_infopark_detail(html: str) -> dict:
    logo = ""
    logo_m = re.search(r'<div class="logo-con">\s*<img src="([^"]+)"', html, re.I)
    if logo_m:
        logo = logo_m.group(1).strip()

    company_phone = ""
    company_email = ""
    page_company = ""
    con_m = re.search(r'<div class="con">([\s\S]*?)</div>', html)
    if con_m:
        h4 = re.search(r"<h4>([^<]+)</h4>", con_m.group(1))
        if h4:
            page_company = unescape(h4.group(1)).strip()
        con_text = strip_html(con_m.group(1))
        company_emails = pick_emails(con_text)
        company_email = company_emails[0] if company_emails else ""
        span_phone = re.search(r"<span>(\+91[^<]+)</span>", con_m.group(1))
        if span_phone:
            company_phone = format_phone_display(span_phone.group(1))
        elif not company_phone:
            company_phone = pick_phone(con_text)

    body_m = re.search(r'<div class="comp-job-deatiil">([\s\S]*?)</div>\s*</div>', html)
    body = strip_html(body_m.group(1) if body_m else "")
    apply_sec = section_after(
        body,
        r"how\s+to\s+apply",
        [r"if this opportunity", r"about infopark", r"disclaimer"],
    )
    req_sec = section_after(
        body,
        r"requirements",
        [r"benefits", r"how\s+to\s+apply", r"if this opportunity"],
    )
    ben_sec = section_after(
        body,
        r"benefits",
        [r"how\s+to\s+apply", r"if this opportunity"],
    )
    resp_sec = section_after(
        body,
        r"(?:key\s+)?responsibilities",
        [r"requirements", r"benefits", r"how\s+to\s+apply"],
    )
    intro_m = re.split(
        r"(?:^|\n)\s*(?:key\s+)?responsibilities\s*:?\s*(?:\n|$)|(?:^|\n)\s*requirements\s*:?\s*(?:\n|$)|(?:^|\n)\s*benefits\s*:?\s*(?:\n|$)|(?:^|\n)\s*how\s+to\s+apply\s*:?\s*(?:\n|$)",
        body,
        maxsplit=1,
        flags=re.I,
    )
    intro = (intro_m[0] if intro_m else body).strip()
    intro = re.sub(r"^\s*[^\n]{3,80}\n+", "", intro, count=1).strip()
    intro = re.sub(r"\n{2,}", "\n\n", intro).strip()
    if len(intro) > 2200:
        cut = intro[:2200]
        intro = (cut.rsplit("\n\n", 1)[0] if "\n\n" in cut else cut.rsplit(" ", 1)[0]).strip()

    apply_emails = pick_emails(apply_sec, body)
    apply_email = ""
    if apply_emails:
        ranked = sorted(apply_emails, key=lambda e: (0 if re.search(r"recruit|career|hr|jobs|apply", e) else 1, e))
        apply_email = ranked[0]
    apply_phone = pick_phone(apply_sec) or company_phone
    subject_m = re.search(r"subject(?:\s*line)?\s*:\s*(.+)", apply_sec or body, re.I)
    subject = re.sub(r"\s+", " ", subject_m.group(1)).strip(" .") if subject_m else ""
    form = ""
    form_m = GOOGLE_FORM_RE.search(html) or GOOGLE_FORM_RE.search(body)
    if form_m:
        form = form_m.group(0).rstrip(").,;")

    reqs = bullets_from(req_sec)
    bens = bullets_from(ben_sec)
    resps = bullets_from(resp_sec)
    if not resps:
        resps = bullets_from(section_after(body, r"key responsibilities", [r"requirements", r"benefits"]))

    first_para = next((p.strip() for p in re.split(r"\n\s*\n", intro) if len(p.strip()) > 40), intro)

    how_parts = []
    if apply_email:
        bit = f"Email your updated resume to {apply_email}"
        if subject:
            bit += f' with subject "{subject}"'
        how_parts.append(bit + ".")
    if apply_phone:
        how_parts.append(f"Call or WhatsApp {apply_phone}.")
    if form:
        how_parts.append(f"Register on the Google Form listed by the company: {form}")
    if not how_parts:
        how_parts.append("Follow the apply instructions on the official Infopark job listing.")

    return {
        "logo": logo,
        "pageCompany": page_company,
        "email": apply_email,
        "phone": apply_phone,
        "companyEmail": company_email,
        "emailSubject": subject,
        "googleForm": form,
        "requirements": reqs,
        "benefits": bens,
        "responsibilities": resps,
        "intro": intro,
        "firstPara": first_para,
        "howToApply": " ".join(how_parts),
    }


def company_tokens(name: str) -> list[str]:
    s = re.sub(r"[^a-z0-9]+", " ", (name or "").lower())
    drop = {"pvt", "p", "ltd", "limited", "private", "the", "and", "of", "inc", "llp", "opc"}
    return [w for w in s.split() if w not in drop and len(w) > 1]


def companies_match(listed: str, page: str) -> bool:
    a, b = company_tokens(listed), company_tokens(page)
    if not a or not b:
        return False
    if a[0] == b[0]:
        return True
    shared = set(a) & set(b)
    return bool(shared) and (a[0] in b or b[0] in a)


def apply_infopark_detail(job: dict, html: str, listing_url: str) -> dict | None:
    url_m = INFOPARK_APPLY_RE.search(listing_url)
    suffix = str(job.get("id") or "").rsplit("-", 1)[-1]
    if not url_m or url_m.group(2) != suffix:
        return None
    detail = parse_infopark_detail(html)
    title = (job.get("roles") or ["Open role"])[0]
    company = job.get("company") or "Company"
    page_company = detail.get("pageCompany") or ""
    if not page_company:
        print(f"    skip no company name on Infopark page {suffix}", flush=True)
        return None
    if not companies_match(company, page_company):
        print(f"    skip company mismatch: listed={company!r} page={page_company!r}", flush=True)
        return None
    exp, exp_range = infer_exp_from_text(title, f"{detail['intro']}\n{detail['howToApply']}")
    job["experience"] = exp
    job["experienceRange"] = exp_range
    job["experienceYears"] = exp_range
    if detail["logo"] and not job.get("logo"):
        job["logo"] = detail["logo"]
    if detail["email"]:
        job["email"] = detail["email"]
        subject = detail["emailSubject"] or title
        job["applyLink"] = f"mailto:{detail['email']}?subject={quote(subject)}"
        if detail["emailSubject"]:
            job["emailSubject"] = detail["emailSubject"]
        else:
            job.pop("emailSubject", None)
    if detail["phone"]:
        job["phone"] = detail["phone"]
    if detail["intro"]:
        job["workDetails"] = detail["intro"]
    if detail["firstPara"]:
        job["description"] = detail["firstPara"]
    if detail["requirements"]:
        job["requirements"] = detail["requirements"]
    if detail["responsibilities"]:
        job["responsibilities"] = detail["responsibilities"]
    if detail["benefits"]:
        job["benefits"] = detail["benefits"]
    job["howToApply"] = f"{detail['howToApply']} Official Infopark listing: {listing_url}"
    job["companyDetails"] = f"{company} — listed on the official Infopark jobs portal."
    job["officialLinks"] = {"infoparkJob": listing_url}
    return job


def find_job_span(text: str, jid: str) -> tuple[int, int] | None:
    needle = f'    id: "{jid}"'
    i = text.find(needle)
    if i < 0:
        return None
    # Opening brace is the `{` on its own line immediately above `id:`
    line_start = text.rfind("\n", 0, i)
    brace_line_end = line_start
    brace_line_start = text.rfind("\n", 0, brace_line_end) + 1 if brace_line_end > 0 else 0
    brace_line = text[brace_line_start:brace_line_end]
    if brace_line.strip() != "{":
        start = text.rfind("{", 0, i)
        if start < 0:
            return None
    else:
        start = brace_line_start
    depth = 0
    in_str = False
    esc = False
    for j in range(start, len(text)):
        ch = text[j]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                end = j + 1
                if end < len(text) and text[end] == ",":
                    end += 1
                return start, end
    return None


def extract_js_string(block: str, key: str) -> str:
    m = re.search(rf'    {re.escape(key)}: ("(?:\\.|[^"\\])*")', block)
    if not m:
        return ""
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError:
        return ""


def extract_js_bool(block: str, key: str) -> bool:
    m = re.search(rf"    {re.escape(key)}: (true|false)", block)
    return bool(m and m.group(1) == "true")


def extract_js_list(block: str, key: str) -> list[str]:
    m = re.search(rf"    {re.escape(key)}: (\[.*?\])", block, re.S)
    if not m:
        return []
    try:
        data = json.loads(m.group(1))
        return [str(x) for x in data] if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def job_from_block(block: str) -> dict:
    roles = extract_js_list(block, "roles")
    return {
        "id": extract_js_string(block, "id"),
        "company": extract_js_string(block, "company"),
        "logo": extract_js_string(block, "logo"),
        "companyBlurb": extract_js_string(block, "companyBlurb"),
        "location": extract_js_string(block, "location") or "Infopark, Kochi",
        "roles": roles or ["Open role"],
        "experience": extract_js_string(block, "experience") or "both",
        "experienceRange": extract_js_string(block, "experienceRange") or "As per official posting",
        "employmentType": extract_js_string(block, "employmentType") or "Full-time",
        "applyLink": extract_js_string(block, "applyLink"),
        "applyDeadline": extract_js_string(block, "applyDeadline"),
        "postedDate": extract_js_string(block, "postedDate"),
        "source": extract_js_string(block, "source") or "Infopark",
        "verified": extract_js_bool(block, "verified"),
        "infoparkVerified": True,
        "verificationNote": NOTE,
        "tags": extract_js_list(block, "tags") or infer_tags(roles[0] if roles else ""),
        "isWalkIn": extract_js_bool(block, "isWalkIn"),
        "walkInDate": extract_js_string(block, "walkInDate"),
        "email": extract_js_string(block, "email"),
        "phone": extract_js_string(block, "phone"),
        "website": extract_js_string(block, "website"),
        "address": extract_js_string(block, "address") or "Infopark, Kochi, Kerala",
        "industry": extract_js_string(block, "industry") or "Infopark company",
        "companyDetails": extract_js_string(block, "companyDetails"),
        "workDetails": extract_js_string(block, "workDetails"),
        "workStatus": extract_js_string(block, "workStatus") or "Full-time",
        "workMode": extract_js_string(block, "workMode") or "On-site · Infopark Kochi",
        "experienceYears": extract_js_string(block, "experienceYears"),
        "skills": extract_js_list(block, "skills"),
        "requirements": extract_js_list(block, "requirements"),
        "responsibilities": extract_js_list(block, "responsibilities"),
        "benefits": extract_js_list(block, "benefits"),
        "howToApply": extract_js_string(block, "howToApply"),
        "hiringNotes": extract_js_string(block, "hiringNotes"),
        "description": extract_js_string(block, "description"),
        "startingDate": extract_js_string(block, "startingDate"),
        "alertBucket": extract_js_string(block, "alertBucket") or "upcoming",
    }


def replace_job(path: Path, job: dict) -> bool:
    text = path.read_text(encoding="utf-8")
    span = find_job_span(text, job["id"])
    if not span:
        return False
    start, end = span
    rendered = render_job(job)
    trailing = "," if text[end - 1] == "," or (end < len(text) and text[start:end].rstrip().endswith(",")) else ""
    # find_job_span includes the comma after } when present
    original = text[start:end]
    has_comma = original.rstrip().endswith(",")
    replacement = rendered + ("," if has_comma else "")
    path.write_text(text[:start] + replacement + text[end:], encoding="utf-8")
    return True


def render_job(job: dict) -> str:
    lines = ["  {"]
    order = [
        "id",
        "company",
        "logo",
        "companyBlurb",
        "location",
        "roles",
        "experience",
        "experienceRange",
        "employmentType",
        "applyLink",
        "applyDeadline",
        "postedDate",
        "source",
        "verified",
        "infoparkVerified",
        "technoparkVerified",
        "cyberparkVerified",
        "verificationNote",
        "tags",
        "isWalkIn",
        "walkInDate",
        "email",
        "phone",
        "website",
        "address",
        "industry",
        "companyDetails",
        "workDetails",
        "workStatus",
        "workMode",
        "experienceYears",
        "skills",
        "requirements",
        "responsibilities",
        "benefits",
        "howToApply",
        "hiringNotes",
        "description",
        "startingDate",
        "alertBucket",
        "emailSubject",
        "officialLinks",
    ]
    order += [k for k in job if k not in order]
    for key in order:
        if key not in job:
            continue
        val = job[key]
        if key == "emailSubject" and not val:
            continue
        if isinstance(val, str):
            lines.append(f"    {key}: {js_str(val)},")
        elif isinstance(val, bool):
            lines.append(f"    {key}: {'true' if val else 'false'},")
        elif isinstance(val, list):
            if not val:
                lines.append(f"    {key}: [],")
            elif all(isinstance(x, str) for x in val):
                inner = ", ".join(js_str(x) for x in val)
                lines.append(f"    {key}: [{inner}],")
            else:
                lines.append(f"    {key}: {json.dumps(val)},")
        else:
            lines.append(f"    {key}: {json.dumps(val)},")
    lines.append("  }")
    return "\n".join(lines)


def insert_jobs(path: Path, array_name: str, jobs: list[dict]) -> int:
    text = path.read_text(encoding="utf-8")
    keep = []
    for job in jobs:
        jid = job["id"]
        if f'id: "{jid}"' in text:
            continue
        keep.append(job)
    if not keep:
        print(f"  no new jobs for {path.name}")
        return 0
    insert = ",\n".join(render_job(j) for j in keep) + ",\n"
    needle = f"var {array_name} = [\n"
    if needle not in text:
        raise SystemExit(f"Array start not found: {array_name} in {path}")
    text = text.replace(needle, needle + insert, 1)
    text = re.sub(
        r"Checked against .* on \d{4}-\d{2}-\d{2}",
        f"Checked against official portal on {TODAY.isoformat()}",
        text,
        count=1,
    )
    text = re.sub(
        r"Last verified: \d{4}-\d{2}-\d{2}",
        f"Last verified: {TODAY.isoformat()}",
        text,
        count=1,
    )
    text = re.sub(
        r"Checked \d{4}-\d{2}-\d{2}\.",
        f"Checked {TODAY.isoformat()}.",
        text,
        count=1,
    )
    path.write_text(text, encoding="utf-8")
    print(f"  +{len(keep)} → {path.name}")
    return len(keep)


# ---------- Infopark ----------
# Live scrape from https://infopark.in/companies-job (new rows since last import).
INFOPARK_ROW_RE = re.compile(
    r'<tr>\s*<td class="head">([^<]+)</td>\s*<td class="head">([^<]+)</td>\s*'
    r'<td class="date">([^<]+)</td>\s*<td>([^<]+)</td>\s*<td class="btn-sec">\s*'
    r'<a href="https://infopark.in/company-jobs/details/(\d+)/(\d+)"',
    re.I,
)
# Since Dec 2026 the listing is a grid of cards; the old portal id survives in a commented-out link.
INFOPARK_CARD_META: dict[str, dict] = {}


def infopark_card_rows(html: str) -> list[tuple[str, str, str, str, str, str]]:
    rows = []
    for card in html.split('<div class="company-area job-area">')[1:]:
        ids = re.search(r"company-jobs/details/(\d+)/(\d+)", card)
        title = re.search(r'<p class="comp-name[^"]*" title="([^"]*)"', card)
        company = re.search(r'<p class="job-comp-name[^"]*" title="([^"]*)"', card)
        if not (ids and title and company):
            continue
        dates = dict(re.findall(r"(Created|End) Date:\s*([0-9]{1,2}-[A-Za-z]{3}-[0-9]{4})", card))
        spans = [re.sub(r"\s+", " ", unescape(x)).strip() for x in re.findall(r"<li[^>]*>.*?<span[^>]*>(.*?)</span>", card, re.S)]
        new_url = re.search(r'href="(https://infopark\.in/jobs/[^"]+)"', card)
        logo = re.search(r'<div class="job-comp-logo">\s*<img src="([^"]+)"', card)
        cid, jid = ids.groups()
        INFOPARK_CARD_META[jid] = {
            "location": spans[0] if spans else "",
            "experience": spans[1] if len(spans) > 1 and spans[1].lower() != "not specified" else "",
            "mode": spans[2] if len(spans) > 2 and spans[2].lower() != "not specified" else "",
            "url": new_url.group(1) if new_url else "",
            "logo": logo.group(1) if logo else "",
        }
        rows.append((
            dates.get("Created", "").replace("-", " "),
            unescape(title.group(1)),
            unescape(company.group(1)),
            dates.get("End", "").replace("-", " "),
            cid,
            jid,
        ))
    return rows


def infopark_max_pages() -> int:
    html = fetch("https://infopark.in/companies-job")
    pages = [int(p) for p in re.findall(r"companies-job\?page=(\d+)", html)]
    return max(pages) if pages else 1


def existing_infopark_job_ids() -> set[str]:
    ids: set[str] = set()
    for path in (ROOT / "data" / "jobs-data.js", ROOT / "data" / "infopark-jobs-data.js"):
        if not path.exists():
            continue
        ids.update(re.findall(r"company-jobs/details/\d+/(\d+)", path.read_text(encoding="utf-8")))
    return ids


def scrape_infopark_rows(pages: int | None = None) -> list[tuple[str, str, str, str, str, str]]:
    rows: list[tuple[str, str, str, str, str, str]] = []
    seen: set[str] = set()
    total_pages = pages or infopark_max_pages()
    for page in range(1, total_pages + 1):
        url = "https://infopark.in/companies-job" if page == 1 else f"https://infopark.in/companies-job?page={page}"
        html = fetch(url)
        found = INFOPARK_ROW_RE.findall(html) or infopark_card_rows(html)
        if not found and page > 1:
            break
        for posted, title, company, deadline, company_id, job_id in found:
            if job_id in seen:
                continue
            seen.add(job_id)
            rows.append(
                (
                    company_id,
                    job_id,
                    unescape(title).strip(),
                    unescape(company).strip(),
                    posted.strip(),
                    deadline.strip(),
                )
            )
        time.sleep(0.1)
    return rows


INFOPARK_HEAD_RESP = re.compile(r"respons|duties|what you.ll do|role|key result|day to day", re.I)


def parse_infopark_new_detail(html: str) -> dict:
    """Read the infopark.in/jobs/<company>/<slug> page (Dec 2026 layout)."""
    m = re.search(r'<div class="job-description">(.*?)<div class="line">', html, re.S)
    raw = m.group(1) if m else ""
    # Some pages repeat the whole description as escaped HTML text; drop those paragraphs.
    raw = re.sub(r"(?is)<p>(?:(?!</p>).)*?&lt;(?:(?!</p>).)*?</p>", " ", raw)
    raw = re.sub(r"<li[^>]*>", "\n• ", raw, flags=re.I)
    text = strip_html(raw)
    prose, resp, reqs = [], [], []
    heading = ""
    for line in clean_lines(text):
        if not line:
            continue
        bullet = re.match(r"^(?:[•\*\-–]+|\d+[.)])\s*(.+)$", line)
        if bullet:
            item = bullet.group(1).strip(" .")
            if 3 <= len(item) <= 400:
                (resp if INFOPARK_HEAD_RESP.search(heading) else reqs).append(item)
            continue
        if len(line) <= 60 and (line.endswith(":") or line.isupper() or re.match(r"^(about|key|required|requirements|responsibilit|qualification|skills|eligibility|what|why|benefits|good to have|preferred|education)", line, re.I)):
            heading = line
            continue
        prose.append(line)
    work = re.sub(r"\s+", " ", " ".join(prose)).strip()
    if len(work) > 1500:
        work = work[:1500].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    mail = re.search(r'class="j-info[^"]*".*?mailto:([^"?]+)', html, re.S)
    email = mail.group(1).strip() if mail else ""
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[A-Za-z]{2,}", email) or re.search(r"do\.?not|noreply|no-reply", email, re.I):
        email = ""
    if not email:
        found = [e for e in pick_emails(text) if not SKIP_EMAIL_RE.search(e)]
        email = found[0] if found else ""
    form = GOOGLE_FORM_RE.search(html)
    # A company careers link inside the description ("apply through https://…")
    links = [u for u in re.findall(r'href="(https?://[^"]+)"', raw) if "infopark.in" not in u]
    if not links and re.search(r"apply|submit your cv", text, re.I):
        links = [u for u in re.findall(r"https?://[^\s<>\"']+", raw) if "infopark.in" not in u]
    return {
        "careersLink": links[0].rstrip(".,)") if links else "",
        "work": work,
        "responsibilities": resp[:14],
        "requirements": reqs[:14],
        "email": email,
        "phone": pick_phone(text),
        "googleForm": form.group(0) if form else "",
        "text": text,
    }


def fill_from_new_detail(job: dict, html: str, title: str) -> bool:
    d = parse_infopark_new_detail(html)
    if not (d["work"] or d["responsibilities"] or d["requirements"]):
        return False
    meta = INFOPARK_CARD_META.get(job["hiringNotes"].split("job id ")[-1].split(".")[0].strip(), {})
    if d["work"]:
        job["workDetails"] = d["work"]
        job["description"] = d["work"][:280].rsplit(" ", 1)[0] + ("…" if len(d["work"]) > 280 else "")
    job["responsibilities"] = d["responsibilities"]
    job["requirements"] = d["requirements"]
    exp, exp_range = infer_exp_from_text(title, (meta.get("experience") or "") + "\n" + d["text"])
    if meta.get("experience") and len(meta["experience"]) <= 30:
        exp_range = meta["experience"]
        if re.search(r"fresher|^0", exp_range, re.I) and exp == "experienced":
            exp = "both"
    if exp_range and len(exp_range) > 40:
        exp_range = ""
    job["experience"], job["experienceRange"], job["experienceYears"] = exp, exp_range, exp_range
    link = job["officialLinks"]["infoparkJob"]
    page = meta.get("url") or link
    if d["email"]:
        job["email"] = d["email"]
        job["applyLink"] = f"mailto:{d['email']}?subject={quote(title)}"
    if d["careersLink"] and not d["email"]:
        job["applyLink"] = d["careersLink"]
    if d["googleForm"]:
        job["applyLink"] = d["googleForm"]
    if d["phone"]:
        job["phone"] = format_phone_display(d["phone"])
    how = []
    if d["googleForm"]:
        how.append(f"Apply through the Google Form: {d['googleForm']}.")
    if d["careersLink"] and not d["email"]:
        how.append(f"Apply on the company's careers page: {d['careersLink']}.")
    if d["email"]:
        how.append(f"Email your updated resume to {d['email']}.")
    how.append(f"Official Infopark listing: {page} (portal id {link.rsplit('/', 1)[-1]}).")
    job["howToApply"] = " ".join(how)
    return True


def build_infopark() -> list[dict]:
    out = []
    known = existing_infopark_job_ids()
    rows = scrape_infopark_rows()
    print(f"  Infopark portal: {len(rows)} listings · {len(known)} already in DB", flush=True)
    for company_id, job_id, title, company, posted, deadline in rows:
        if job_id in known:
            continue
        exp, exp_range = infer_exp(title)
        link = f"https://infopark.in/company-jobs/details/{company_id}/{job_id}"
        posted_iso = parse_deadline(posted)
        deadline_iso = parse_deadline(deadline)
        # Portal still lists a few multi-year-old rows. Import the current batch only.
        if posted_iso < INFOPARK_MIN_POSTED:
            continue
        if deadline_iso < TODAY.isoformat():
            continue
        jid = f"ipv-{slugify(company)}-{slugify(title)}-{job_id}"
        walk = bool(re.search(r"walk[\s-]?in", title.lower()))
        job = {
                "id": jid,
                "company": company,
                "logo": "",
                "companyBlurb": f"{company} · {title} · Infopark portal · Apply by {deadline}",
                "location": "Infopark, Kochi",
                "roles": [title],
                "experience": exp,
                "experienceRange": exp_range,
                "employmentType": "Internship" if re.search(r"\bintern(?:ship)?s?\b|\bapprentices?", title.lower()) else "Full-time",
                "applyLink": link,
                "applyDeadline": deadline_iso,
                "postedDate": posted_iso,
                "source": "Infopark",
                "verified": True,
                "infoparkVerified": True,
                "verificationNote": NOTE,
                "tags": infer_tags(title),
                "isWalkIn": walk,
                "walkInDate": "",
                "email": "",
                "phone": "",
                "website": "",
                "address": "Infopark, Kochi, Kerala",
                "industry": "Infopark company",
                "companyDetails": f"{company} — listed on the official Infopark jobs portal.",
                "workDetails": f"Official Infopark listing for {title}. Verify details on the company / Infopark page before applying.",
                "workStatus": "Full-time",
                "workMode": "On-site · Infopark Kochi",
                "experienceYears": exp_range,
                "skills": [],
                "requirements": [],
                "responsibilities": [],
                "benefits": [],
                "howToApply": f"Apply via official Infopark listing: {link}",
                "hiringNotes": f"Imported from infopark.in on {TODAY.isoformat()} · job id {job_id}. Re-check with the employer before applying.",
                "description": f"{title} at {company} — listed on Infopark jobs portal.",
                "startingDate": "",
                "alertBucket": "upcoming",
                "officialLinks": {"infoparkJob": link},
            }
        meta = INFOPARK_CARD_META.get(job_id) or {}
        if meta.get("location") and meta["location"].lower() != "not specified":
            job["location"] = meta["location"]
            job["address"] = meta["location"] + ", Kerala"
            job["workMode"] = "On-site · " + meta["location"]
        if meta.get("mode"):
            job["workMode"] = meta["mode"]
        if meta.get("logo"):
            job["logo"] = meta["logo"]
        try:
            html = fetch(link)
            filled = apply_infopark_detail(job, html, link)
            if not filled or not (job.get("requirements") or job.get("responsibilities")):
                filled = fill_from_new_detail(job, html, title) or filled
            if not filled:
                print(f"  kept placeholder {job_id} (page did not match)")
            time.sleep(0.2)
        except Exception as exc:
            print(f"  detail fetch failed {job_id}: {exc}")
        out.append(job)
    return out


def existing_technopark_job_ids() -> set[str]:
    ids: set[str] = set()
    for path in (ROOT / "data" / "jobs-data.js", ROOT / "data" / "technopark-jobs-data.js"):
        if not path.exists():
            continue
        ids.update(re.findall(r"job-details/(\d+)\?", path.read_text(encoding="utf-8")))
    return ids


def fetch_technopark_rows() -> list[dict]:
    rows: list[dict] = []
    last_page = 1
    for page in range(1, 50):
        data = json.loads(fetch(f"https://technopark.in/api/paginated-jobs?page={page}&search=&type="))
        batch = data.get("data") or []
        if not batch:
            break
        rows.extend(batch)
        last_page = int(data.get("last_page") or page)
        if page >= last_page:
            break
        time.sleep(0.1)
    return rows


def build_technopark() -> list[dict]:
    known = existing_technopark_job_ids()
    rows = fetch_technopark_rows()
    print(f"  Technopark portal: {len(rows)} listings · {len(known)} already in DB", flush=True)
    out = []
    for j in rows:
        posted = (j.get("posted_date") or "")[:10]
        closing = (j.get("closing_date") or "")[:10]
        try:
            c = datetime.strptime(closing, "%Y-%m-%d").date() if closing else None
        except ValueError:
            continue
        if c and c < TODAY:
            continue
        if posted < "2026-10-13":
            continue
        tid = str(j["id"])
        if tid in known:
            continue
        company = ((j.get("company") or {}).get("company")) or "Technopark company"
        title = j.get("job_title") or "Open role"
        exp, exp_range = infer_exp(title)
        link = f"https://technopark.in/job-details/{tid}?job={quote(title)}"
        walk = bool(j.get("is_walk_in"))
        walk_date = ""
        walk_time = ""
        if walk and j.get("walk_in_start_date"):
            walk_date = str(j["walk_in_start_date"])[:10]
        if walk:
            start_t = str(j.get("walk_in_start_time") or "")[:5]
            end_t = str(j.get("walk_in_end_time") or "")[:5]
            if start_t and end_t:
                walk_time = f"{start_t} – {end_t}"
            elif start_t:
                walk_time = start_t
        logo_path = (j.get("company") or {}).get("logo") or ""
        if logo_path.startswith("/"):
            logo = f"https://technopark.in{logo_path}"
        elif logo_path:
            logo = logo_path
        else:
            logo = ""
        out.append(
            {
                "id": f"tpv-{slugify(company)}-{slugify(title)}-{tid}",
                "company": company,
                "logo": logo,
                "companyBlurb": f"{company} · {title} · Technopark" + (f" · closes {closing}" if closing else ""),
                "location": "Technopark, Trivandrum",
                "roles": [title],
                "experience": exp,
                "experienceRange": exp_range,
                "employmentType": "Internship" if re.search(r"\bintern(?:ship)?s?\b|\btrainees?\b|\bapprentices?", title.lower()) else "Full-time",
                "applyLink": link,
                "applyDeadline": closing,
                "postedDate": posted or TODAY.isoformat(),
                "source": "Technopark",
                "verified": True,
                "technoparkVerified": True,
                "verificationNote": NOTE,
                "tags": infer_tags(title),
                "isWalkIn": walk,
                "walkInDate": walk_date,
                "walkinTime": walk_time,
                "email": "",
                "phone": "",
                "website": "https://technopark.in/job-search",
                "address": "Technopark, Trivandrum, Kerala",
                "industry": "Technopark company",
                "companyDetails": f"{company} — verified from official Technopark Jobs portal.",
                "workDetails": f"Official Technopark listing for {title}. Confirm closing date on technopark.in before applying.",
                "workStatus": "Full-time",
                "workMode": "On-site · Technopark",
                "experienceYears": exp_range,
                "skills": [],
                "requirements": [],
                "responsibilities": [],
                "benefits": [],
                "howToApply": f"Apply via official Technopark listing: {link}",
                "hiringNotes": f"Verified {tid} · Imported {TODAY.isoformat()}. Re-check with the employer before applying.",
                "description": f"{title} at {company} — Technopark official portal.",
                "startingDate": "",
                "officialLinks": {"technoparkJob": link},
            }
        )
    return out


def existing_cyberpark_post_ids() -> set[str]:
    ids: set[str] = set()
    for path in (ROOT / "data" / "jobs-data.js", ROOT / "data" / "cyberpark-jobs-data.js"):
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        ids.update(re.findall(r"Imported from cyberparks\.in on [^·]+ · post (\d+)", text))
        ids.update(re.findall(r"cyberparks\.in/wp-json/wp/v2/job-listings/(\d+)", text))
        ids.update(re.findall(r'id: "cpv-[^"]+-(\d+)"', text))
    return ids


def clean_cyberpark_html(raw: str) -> str:
    raw = re.sub(r"<li[^>]*>", "\n• ", raw, flags=re.I)
    text = strip_html(raw)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if len(text) > 1800:
        text = text[:1800].rsplit(" ", 1)[0].strip()
    return text


def cyberpark_bullet_items(raw: str) -> list[str]:
    raw = re.sub(r"<li[^>]*>", "\n• ", raw, flags=re.I)
    return bullets_from(strip_html(raw))[:10]


def build_cyberpark_kozhikode() -> list[dict]:
    """Import open listings from https://cyberparks.in/careers/ (WP Job Manager REST)."""
    known = existing_cyberpark_post_ids()
    rows: list[dict] = []
    for page in range(1, 6):
        batch = fetch_json(
            "https://cyberparks.in/wp-json/wp/v2/job-listings"
            f"?per_page=20&page={page}&orderby=date&order=desc"
        )
        if not batch:
            break
        rows.extend(batch)
        if len(batch) < 20:
            break
        time.sleep(0.1)
    print(
        f"  Cyberpark Kozhikode (cyberparks.in): {len(rows)} listings · {len(known)} ids in DB",
        flush=True,
    )
    out: list[dict] = []
    for row in rows:
        pid = str(row["id"])
        if pid in known:
            continue
        meta = row.get("meta") or {}
        if str(meta.get("_filled") or "0") == "1":
            continue
        title = unescape(re.sub(r"<[^>]+>", "", (row.get("title") or {}).get("rendered") or "")).strip()
        company = unescape(str(meta.get("_company_name") or "Cyberpark company")).strip()
        location = unescape(str(meta.get("_job_location") or "Cyberpark, Kozhikode")).strip()
        link = (row.get("link") or "").strip()
        application = unescape(str(meta.get("_application") or "")).strip()
        email = application if re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", application) else ""
        content = (row.get("content") or {}).get("rendered") or ""
        posted = (row.get("date") or TODAY.isoformat())[:10]
        exp, exp_range = infer_exp(title)
        intern = bool(re.search(r"\bintern", title, re.I))
        if intern:
            exp = "fresher"
            if not exp_range:
                exp_range = "Fresher / Trainee / Intern"
        bullets = cyberpark_bullet_items(content)
        details = clean_cyberpark_html(content) or f"Official Cyberpark listing for {title}."
        if email:
            apply_link = f"mailto:{email}?subject={quote(title)}"
            how = f"Email {email}. Official Cyberpark listing: {link}"
        elif application.startswith("http"):
            apply_link = application
            how = f"Apply: {application}. Official Cyberpark listing: {link}"
        else:
            apply_link = link
            how = f"Apply via official Cyberpark listing: {link}"
        out.append(
            {
                "id": f"cpv-{slugify(company)}-{slugify(title)}-{pid}",
                "company": company,
                "logo": "",
                "companyBlurb": f"{company} · {title} · Cyberpark Kozhikode",
                "location": location if location else "Cyberpark, Kozhikode",
                "roles": [title or "Open role"],
                "experience": exp,
                "experienceRange": exp_range,
                "employmentType": "Internship" if intern else "Full-time",
                "applyLink": apply_link,
                "applyDeadline": "Rolling",
                "postedDate": posted,
                "source": "Cyberpark",
                "verified": True,
                "cyberparkVerified": True,
                "verificationNote": NOTE,
                "tags": infer_tags(title),
                "isWalkIn": False,
                "walkInDate": "",
                "email": email,
                "phone": "",
                "website": "https://cyberparks.in/careers/",
                "address": "Cyberpark, Nellikkode, Kozhikode, Kerala",
                "industry": "Cyberpark company",
                "companyDetails": f"{company} — listed on official Cyberpark Kozhikode careers.",
                "workDetails": details,
                "workStatus": "Internship" if intern else "Full-time",
                "workMode": "On-site · Cyberpark Kozhikode",
                "experienceYears": exp_range,
                "skills": [],
                "requirements": bullets,
                "responsibilities": [],
                "benefits": [],
                "howToApply": how,
                "hiringNotes": (
                    f"Imported from cyberparks.in on {TODAY.isoformat()} · post {pid}. "
                    "Re-check with the employer before applying."
                ),
                "description": f"{title} at {company} — Cyberpark Kozhikode careers.",
                "startingDate": "",
                "alertBucket": "upcoming",
                "officialLinks": {"cyberparkJob": link},
            }
        )
    return out


def build_cyberpark_ul() -> list[dict]:
    """Import latest openings from https://www.ulcyberpark.com/jobs (UL CyberPark)."""
    row_re = re.compile(
        r"<tr>\s*<td>\s*<a[^>]*>\s*(.*?)\s*</a>\s*<br>\s*"
        r'<span[^>]*>\s*closing date:\s*([\d-]+)\s*</span>\s*</td>\s*'
        r'<td[^>]*>\s*<a[^>]*href="([^"]*)"[^>]*>\s*(.*?)\s*</a>\s*</td>\s*'
        r'<td[^>]*>\s*<a\s+href="https://www\.ulcyberpark\.com/jobs/job_vacancy\?job_id=(\d+)"',
        re.I | re.S,
    )
    seen: set[str] = set()
    rows: list[tuple[str, str, str, str, str]] = []
    for page in range(1, 6):
        url = "https://www.ulcyberpark.com/jobs" if page == 1 else f"https://www.ulcyberpark.com/jobs/index/{page}"
        html = fetch(url)
        for title_html, deadline, href, company_html, jid in row_re.findall(html):
            if jid in seen or int(jid) <= 1668:
                continue
            seen.add(jid)
            title = unescape(re.sub(r"<[^>]+>", "", title_html)).strip()
            company = unescape(re.sub(r"<[^>]+>", "", company_html)).strip()
            email = ""
            mail_m = re.search(r"(?:mailto:|http://)?([A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,})", href, re.I)
            if mail_m:
                email = mail_m.group(1).strip()
            rows.append((title, deadline, email, jid, company))

    out = []
    for title, deadline, email, jid, company in rows:
        detail_url = f"https://www.ulcyberpark.com/jobs/job_vacancy?job_id={jid}"
        logo = ""
        work_details = (
            f"Official UL CyberPark listing for {title}. "
            "Confirm details on ulcyberpark.com before applying."
        )
        try:
            detail = fetch(detail_url)
            time.sleep(0.15)
            mails = [m for m in pick_emails(detail) if "ulcyberpark.com" not in m]
            if mails:
                email = mails[0]
            img = re.search(r'<img class="img_lt"[^>]+src="([^"]+)"', detail, re.I)
            if img:
                logo = img.group(1)
            close_m = re.search(r"Closing date\s*:?\s*([\d-]+)", detail, re.I)
            if close_m:
                deadline = close_m.group(1)
            body = strip_html(detail)
            if title.lower() in body.lower():
                idx = body.lower().find(title.lower())
                snippet = body[idx : idx + 1200].strip()
                if len(snippet) > 80:
                    work_details = snippet
        except Exception as exc:
            print(f"  UL detail fetch failed {jid}: {exc}")

        company = company or "UL CyberPark company"
        exp, exp_range = infer_exp(title)
        deadline_iso = parse_deadline(deadline or "")
        apply_link = (
            f"mailto:{email}?subject={quote(title)}" if email else detail_url
        )
        how = (
            f"Email {email} or apply via UL CyberPark listing: {detail_url}"
            if email
            else f"Apply via official UL CyberPark listing: {detail_url}"
        )
        out.append(
            {
                "id": f"cpv-ul-{slugify(company)}-{slugify(title)}-{jid}",
                "company": company,
                "logo": logo,
                "companyBlurb": f"Official UL CyberPark listing · closes {deadline or 'see portal'}.",
                "location": "UL CyberPark / Cyberpark, Kozhikode",
                "roles": [title],
                "experience": exp,
                "experienceRange": exp_range,
                "employmentType": "Full-time",
                "applyLink": apply_link,
                "applyDeadline": deadline_iso,
                "postedDate": TODAY.isoformat(),
                "source": "UL CyberPark",
                "verified": True,
                "cyberparkVerified": True,
                "verificationNote": NOTE,
                "tags": infer_tags(title),
                "isWalkIn": False,
                "walkInDate": "",
                "email": email,
                "phone": "",
                "website": "https://www.ulcyberpark.com/jobs",
                "address": "Cyberpark, Nellikkode, Kozhikode, Kerala",
                "industry": "Cyberpark company",
                "companyDetails": f"{company} — verified from official UL CyberPark job board.",
                "workDetails": work_details,
                "workStatus": "Full-time",
                "workMode": "On-site · Cyberpark Kozhikode",
                "experienceYears": exp_range,
                "skills": [],
                "requirements": [
                    "Match experience on the official Cyberpark / employer listing",
                    "Updated resume as required by the company",
                    "Verify closing date before applying",
                ],
                "responsibilities": ["Deliver role outcomes as listed by the company"],
                "benefits": ["Official UL CyberPark careers listing", "Verified by InfoparkDaily"],
                "howToApply": how,
                "hiringNotes": (
                    f"Imported from ulcyberpark.com on {TODAY.isoformat()} · job_id {jid}. "
                    "Re-check with the employer before applying."
                ),
                "description": f"{title} at {company} — UL CyberPark official careers.",
                "startingDate": "",
                "alertBucket": "upcoming",
                "officialLinks": {"ulCyberParkJob": detail_url},
            }
        )
    return out


def build_cyberpark() -> list[dict]:
    return build_cyberpark_kozhikode() + build_cyberpark_ul()


def collect_safe_infopark_targets(text: str) -> list[tuple[str, str]]:
    """Only pair a job with an infopark.in URL whose job-id suffix matches our id."""
    targets: list[tuple[str, str]] = []
    seen: set[str] = set()

    def consider(jid: str, url: str) -> None:
        m = INFOPARK_APPLY_RE.search(url)
        if not m:
            return
        suffix = jid.rsplit("-", 1)[-1]
        if suffix != m.group(2) or jid in seen:
            return
        seen.add(jid)
        targets.append((jid, m.group(0)))

    for m in re.finditer(
        r'    id: "(ipv-[^"]+)"([\s\S]{0,4500}?)(?=\n    id: "|\n  \]\s*;|\Z)',
        text,
    ):
        jid = m.group(1)
        blob = m.group(0)
        generic = GENERIC_INFOPARK_REQ in blob
        email = extract_js_string(blob, "email")
        if email and not generic:
            continue
        url = extract_js_string(blob, "applyLink")
        if not INFOPARK_APPLY_RE.search(url):
            how = extract_js_string(blob, "howToApply")
            links = blob
            found = INFOPARK_APPLY_RE.search(how) or INFOPARK_APPLY_RE.search(links)
            url = found.group(0) if found else ""
        consider(jid, url)
    return targets


def audit_infopark_email_alignment(path: Path) -> list[str]:
    text = path.read_text(encoding="utf-8")
    bad: list[str] = []
    for m in re.finditer(r'    id: "(ipv-[^"]+)"', text):
        jid = m.group(1)
        span = find_job_span(text, jid)
        if not span:
            continue
        block = text[span[0] : span[1]]
        um = INFOPARK_APPLY_RE.search(block)
        if not um:
            continue
        suffix = jid.rsplit("-", 1)[-1]
        if not suffix.isdigit():
            continue
        if um.group(2) != suffix:
            bad.append(f"{jid} points at infopark job {um.group(2)}")
    return bad


def enrich_placeholder_infopark_jobs(limit: int | None = None) -> int:
    """Fill email / phone / real JD from infopark.in. Never attach another company's contacts."""
    paths = [
        ROOT / "data" / "jobs-data.js",
        ROOT / "data" / "infopark-jobs-data.js",
    ]
    jobs_path = paths[0]
    text = jobs_path.read_text(encoding="utf-8")
    ids = collect_safe_infopark_targets(text)
    if limit:
        ids = ids[:limit]
    print(f"Enriching {len(ids)} Infopark jobs (id-matched URLs only)…", flush=True)
    updated = 0
    skipped = 0
    cache: dict[str, str] = {}
    for jid, listing in ids:
        text = jobs_path.read_text(encoding="utf-8")
        span = find_job_span(text, jid)
        if not span:
            print(f"  missing {jid}", flush=True)
            skipped += 1
            continue
        job = job_from_block(text[span[0] : span[1]])
        if job.get("id") != jid:
            print(f"  skip parse mismatch {jid}", flush=True)
            skipped += 1
            continue
        try:
            html = cache.get(listing) or fetch(listing)
            cache[listing] = html
        except Exception as exc:
            print(f"  skip {jid}: {exc}", flush=True)
            skipped += 1
            continue
        result = apply_infopark_detail(job, html, listing)
        if not result:
            skipped += 1
            continue
        written_url = (result.get("officialLinks") or {}).get("infoparkJob") or ""
        um = INFOPARK_APPLY_RE.search(written_url)
        if not um or um.group(2) != jid.rsplit("-", 1)[-1]:
            print(f"  skip write {jid}: listing id would not match", flush=True)
            skipped += 1
            continue
        for path in paths:
            if replace_job(path, result):
                updated += 1
        print(
            f"  {jid} → {result.get('email') or 'no email'} · {len(result.get('requirements') or [])} reqs",
            flush=True,
        )
        time.sleep(0.12)
    print(f"Updated {updated} file records · skipped {skipped}", flush=True)
    for path in paths:
        bad = audit_infopark_email_alignment(path)
        if bad:
            print(f"AUDIT FAIL {path.name}:", flush=True)
            for line in bad:
                print(f"  {line}", flush=True)
        else:
            print(f"AUDIT OK {path.name}: no cross-linked Infopark job ids", flush=True)
    return updated


def main(parks: set[str] | None = None) -> None:
    parks = parks or {"infopark", "technopark", "cyberpark"}
    if parks == {"enrich"}:
        enrich_placeholder_infopark_jobs()
        print("Done.")
        return
    print("Fetching portals…")
    ip = build_infopark() if "infopark" in parks else []
    tp = build_technopark() if "technopark" in parks else []
    cp = build_cyberpark() if "cyberpark" in parks else []
    print(f"Built Infopark={len(ip)} Technopark={len(tp)} Cyberpark={len(cp)}")

    if ip:
        insert_jobs(ROOT / "data" / "infopark-jobs-data.js", "INFOPARK_VERIFIED_JOBS", ip)
    if tp:
        insert_jobs(ROOT / "data" / "technopark-jobs-data.js", "TECHNOPARK_VERIFIED_JOBS", tp)
    if cp:
        insert_jobs(ROOT / "data" / "cyberpark-jobs-data.js", "CYBERPARK_VERIFIED_JOBS", cp)
    # Also add into main JOBS for /job/<id> detail pages
    combined = ip + tp + cp
    if combined:
        insert_jobs(ROOT / "data" / "jobs-data.js", "JOBS", combined)
    print("Done.")


if __name__ == "__main__":
    import sys

    selected = {a.lower() for a in sys.argv[1:]} if len(sys.argv) > 1 else None
    main(selected)
