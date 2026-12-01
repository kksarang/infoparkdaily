#!/usr/bin/env node
/* Deloitte South Asia careers: Intern | Talent Acquisition | Mumbai | Talent.
 * Official page checked 1 Dec 2026:
 * https://southasiacareers.deloitte.com/job/Mumbai-Intern-Talent-Acquisition-Mumbai-Talent/61732244/
 * Search card date Nov 21, 2026. The job description on that page is only "Talent acquisition".
 * Apply now is on that same page. The direct /talentcommunity/apply/61732244/ URL redirects home. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";
const APPLY = "https://southasiacareers.deloitte.com/job/Mumbai-Intern-Talent-Acquisition-Mumbai-Talent/61732244/";

const JOBS_NEW = [{
  logo: "",
  experienceRange: "",
  employmentType: "Internship",
  applyDeadline: "Rolling",
  postedDate: "2026-11-21",
  source: "Official",
  verified: true,
  verificationNote: NOTE,
  tags: ["Internship", "Mumbai", "Human Resources"],
  isWalkIn: false,
  walkInDate: "",
  email: "",
  phone: "",
  website: "https://southasiacareers.deloitte.com/",
  address: "Mumbai, IN",
  industry: "Talent",
  companyDetails: "Deloitte India, listed on Deloitte South Asia Careers.",
  workDetails: "Intern | Talent Acquisition | Mumbai | Talent. Official job description: Talent acquisition.",
  workStatus: "",
  workMode: "Mumbai, IN",
  experienceYears: "",
  salaryRange: "",
  qualification: "",
  skills: [],
  requirements: [],
  responsibilities: [],
  benefits: [],
  howToApply: `Open the official Deloitte South Asia careers page and use Apply now. ${APPLY}`,
  hiringNotes: "Checked 1 Dec 2026 on Deloitte South Asia Careers, requisition 61732244. Search card date 21 Nov 2026. Title: Intern | Talent Acquisition | Mumbai | Talent. Location: Mumbai, IN. The job description on the page is only “Talent acquisition”. The page does not state a degree, stipend, closing date, work arrangement, or years of experience. Apply now is on that job page. A second open requisition, 61488944, uses the same title, is dated 12 Nov 2026, and its description is only “TA”.",
  description: "Intern | Talent Acquisition | Mumbai | Talent at Deloitte India. Official description: Talent acquisition. Mumbai, IN.",
  startingDate: "",
  experience: "both",
  location: "Mumbai, Maharashtra",
  company: "Deloitte India",
  id: "deloitte-intern-talent-acquisition-mumbai-61732244",
  roles: ["Intern | Talent Acquisition | Mumbai | Talent"],
  companyBlurb: "Deloitte India · Intern | Talent Acquisition | Mumbai | Talent · Mumbai · Internship",
  applyLink: APPLY,
}];

let text = readFileSync(FILE, "utf8");
const fresh = JOBS_NEW.filter((j) => !text.includes(`id: "${j.id}"`) && !text.includes("/61732244/"));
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
