#!/usr/bin/env node
/* Secfix fresh-grad roles, confirmed listed on Ashby on 30 Nov 2026.
 * Found via https://freshershunt.in/off-campus-drive-jobs/work-from-home/
 * Details are from https://jobs.ashbyhq.com/secfix only. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";

const SHARED_BENEFITS = [
  "100% remote work with a virtual office in Gather",
  "Equity",
  "26 days holiday plus local public holidays",
  "Health insurance",
  "€1,000 annual personal development budget",
  "Remote workspace budget and access to co-working spaces",
  "Latest tech equipment (MacBook, monitors, headphones)",
];

const JOBS_NEW = [
  {
    logo: "",
    experienceRange: "0–2 years",
    employmentType: "Full-time",
    applyDeadline: "Rolling",
    postedDate: "2026-11-06",
    source: "Direct",
    verified: true,
    verificationNote: NOTE,
    tags: ["Secfix", "Remote", "Engineering"],
    isWalkIn: false,
    walkInDate: "",
    email: "",
    phone: "",
    website: "https://www.secfix.com",
    address: "Remote, India",
    industry: "Security compliance",
    companyDetails: "Secfix automates security compliance for SMBs and mid-market companies in Europe (ISO 27001, GDPR, TISAX and SOC 2).",
    workDetails: "First engineer on Secfix’s go-to-market team. Build backend systems for BDRs and AEs: data pipelines, integrations, internal services and AI agents. Hands-on Python and SQL. Reports to the Head of GTM. 100% remote from India, with at least 4 hours overlap with CET.",
    workStatus: "",
    workMode: "Remote · India",
    experienceYears: "0–2 years",
    salaryRange: "USD 20,000–32,000 per year, depending on location, plus shares",
    qualification: "Recent graduate in Computer Science or a related engineering field",
    skills: ["Python", "SQL", "REST APIs", "Webhooks"],
    requirements: [
      "Recent graduate (0–2 years) in Computer Science or a related engineering field with a strong academic record",
      "1+ years of backend experience through a first full-time job or internships in a startup",
      "Solid Python (or another backend language), SQL and data modeling",
      "Experience building and consuming REST APIs and working with webhooks",
      "Production experience: Git, deployment, scheduling, testing, logging and debugging",
      "Hands-on experience with AI coding tools and LLM APIs (for example Claude Code or the Claude API)",
      "Fluent English, spoken and written. German is not required",
      "100% remote from India, with at least 4 hours overlap with CET",
    ],
    responsibilities: [
      "Design and build pipelines that pull account and contact data from multiple sources and APIs, clean, deduplicate and score it, and sync it to the CRM",
      "Design the data model and central database behind GTM, connecting CRM, outreach and product data",
      "Integrate internal and third-party tools via REST APIs and webhooks, and build small internal services where off-the-shelf tools fall short",
      "Build signal detection, lead scoring and routing, and alerts",
      "Build AI-powered tools and agents for research, proposals and CRM updates",
      "Deploy, schedule, monitor and maintain what you build",
    ],
    benefits: SHARED_BENEFITS,
    howToApply: "Apply only through the form on Secfix’s careers page. Secfix says email, phone and LinkedIn messages about this role are not answered.",
    hiringNotes: "Confirmed listed on Secfix’s Ashby board on 30 Nov 2026. Official publish date 6 Nov 2026. Title says fresh grad, India. The posting asks for a recent graduate (0–2 years) and also 1+ years of backend experience from a first job or internships. Pay stated in the description: USD 20k–32k per year depending on location, plus shares. Ashby’s location locality is Bangalore; the posting says 100% remote from India. No closing date. Found via freshershunt.in; details taken from the Ashby posting.",
    description: "Secfix Backend Engineer – GTM Engineering, fresh grad, 100% remote from India. Python, SQL, data pipelines and AI agents for the sales team.",
    startingDate: "",
    experience: "both",
    location: "Remote, India",
    company: "Secfix",
    id: "secfix-backend-engineer-gtm-fresh-grad-india-583140f4",
    roles: ["Backend Engineer – GTM Engineering (Fresh grad, India)"],
    companyBlurb: "Secfix · Backend Engineer – GTM Engineering · remote India · fresh grad, 0–2 years · full-time",
    applyLink: "https://jobs.ashbyhq.com/secfix/583140f4-b26c-47b4-a9be-c7a88dc3c0f5",
  },
  {
    logo: "",
    experienceRange: "0–2 years",
    employmentType: "Full-time",
    applyDeadline: "Rolling",
    postedDate: "2026-11-06",
    source: "Direct",
    verified: true,
    verificationNote: NOTE,
    tags: ["Secfix", "Remote", "GTM"],
    isWalkIn: false,
    walkInDate: "",
    email: "",
    phone: "",
    website: "https://www.secfix.com",
    address: "Remote, India",
    industry: "Security compliance",
    companyDetails: "Secfix automates security compliance for SMBs and mid-market companies in Europe (ISO 27001, GDPR, TISAX and SOC 2).",
    workDetails: "First GTM Engineer at Secfix. Build the system the go-to-market team runs on: CRM data, outbound scoring, sales automation and AI workflows. Hands-on Python and SQL. Reports to the Head of GTM. 100% remote from India, with at least 4 hours overlap with CET.",
    workStatus: "",
    workMode: "Remote · India",
    experienceYears: "0–2 years",
    salaryRange: "USD 20,000–32,000 per year, depending on location, plus shares",
    qualification: "Recent graduate in Computer Science or another engineering field",
    skills: ["Python", "APIs", "Claude"],
    requirements: [
      "Recent graduate (0–2 years) in Computer Science or another engineering field with a strong academic record",
      "1+ years of experience through a first full-time job or internships in a startup",
      "Solid Python and hands-on experience with APIs and webhooks",
      "Production experience: Git, scheduling, error and rate-limit handling, logging and debugging",
      "Hands-on experience with Claude, including Claude Code or the API (listed as a must-have)",
      "Fluent English, spoken and written. German is not required",
      "100% remote from India, with at least 4 hours overlap with CET",
    ],
    responsibilities: [
      "Make the CRM the single source of truth for every target account, and build automated pipelines that pull, deduplicate, score and write data back",
      "Build signal-based outbound, inbound scoring and routing, and alerts",
      "Build AI tools and agents for research, proposals and CRM updates",
      "Design the central data layer, integrate tools via APIs and webhooks, and keep scheduled jobs, errors and alerts reliable",
    ],
    benefits: SHARED_BENEFITS,
    howToApply: "Apply only through the form on Secfix’s careers page. Secfix says email, phone and LinkedIn messages about this role are not answered.",
    hiringNotes: "Confirmed listed on Secfix’s Ashby board on 30 Nov 2026. Official publish date 6 Nov 2026. Title says fresh grad, India. The posting asks for a recent graduate (0–2 years) and also 1+ years of experience from a first job or internships. Claude is listed as a must-have. Pay stated in the description: USD 20k–32k per year depending on location, plus shares. Ashby’s location locality is Bangalore; the posting says 100% remote from India. No closing date. Found via freshershunt.in; details taken from the Ashby posting.",
    description: "Secfix GTM Engineer, fresh grad, 100% remote from India. Python, APIs and AI workflows for the sales team. Claude experience is required.",
    startingDate: "",
    experience: "both",
    location: "Remote, India",
    company: "Secfix",
    id: "secfix-gtm-engineer-fresh-grad-india-59670476",
    roles: ["GTM Engineer (Fresh grad, India)"],
    companyBlurb: "Secfix · GTM Engineer · remote India · fresh grad, 0–2 years · full-time",
    applyLink: "https://jobs.ashbyhq.com/secfix/59670476-4f25-48a3-a11e-66c7a72416bf",
  },
];

let text = readFileSync(FILE, "utf8");
const fresh = JOBS_NEW.filter((j) => !text.includes(`id: "${j.id}"`));
if (!fresh.length) { console.log("Nothing new"); process.exit(0); }
const pins = [...text.matchAll(/pinOrder: (\d+),/g)].map((m) => +m[1]);
if (new Set(pins).size !== pins.length) throw new Error("Duplicate pinOrder values");
text = text.replace(/pinOrder: (\d+),/g, (_, n) => `pinOrder: ${+n + fresh.length},`);
const render = (j, i) => {
  const body = Object.entries({ ...j, pinOrder: i + 1 })
    .map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join("\n");
  return `  {\n${body}\n  },\n`;
};
text = text.replace("var JOBS = [\n", "var JOBS = [\n" + fresh.map(render).join(""));
writeFileSync(FILE, text);
console.log(`Added ${fresh.length}: ${fresh.map((j) => j.id).join(", ")}`);
