#!/usr/bin/env node
/* India jobs on https://careers.conduent.com/us/en that are not already stored.
 * Details come from Conduent's job pages (Phenom jobDetail). New jobs are not pinned.
 * A listing still open whose official posted date is older than 45 days uses 1 Dec 2026
 * as postedDate, with the portal date kept in hiringNotes. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "jobs-data.js");
const NOTE = "Job details can change after publishing. Always verify the opening on the employer's official channel before applying. InfoparkDaily is not a recruiter and never collects money for jobs. Never pay anyone for an application or interview.";
const CHECKED = "2026-12-01";
const OPEN_SINCE = "2026-10-17";
const MAX_ITEMS = 15;
const MAX_LEN = 500;
const STATE_FIX = { Hyderabad: "Telangana" };

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", hellip: "…", rarr: "→" };
const unescape1 = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const unescape = (s) => unescape1(unescape1(s));
const clean = (l) => {
  l = l.replace(/[ \t]/g, " ").replace(/^[\s•▪◦·*\-–→o]+(?=\S)/, "").replace(/^\d{1,2}[.)]\s+/, "").replace(/\s+/g, " ").trim();
  return l.length > MAX_LEN ? l.slice(0, MAX_LEN - 1).replace(/\s+\S*$/, "") + "…" : l;
};

const BOILER = /through our dedicated associates|equal opportunity employer|reasonable accommodation|ADAAA|^conduent is an/i;
const RESP = /respons|duties|what you('ll| will) do|role purpose|key tasks|day.to.day/i;
const REQ = /qualif|requir|skill|experience|candidate profile|education|eligib|must.have|good.to.have|who you are|what we.re looking|technical|knowledge/i;
const SKIP = /^(job track description|general profile|functional knowledge|business expertise|leadership|problem solving|interpersonal skills|impact)\b/i;

const sections = (htmlText) => {
  const marked = (htmlText || "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(h\d)[^>]*>([\s\S]*?)<\/\1>/gi, "\n<strong>$2</strong>\n")
    .split(/<\s*(?:br|\/p|\/li|li|\/div|tr|\/tr|p|div|ul|\/ul|ol|\/ol)\b[^>]*>|\n/i)
    .map((block) => {
      const text = block.replace(/<[^>]+>/g, "");
      if (!text.trim()) return "";
      const bold = [...block.matchAll(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[2].replace(/<[^>]+>/g, "")).join("");
      const isHeading = bold.trim() && bold.replace(/\s+/g, "") === text.replace(/\s+/g, "");
      return isHeading ? `§${text}` : text;
    })
    .join("\n");
  const out = { resp: [], req: [], summary: [], other: [] };
  let cur = "summary", sawHeading = false;
  for (let raw of unescape(marked).split("\n")) {
    if (/^\s*(job track description|general profile|functional knowledge|business expertise|leadership|problem solving|interpersonal skills|impact|responsibility statements)\s*[.:]?\s*$/i.test(raw)) raw = `§${raw.trim()}`;
    if (raw.trim().startsWith("§")) {
      const h = clean(raw.trim().slice(1)).replace(/[:.]$/, "");
      if (!h) continue;
      if (h.length > 70) { if (!BOILER.test(h)) out[cur].push(h); continue; }
      sawHeading = true;
      cur = SKIP.test(h) ? (/job track/i.test(h) ? "track" : "skip")
        : RESP.test(h) ? "resp" : REQ.test(h) ? "req"
        : /summary|overview|about the role|position/i.test(h) ? "summary"
        : cur === "summary" ? "other" : cur;
      out[cur] ??= [];
      continue;
    }
    const l = clean(raw);
    if (l.length < 3 || BOILER.test(l) || (l.endsWith(":") && l.length <= 60)) continue;
    (out[cur] ??= []).push(l);
  }
  for (const l of out.track || []) if (/degree|years|experience/i.test(l)) out.req.push(l);
  // Some listings put the real role text under the generic track headings.
  const generic = /^(performs tasks based on established procedures|uses data organizing and coordination skills|requires vocational training|expands skills within an analytical|maintains appropriate licenses|applies experience and skills to complete assigned work|works within established procedures|works with a moderate degree of supervision|developed skillsets in a range of processes|has basic knowledge of work routines|works under (general|close|moderate) supervision|works independently|applies comprehensive knowledge|acts as a resource|serves as a team lead|provides guidance|resolves complex issues|influences others|impacts (own team|a range|the direction)|requires (little|moderate|close) supervision)/i;
  const specificLine = /experience|knowledge|ability|must|should|degree|familiar|proficien|skill|exposure|certif|willing|qualification|graduate|years/i;
  for (const l of [...(out.track || []), ...(out.skip || [])]) {
    if (generic.test(l) || out.req.includes(l) || out.resp.includes(l)) continue;
    (specificLine.test(l) ? out.req : out.resp).push(l);
  }
  if (!out.resp.length && !out.req.length) out.resp.push(...out.other, ...(sawHeading ? [] : out.summary.slice(1)));
  else if (out.other.length) out.req.push(...out.other);
  const uniq = (a) => [...new Set(a)].slice(0, MAX_ITEMS);
  return { resp: uniq(out.resp), req: uniq(out.req), summary: out.summary };
};

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const placeOf = (m) => {
  const city = m.city || "";
  const state = STATE_FIX[city] || m.state || "";
  return [city, state].filter(Boolean).join(", ") || m.country || "India";
};
const expRange = (text) => {
  const m = text.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i) || text.match(/(\d{1,2})\s*\+\s*(?:years?|yrs?)/i)
    || text.match(/(?:minimum|at least|min\.?)\s*(?:of\s*)?(\d{1,2})\s*(?:years?|yrs?)/i);
  if (!m) return "";
  return m[2] ? `${m[1]}–${m[2]} years` : `${m[1]}+ years`;
};

const widgets = async (body) => {
  const res = await fetch("https://careers.conduent.com/widgets", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", "user-agent": "Mozilla/5.0" },
    body: JSON.stringify({ lang: "en_us", deviceType: "desktop", country: "us", siteType: "external", refNum: "COJCONUS", ...body }),
  });
  if (!res.ok) throw new Error(`widgets ${res.status}`);
  return res.json();
};

const indiaJobs = async () => {
  const jobs = [];
  for (let from = 0; ;) {
    const data = await widgets({
      pageName: "search-results", ddoKey: "refineSearch", sortBy: "Most recent",
      subsearch: "", from, jobs: true, counts: true, clearAll: false,
      jdsource: "facets", isSliderEnable: false, pageId: "page11", keywords: "",
      global: true, selected_fields: { country: ["India"] }, locationData: {},
      all_fields: ["category", "country", "state", "city", "type"], size: 50,
    });
    const refine = data.refineSearch;
    const batch = refine.data.jobs;
    jobs.push(...batch);
    from += batch.length;
    if (!batch.length || from >= refine.totalHits) return jobs;
  }
};

const detail = async (jobId) => {
  const data = await widgets({ pageName: "job", ddoKey: "jobDetail", jobId: String(jobId) });
  const job = data.jobDetail?.data?.job;
  if (!job) throw new Error(`no job ${jobId}`);
  return job;
};

const pool = async (items, n, fn) => {
  const out = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
};

const toJob = (d) => {
  const id = String(d.jobId);
  const locs = (d.multi_location?.length ? d.multi_location : [d]).filter((m) => !m.country || m.country === "India");
  const places = [...new Set(locs.map(placeOf))];
  const location = places.length ? (places.length === 1 ? places[0] : places.map((p) => p.split(",")[0]).join(", ") + " (India)") : "India";
  const cities = [...new Set(locs.map((m) => m.city).filter(Boolean))];
  const { resp, req, summary } = sections(d.description);
  const experienceRange = expRange([...req, ...summary, ...resp].join(" \n "));
  const minYears = experienceRange.match(/^(\d+)/);
  const experience = !minYears ? "both" : Number(minYears[1]) === 0 ? "both" : "experienced";
  const fullText = [d.title, ...req, ...resp, ...summary].join(" \n ");
  const remote = /\bremote\b|work from home|\bwfh\b/i.test(fullText);
  const workMode = [remote ? "Remote" : "", /\bhybrid\b/i.test(fullText) ? "Hybrid" : "", /work from office|\bwfo\b|on-?site/i.test(fullText) ? "Work from office" : ""].filter(Boolean).join(" / ");
  const official = String(d.postedDate || "").slice(0, 10);
  const postedDate = official && official >= OPEN_SINCE ? official : CHECKED;
  const applyLink = `https://careers.conduent.com/us/en/job/${id}`;
  const intro = summary.find((l) => l.length > 60) || "";
  const description = intro ? (intro.length > 300 ? intro.slice(0, 299).replace(/\s+\S*$/, "") + "…" : intro) : `${d.title} at Conduent, ${location}.`;
  const employmentType = /temporary/i.test(d.type || "") ? "Full-time (temporary)" : /full-time/i.test(d.type || "") ? "Full-time" : /part-time/i.test(d.type || "") ? "Part-time" : "";
  const dateNote = official && official < OPEN_SINCE
    ? ` Official posted date ${official}. The listing was still open on 1 Dec 2026, so postedDate is the day it was confirmed open.`
    : "";
  return {
    id: `conduent-${slug(d.title)}-${id}-${slug(cities[0] || "india")}`,
    company: "Conduent",
    logo: "",
    companyBlurb: ["Conduent", d.title, location, workMode, experienceRange].filter(Boolean).join(" · "),
    location,
    roles: [d.title],
    experience,
    experienceRange,
    employmentType,
    applyLink,
    applyDeadline: "Rolling",
    postedDate,
    source: "Company careers page",
    verified: true,
    verificationNote: NOTE,
    tags: [...new Set(["Conduent", d.category, ...cities, places.some((p) => p.includes("Kerala")) ? "Kerala" : "", remote ? "Work from home" : ""].filter(Boolean))],
    isWalkIn: false,
    walkInDate: "",
    email: "",
    phone: "",
    website: "https://www.conduent.com",
    address: "",
    industry: "Business Process Services",
    companyDetails: "Conduent delivers mission-critical services and solutions on behalf of Fortune 100 companies and over 500 governments. Opening listed on the official Conduent careers site.",
    workDetails: description !== `${d.title} at Conduent, ${location}.` ? description : "",
    workStatus: d.type || "",
    workMode,
    experienceYears: "",
    salaryRange: "",
    qualification: "",
    skills: [],
    requirements: req,
    responsibilities: resp,
    benefits: [],
    howToApply: `Apply on Conduent Careers (job ${id}): ${applyLink}`,
    hiringNotes: `Checked on careers.conduent.com on 1 Dec 2026 · Job ID ${id}${official ? ` · Portal posted ${official}` : ""}. No closing date published.${dateNote}`,
    description,
    startingDate: "",
  };
};

const search = await indiaJobs();
let text = readFileSync(FILE, "utf8");
const previous = JSON.parse(readFileSync("/tmp/conduent-added.json", "utf8"));
const refreshIds = new Set(search.filter((j) => !text.includes(`/job/${j.jobId}`)).map((j) => String(j.jobId)));
const prevId = new Map(previous.map((j) => [j.applyLink.split("/").pop(), j.id]));
console.log(`Refreshing ${refreshIds.size} Conduent India jobs`);

const details = await pool([...refreshIds], 8, async (jobId) => {
  try { return await detail(jobId); }
  catch (err) { console.error("skip", jobId, err.message); return null; }
});

const render = (j) => `  {\n${Object.entries(j).map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join("\n")}\n  },\n`;
const fresh = [];
const replaced = [];
for (const d of details) {
  if (!d) continue;
  if (!(d.multi_location || [d]).some((m) => m.country === "India")) { console.error("not India", d.jobId); continue; }
  const job = toJob(d);
  const kept = prevId.get(String(d.jobId));
  if (kept) job.id = kept;
  const marker = `id: ${JSON.stringify(job.id)},`;
  const at = text.indexOf(marker);
  if (at >= 0) {
    const start = text.lastIndexOf("\n  {", at);
    const end = text.indexOf("\n  },", at);
    text = text.slice(0, start) + "\n" + render(job) + text.slice(end + "\n  },\n".length);
    replaced.push(job);
  } else fresh.push(job);
}
if (fresh.length) text = text.replace("var JOBS = [\n", "var JOBS = [\n" + fresh.map(render).join(""));
const all = [...fresh, ...replaced];
writeFileSync(FILE, text);
writeFileSync("/tmp/conduent-added.json", JSON.stringify(all));
const thin = all.filter((j) => !j.requirements.length && !j.responsibilities.length);
const ranged = all.filter((j) => j.experienceRange).length;
console.log(`Replaced ${replaced.length}, added ${fresh.length}. Years stated on ${ranged}. Still empty: ${thin.map((j) => j.id).join(", ") || "none"}`);
for (const j of all.filter((j) => /27358|27446|27448|27419/.test(j.id))) {
  console.log("—", j.id, j.experience, j.experienceRange || "(no years)", "req", j.requirements.length, "resp", j.responsibilities.length);
  console.log("  ", j.requirements.slice(0, 3));
}
