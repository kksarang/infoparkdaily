#!/usr/bin/env node
/* Internships from https://offcampusjobs4u.com/category/internships/
 * posted on that site since 16 Oct 2026. Only openings still on the employer
 * site on 1 Dec 2026 are stored, and only the fields that official listing states. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";

const JOBS_NEW = [
  {
    logo: "",
    experienceRange: "Enrollment in a Bachelor's program",
    employmentType: "Internship",
    applyDeadline: "Rolling",
    postedDate: "2026-11-25",
    source: "Official",
    verified: true,
    verificationNote: NOTE,
    tags: ["Honeywell", "Internship", "Bengaluru", "Software"],
    isWalkIn: false,
    walkInDate: "",
    email: "",
    phone: "",
    website: "https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Honeywell/jobs",
    address: "Bengaluru, Karnataka, India",
    industry: "Software Engineering",
    companyDetails: "Honeywell Technologies. Requisition 161639, University Relations, software engineering.",
    workDetails: "Intern Bachelors Software Eng at Honeywell in Bengaluru. Hybrid. Hands-on software development on real projects with experienced engineers. Reports to the Manager.",
    workStatus: "Full time",
    workMode: "Hybrid · Bengaluru",
    experienceYears: "",
    salaryRange: "",
    qualification: "Enrollment in a Bachelor's program in Software Engineering or a related field",
    skills: ["Java", "Python", "C++"],
    requirements: [
      "Enrollment in a Bachelor's program in Software Engineering or a related field",
      "Basic understanding of software development principles",
      "Preferred: pursuing an advanced degree in Software Engineering or a related field",
      "Preferred: experience with programming languages such as Java, Python, or C++",
      "Preferred: strong problem-solving skills and a passion for technology",
    ],
    responsibilities: [
      "Learn and apply software engineering principles",
      "Participate in code reviews and contribute to software development",
      "Collaborate with cross-functional teams to design and develop software solutions",
      "Gain exposure to different programming languages, tools, and technologies",
    ],
    benefits: [],
    howToApply: "Apply on Honeywell careers, requisition 161639: https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Honeywell/job/161639",
    hiringNotes: "Checked 1 Dec 2026 on Honeywell careers, requisition 161639. External posted start 25 Nov 2026. Title: Intern Bachelors Software Eng. Bengaluru, Karnataka, hybrid, full time. No stipend, closing date, or number of openings is stated. A separate Bengaluru requisition, 160484, is already listed.",
    description: "Honeywell Intern Bachelors Software Eng, Bengaluru, hybrid. For students enrolled in a Bachelor's program in Software Engineering or a related field.",
    startingDate: "",
    experience: "fresher",
    location: "Bengaluru, Karnataka",
    company: "Honeywell",
    id: "honeywell-intern-bachelors-software-eng-bengaluru-161639",
    roles: ["Intern Bachelors Software Eng"],
    companyBlurb: "Honeywell · Intern Bachelors Software Eng · Bengaluru · hybrid · Bachelor's student",
    applyLink: "https://ibqbjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Honeywell/job/161639",
  },
  {
    logo: "",
    experienceRange: "",
    employmentType: "Internship",
    applyDeadline: "Rolling",
    postedDate: "2026-11-24",
    source: "Official",
    verified: true,
    verificationNote: NOTE,
    tags: ["Amazon", "Internship", "Chennai", "Data"],
    isWalkIn: false,
    walkInDate: "",
    email: "",
    phone: "",
    website: "https://www.amazon.jobs",
    address: "Chennai, Tamil Nadu, India",
    industry: "Data science",
    companyDetails: "Amazon Dev Center India. Job 10443572 is listed in Chennai.",
    workDetails: "Data Scientist I 6M Intern in Chennai. Develop, automate, and run analytical models. Amazon states internships require a full-time commitment for the duration, with no conflicting classes, academic projects, or other employment.",
    workStatus: "Full-time",
    workMode: "Chennai",
    experienceYears: "",
    salaryRange: "",
    qualification: "",
    skills: ["R", "SAS", "Matlab", "SQL", "Excel"],
    requirements: [
      "Record of delivering large analytical solutions with business impact",
      "Experience on R, SAS, Matlab, and SQL",
      "Microsoft Office skills, including advanced Excel",
      "Problem solving ability and passion for big data",
      "Communication and data presentation skills",
      "Fluent written and spoken English",
    ],
    responsibilities: [
      "Use data analyses and statistical techniques to improve customer experience and guide business decisions",
      "Identify predictors and causes of business problems and implement approaches for forecasting and prediction",
      "Identify, develop, manage, and execute analyses and present written business recommendations",
      "Collaborate with teams on quantitative analysis",
      "Analyze and solve business problems at their root",
    ],
    benefits: [],
    howToApply: "Apply on Amazon Jobs, job 10443572: https://www.amazon.jobs/en/jobs/10443572/data-scientist-i-6m-intern",
    hiringNotes: "Checked 1 Dec 2026 on Amazon Jobs, job 10443572. Posted 24 Nov 2026. Title: Data Scientist I 6M Intern. Location: Chennai, Tamil Nadu. Schedule: full-time. Preferred qualifications mention a PhD, Master's, or equivalent advanced degree and academic project experience; those are preferred, not the basic requirements. Amazon states internships require full-time commitment and a declaration of availability for the whole internship. No stipend or closing date is stated. The listing does not say whether freshers can apply.",
    description: "Amazon Data Scientist I 6M Intern, Chennai. Full-time internship. Basic requirements include R, SAS, Matlab, SQL, and Excel.",
    startingDate: "",
    experience: "both",
    location: "Chennai, Tamil Nadu",
    company: "Amazon",
    id: "amazon-data-scientist-i-6m-intern-chennai-10443572",
    roles: ["Data Scientist I 6M Intern"],
    companyBlurb: "Amazon · Data Scientist I 6M Intern · Chennai · full-time internship",
    applyLink: "https://www.amazon.jobs/en/jobs/10443572/data-scientist-i-6m-intern",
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
