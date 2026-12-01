#!/usr/bin/env node
/* Two Honeywell internships linked from
 * https://freshershunt.in/off-campus-drive-jobs/internship/ that were still open
 * on 1 Dec 2026 and were not already stored. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";

const honeywell = (id, posted, noteDate) => ({
  logo: "",
  experienceRange: "Enrollment in a Bachelor's program",
  employmentType: "Internship",
  applyDeadline: "Rolling",
  postedDate: posted,
  source: "Official",
  verified: true,
  verificationNote: NOTE,
  tags: ["Honeywell", "Internship", "Bengaluru"],
  isWalkIn: false,
  walkInDate: "",
  email: "",
  phone: "",
  website: "https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Honeywell/jobs",
  address: "Bengaluru, Karnataka, India",
  industry: "Software Engineering",
  companyDetails: `Honeywell. Intern Bachelors Software Eng, Bengaluru. Requisition ${id}.`,
  workDetails: "Software engineering internship in Bengaluru. Hybrid. Full time. Reports to the manager.",
  workStatus: "Full time",
  workMode: "Hybrid",
  experienceYears: "",
  salaryRange: "",
  qualification: "Enrollment in a Bachelor's program in Software Engineering or a related field",
  skills: [],
  requirements: [
    "Enrollment in a Bachelor's program in Software Engineering or a related field",
    "Basic understanding of software development principles",
    "Preferred: pursuing an advanced degree in Software Engineering or a related field",
    "Preferred: Java, Python, or C++",
  ],
  responsibilities: [
    "Learn and apply software engineering principles",
    "Take part in code reviews and software development",
    "Work with other teams on software solutions",
  ],
  benefits: [],
  howToApply: `Apply on Honeywell Careers (${id}): https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Honeywell/job/${id}`,
  hiringNotes: `Checked 1 Dec 2026 on Honeywell Careers, requisition ${id}. External posted start ${noteDate}. Bengaluru, Karnataka. The description says hybrid. Full time. Must be enrolled in a bachelor's in software engineering or a related field. No stipend or closing date is stated.`,
  description: "Honeywell Intern Bachelors Software Eng, Bengaluru. Hybrid. Enrollment in a bachelor's in software engineering or a related field.",
  startingDate: "",
  experience: "fresher",
  location: "Bengaluru",
  company: "Honeywell",
  id: `honeywell-intern-bachelors-software-eng-bengaluru-${id}`,
  roles: ["Intern Bachelors Software Eng"],
  companyBlurb: "Honeywell · Intern Bachelors Software Eng · Bengaluru · hybrid",
  applyLink: `https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Honeywell/job/${id}`,
});

const JOBS_NEW = [
  honeywell("161636", "2026-11-18", "18 Nov 2026"),
  honeywell("162362", "2026-11-17", "17 Nov 2026"),
];

let text = readFileSync(FILE, "utf8");
const fresh = JOBS_NEW.filter((j) => !text.includes(`id: "${j.id}"`) && !text.includes(j.applyLink));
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
