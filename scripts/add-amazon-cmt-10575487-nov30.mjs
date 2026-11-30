#!/usr/bin/env node
/* Amazon Associate – Retail Process, CMT, job 10575487, confirmed listed on amazon.jobs on 30 Nov 2026.
 * Different requisition from 10530968. Only details on the Amazon listing are used.
 * The listing does not state years of experience or a salary. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";

const JOBS_NEW = [{
  logo: "", experienceRange: "", employmentType: "Full-time", applyDeadline: "Rolling", postedDate: "2026-11-30",
  source: "Direct", verified: true, verificationNote: NOTE,
  tags: ["Amazon", "Operations", "Chennai", "Virtual"],
  isWalkIn: false, walkInDate: "", email: "", phone: "",
  website: "https://www.amazon.jobs", address: "Chennai, Tamil Nadu, India",
  industry: "E-commerce / retail operations",
  companyDetails: "Amazon retail pricing analytics and operations, CMT team (ADCI – Tamil Nadu).",
  workDetails: "Virtual role based in Chennai. Audit the pricing analytics and operations team's work, track quality metrics, and help improve processes and systems with the business, automation, and technology teams.",
  workStatus: "", workMode: "Virtual · Chennai", experienceYears: "", salaryRange: "",
  qualification: "Bachelor's degree",
  skills: ["Microsoft Office", "Excel", "English", "Process auditing"],
  requirements: ["Bachelor's degree", "Speak, write, and read fluently in English", "Experience with Microsoft Office", "Preferred: advanced Excel"],
  responsibilities: ["Monitor the accuracy of pricing analytics and operations through audits and process improvement", "Audit operations-team and system outputs", "Suggest and implement process and system improvements", "Identify emerging process performance trends", "Track and maintain quality metrics for assigned processes", "Work with business, automation, and technology teams on operational and system improvements"],
  benefits: [],
  howToApply: "Apply on Amazon Jobs (job 10575487).",
  hiringNotes: "Confirmed listed on Amazon Jobs on 30 Nov 2026. Official posting date: 12 Oct 2026. Amazon does not state years of experience, a closing date, or a salary. Location is Chennai – Virtual.",
  description: "Amazon Associate – Retail Process, CMT. Virtual role in Chennai auditing pricing analytics and operations quality.",
  startingDate: "", experience: "both", location: "Chennai, Tamil Nadu (Virtual)",
  company: "Amazon",
  id: "amazon-associate-retail-process-cmt-chennai-virtual-10575487",
  roles: ["Associate – Retail Process, CMT"],
  companyBlurb: "Amazon · Associate – Retail Process, CMT · Chennai (virtual) · bachelor's degree · full-time",
  applyLink: "https://www.amazon.jobs/en/jobs/10575487/associate-retail-process-cmt",
}];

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
