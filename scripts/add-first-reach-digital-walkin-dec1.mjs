#!/usr/bin/env node
/* Walk-in drive on the First Reach Digital poster for 1 Dec 2026, Kalamassery.
 * The poster says every listed role is open to freshers and experienced candidates,
 * and that internships are also available. It does not name internship titles or a salary.
 * Only what is printed on the poster is stored. Skips ids already in jobs-data.js. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";
const NOTES = "Added 30 Nov 2026 from First Reach Digital's hiring poster. Walk-in on 1 Dec 2026, 11:00 AM–5:00 PM, at their Kalamassery office. The poster says freshers and experienced candidates can apply, and that internship opportunities are also available. It does not name the internship roles or a salary. Verify with the employer before attending.";
const FORM = "https://docs.google.com/forms/d/e/1FAIpQLSfvprC7tuSzKA1FujlMSEx6IF0ZEnvai0lPoC2KrJWumBuQCw/viewform";
const HOW = "Register on First Reach Digital's Google Form (Job Application & Walk-in Interview Registration – 2026): " + FORM + " . Walk in on Monday, 1 December 2026, 11:00 AM – 5:00 PM at First Reach Digital Pvt. Ltd., Kalamassery, Kochi. Or call +91 99466 18222 or email hr@firstreachdigital.com.";

const job = (o) => ({
  logo: "", experienceRange: "Freshers and experienced", employmentType: "Full-time",
  applyDeadline: "2026-12-01", postedDate: "2026-11-30", source: "WhatsApp", verified: true,
  verificationNote: NOTE, tags: ["Walk-in", "Freshers"], isWalkIn: true, walkInDate: "2026-12-01",
  walkinTime: "11:00 AM – 5:00 PM",
  walkinLocation: "First Reach Digital Pvt. Ltd., Kalamassery, Kochi, Kerala",
  email: "hr@firstreachdigital.com", phone: "+91 99466 18222",
  website: "https://firstreachdigital.com",
  address: "First Reach Digital Pvt. Ltd., Kalamassery, Kochi, Kerala",
  industry: "Digital marketing", companyDetails: "First Reach Digital Private Limited, Kalamassery, Kochi.",
  workStatus: "", workMode: "On-site · Kalamassery", experienceYears: "Freshers and experienced",
  salaryRange: "", qualification: "", skills: [],
  requirements: ["Freshers can apply", "Experienced candidates can apply"],
  responsibilities: [], benefits: [], howToApply: HOW, hiringNotes: NOTES,
  startingDate: "", experience: "both", location: "Kalamassery, Kochi, Kerala",
  company: "First Reach Digital Private Limited", ...o,
});

const role = (id, title, tags, work) => job({
  id, roles: [title], tags: ["Walk-in", "Freshers", ...tags],
  companyBlurb: `First Reach Digital · ${title} · Kalamassery · freshers and experienced · walk-in 1 Dec 2026, 11 AM–5 PM`,
  applyLink: FORM,
  workDetails: work,
  description: `${title} at First Reach Digital, Kalamassery. Freshers and experienced candidates. Walk-in 1 Dec 2026, 11:00 AM–5:00 PM.`,
});

const JOBS_NEW = [
  role("first-reach-digital-performance-marketer-walkin-1dec2026", "Performance Marketer", ["Marketing", "Performance Marketing"], "Performance Marketer at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
  role("first-reach-digital-web-developer-walkin-1dec2026", "Web Developer", ["IT", "Web Development"], "Web Developer at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
  role("first-reach-digital-graphic-designer-video-editor-walkin-1dec2026", "Graphic Designer cum Video Editor", ["Design", "Video"], "Graphic Designer cum Video Editor at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
  role("first-reach-digital-sales-executive-walkin-1dec2026", "Sales Executive", ["Sales"], "Sales Executive at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
  role("first-reach-digital-tele-sales-executive-walkin-1dec2026", "Tele Sales Executive", ["Sales", "Telesales"], "Tele Sales Executive at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
  role("first-reach-digital-seo-executive-walkin-1dec2026", "SEO Executive", ["SEO", "Marketing"], "SEO Executive at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
  role("first-reach-digital-content-writer-walkin-1dec2026", "Content Writer", ["Content", "Marketing"], "Content Writer at First Reach Digital, Kalamassery. Open to freshers and experienced candidates. Walk-in interview on 1 Dec 2026."),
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
