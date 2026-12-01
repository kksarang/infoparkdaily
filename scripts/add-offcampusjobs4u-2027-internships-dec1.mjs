#!/usr/bin/env node
/* Internships linked from https://offcampusjobs4u.com/2027-batch-internships/
 * that were still on the employer site on 1 Dec 2026 and were not already stored.
 * Only the Eurofins posting returned a live job description. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";

const JOBS_NEW = [
  {
    logo: "",
    experienceRange: "",
    employmentType: "Internship",
    applyDeadline: "Rolling",
    postedDate: "2026-12-01",
    source: "Official",
    verified: true,
    verificationNote: NOTE,
    tags: ["Eurofins", "Internship", "Bengaluru"],
    isWalkIn: false,
    walkInDate: "",
    email: "",
    phone: "",
    website: "https://jobs.smartrecruiters.com/Eurofins",
    address: "Bengaluru, Karnataka",
    industry: "IT",
    companyDetails: "Eurofins Scientific. The posting's company description says Eurofins provides analytical testing services and is a life sciences company. This opening is in the IT department.",
    workDetails: "Intern in Bengaluru. Hybrid. Department: IT. Experience level on the posting: Entry Level.",
    workStatus: "Intern",
    workMode: "Hybrid",
    experienceYears: "",
    salaryRange: "",
    qualification: "Graduates",
    skills: [],
    requirements: ["Graduates"],
    responsibilities: [],
    benefits: [],
    howToApply: "Apply on Eurofins SmartRecruiters (744000119525837): https://jobs.smartrecruiters.com/Eurofins/744000119525837-intern",
    hiringNotes: "Checked 1 Dec 2026 on Eurofins SmartRecruiters, posting 744000119525837. The public posting was still available. Official released date 9 Apr 2026. postedDate is the day it was confirmed open. Title: Intern. Bengaluru. Hybrid. Type: Intern. Experience level: Entry Level. Department: IT. Qualifications: Graduates. The job description and additional information sections are empty. No stipend or closing date is stated.",
    description: "Eurofins Intern, Bengaluru. Hybrid. Entry level. Graduates. IT department.",
    startingDate: "",
    experience: "both",
    location: "Bengaluru",
    company: "Eurofins",
    id: "eurofins-intern-bengaluru-744000119525837",
    roles: ["Intern"],
    companyBlurb: "Eurofins · Intern · Bengaluru · hybrid · entry level",
    applyLink: "https://jobs.smartrecruiters.com/Eurofins/744000119525837-intern",
  },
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
