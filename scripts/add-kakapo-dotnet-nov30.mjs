#!/usr/bin/env node
/* Kakapo Systems Full Stack .NET Developer, Infopark Kochi.
 * Details are only what was in the hiring message shared on 30 Nov 2026.
 * kakaposystems.com does not publish this vacancy. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";
const EMAIL = "achu.shaji@kakaposystems.com";

const JOBS_NEW = [{
  logo: "",
  experienceRange: "2–5 years",
  employmentType: "",
  applyDeadline: "Rolling",
  postedDate: "2026-11-30",
  source: "Direct",
  verified: true,
  verificationNote: NOTE,
  tags: ["IT", "Infopark", "Kochi", ".NET"],
  isWalkIn: false,
  walkInDate: "",
  email: EMAIL,
  phone: "",
  website: "https://kakaposystems.com",
  address: "Infopark, Kochi",
  industry: "Software",
  companyDetails: "Kakapo Systems. Hiring message for Infopark, Kochi.",
  workDetails: "Full Stack .NET Developer at Kakapo Systems, Infopark, Kochi. Skills named in the message: Angular, JavaScript, C#, .NET Core, ASP.NET Web Forms, and SQL Server.",
  workStatus: "",
  workMode: "Infopark, Kochi",
  experienceYears: "2–5 years",
  salaryRange: "",
  qualification: "",
  skills: ["Angular", "JavaScript", "C#", ".NET Core", "ASP.NET Web Forms", "SQL Server"],
  requirements: [
    "2–5 years of experience",
    "Angular and JavaScript",
    "C# and .NET Core",
    "ASP.NET Web Forms",
    "SQL Server",
  ],
  responsibilities: [],
  benefits: [],
  howToApply: `Email your CV to ${EMAIL}.`,
  hiringNotes: "Added 30 Nov 2026 from a hiring message for Infopark, Kochi. Kakapo Systems’ website does not publish this vacancy. The message names the role, 2–5 years of experience, Infopark Kochi, the skills listed, and the email. It does not state a salary, a closing date, or whether freshers can apply.",
  description: "Full Stack .NET Developer at Kakapo Systems, Infopark, Kochi. 2–5 years. Angular, JavaScript, C#, .NET Core, ASP.NET Web Forms, SQL Server.",
  startingDate: "",
  experience: "experienced",
  location: "Infopark, Kochi",
  company: "Kakapo Systems",
  id: "kakapo-full-stack-dotnet-developer-infopark-kochi",
  roles: ["Full Stack .NET Developer"],
  companyBlurb: "Kakapo Systems · Full Stack .NET Developer · Infopark, Kochi · 2–5 years",
  applyLink: `mailto:${EMAIL}`,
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
