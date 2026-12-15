(function () {
  const grid = document.getElementById("jobs-grid");
  const emptyState = document.getElementById("jobs-empty");
  const searchInput = document.getElementById("jobs-search");
  const filterBar = document.getElementById("jobs-filters");
  const statusBar = document.getElementById("jobs-status");
  const tagBar = document.getElementById("jobs-tags");
  const sortSelect = document.getElementById("jobs-sort");
  const locationSelect = document.getElementById("jobs-location");
  const companyInput = document.getElementById("jobs-company");
  const companySuggest = document.getElementById("jobs-company-suggest");
  const companyBanner = document.getElementById("jobs-company-banner");
  const shareHint = document.getElementById("jobs-share-hint");
  const countEl = document.getElementById("jobs-count");
  const clearBtn = document.getElementById("jobs-clear");
  const loadMoreBtn = document.getElementById("jobs-load-more");
  const expiredBanner = document.getElementById("jobs-expired-banner");
  const massHiringSection = document.getElementById("jobs-mass-hiring");
  const massHiringTrack = document.getElementById("jobs-mass-hiring-track");
  const massHiringCount = document.getElementById("jobs-mass-hiring-count");
  const urgentSpotlightSection = document.getElementById("jobs-urgent-spotlight");
  const urgentSpotlightTrack = document.getElementById("jobs-urgent-spotlight-track");
  const urgentSpotlightCount = document.getElementById("jobs-urgent-spotlight-count");
  const urgentSpotlightTitle = document.getElementById("jobs-urgent-spotlight-title");
  const urgentSpotlightIntro = document.getElementById("jobs-urgent-spotlight-intro");
  const statCompanies = document.getElementById("stat-companies");
  const statRoles = document.getElementById("stat-roles");
  const statFreshers = document.getElementById("stat-freshers");
  const statClosing = document.getElementById("stat-closing");
  const parkBar = document.getElementById("jobs-park");
  const postedBar = document.getElementById("jobs-posted");
  const cityBar = document.getElementById("jobs-city");
  const sectorBar = document.getElementById("jobs-sector");
  const educationBar = document.getElementById("jobs-education");
  const workModeBar = document.getElementById("jobs-workmode");
  const empTypeBar = document.getElementById("jobs-emptype");
  const companyTypeBar = document.getElementById("jobs-companytype");
  const viewTabs = document.getElementById("jobs-view-tabs");
  const quickBar = document.getElementById("jobs-quickbar");
  const quickRole = document.getElementById("jobs-quick-role");
  const quickLocation = document.getElementById("jobs-quick-location");
  const quickExp = document.getElementById("jobs-quick-exp");
  const quickSort = document.getElementById("jobs-quick-sort");
  const activeChipsEl = document.getElementById("jobs-active-chips");
  const yearsBar = document.getElementById("jobs-years");
  const salaryBar = document.getElementById("jobs-salary");
  const skillBar = document.getElementById("jobs-skill");

  if (!grid || typeof JOBS === "undefined") return;
  if (!window.IPDJobDeadline) {
    console.error("IPDJobDeadline is required — load /js/job-deadline.js before jobs.js");
    return;
  }

  const MASS_HIRING_MIN = 100;

  const EXP_LABELS = {
    fresher: "Fresher",
    experienced: "Experienced",
    both: "Fresher + Exp"
  };

  const PAGE_SIZE = 12;
  const NEW_DAYS = 5;
  const MAX_ROLES_ON_CARD = 2;
  const { daysLeft, deadlineStatus: rawDeadlineStatus, parseIso, DAY_MS, todayStart } = window.IPDJobDeadline;

  /* ---------- per-job caches ----------
     The board holds 10k+ jobs. Anything derived from a job (status, region, sectors, search text…)
     is computed once per job and reused, so typing in search or clicking a filter stays instant. */
  function memo(fn) {
    const cache = new WeakMap();
    return (job) => {
      let value = cache.get(job);
      if (value === undefined) {
        value = fn(job);
        cache.set(job, value);
      }
      return value;
    };
  }
  const deadlineStatus = memo(rawDeadlineStatus);

  /* Expired listings live in /data/jobs-expired.js (built by scripts/build-jobs-index.mjs) and are only
     downloaded when someone opens an "Expired" view, which keeps the normal board light. */
  let expiredPromise = null;
  function expiredLoaded() {
    return !window.IPD_JOBS_EXPIRED_COUNT || window.__IPD_EXPIRED_MERGED__ === true;
  }
  function mergeExpiredJobs() {
    if (window.__IPD_EXPIRED_MERGED__ || !Array.isArray(window.IPD_JOBS_EXPIRED)) return;
    const known = new Set(JOBS.map((job) => String(job.id)));
    window.IPD_JOBS_EXPIRED.forEach((job) => {
      if (known.has(String(job.id))) return;
      if (typeof jobIndex !== "undefined") jobIndex.set(job, JOBS.length);
      JOBS.push(job);
    });
    window.__IPD_EXPIRED_MERGED__ = true;
  }
  function loadExpiredJobs() {
    if (expiredLoaded()) return Promise.resolve();
    if (!expiredPromise) {
      expiredPromise = new Promise((resolve) => {
        if (Array.isArray(window.IPD_JOBS_EXPIRED)) return resolve();
        const tag = document.createElement("script");
        tag.src = `/data/jobs-expired.js?v=${encodeURIComponent(window.IPD_JOBS_VERSION || "")}`;
        tag.onload = tag.onerror = () => resolve();
        document.head.appendChild(tag);
      }).then(mergeExpiredJobs);
    }
    return expiredPromise;
  }

  function parkPageLocation() {
    const path = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
    if (path.endsWith("/infopark-jobs")) return "Infopark, Kochi";
    if (path.endsWith("/technopark-jobs")) return "Technopark, Trivandrum";
    if (path.endsWith("/cyberpark-jobs")) return "Cyberpark, Calicut";
    return "";
  }

  const defaultLocation = parkPageLocation() || "all";

  /* Latest Infopark page (/infopark-jobs/latest/): a hand-picked list from data/latest-infopark.js.
     "latest" shows only that list; "more" shows the other Infopark jobs. Other pages are unaffected. */
  const LATEST =
    document.body.hasAttribute("data-latest-page") &&
    window.IPD_LATEST_INFOPARK &&
    Array.isArray(window.IPD_LATEST_INFOPARK.ids)
      ? window.IPD_LATEST_INFOPARK
      : null;
  const latestIds = new Set(LATEST ? LATEST.ids.map(String) : []);
  const latestOrder = new Map(LATEST ? LATEST.ids.map((id, i) => [String(id), i]) : []);
  /* combined lists: "latest" = the picks first, in list order, then every other Infopark job. */
  const latestCombined = Boolean(LATEST && LATEST.combined);
  const initialView = new URLSearchParams(window.location.search).get("view");
  let latestScope = LATEST && (initialView === "more" || initialView === "picks") ? initialView : "latest";
  function matchesScope(job) {
    if (!LATEST) return true;
    const inList = latestIds.has(String(job.id));
    if (latestScope === "picks") return inList;
    if (latestScope === "more") return !inList && isInfoparkJob(job);
    return latestCombined ? inList || isInfoparkJob(job) : inList;
  }
  function pickRank(job) {
    const r = latestOrder.get(String(job.id));
    return r === undefined ? Number.POSITIVE_INFINITY : r;
  }
  const jobIndex = new Map(JOBS.map((job, index) => [job, index]));

  /* Approved community posts arrive asynchronously (js/community-jobs.js). */
  window.addEventListener("ipd:jobs-added", () => {
    JOBS.forEach((job, index) => jobIndex.set(job, index));
    try {
      render();
    } catch (err) {
      console.warn("Could not refresh with community jobs", err);
    }
  });

  let activeFilter = "all";
  const savedOnly = window.IPD_SAVED_ONLY === true;
  const saveActions = window.IPDJobActions || null;
  let savedSort = "recent";
  let savedRenderKey = "";
  let activeStatus = savedOnly ? "all" : "open";
  let activeTag = "all";
  let activeLocation = defaultLocation;
  let activeCompany = "all";
  let companyQuery = "";
  let searchQuery = "";
  let sortMode = "newest";
  let activePark = "all";
  let activePosted = "all";
  const activeCities = new Set();
  const activeSectors = new Set();
  let activeEducation = "all";
  let activeMode = "all";
  let activeEmpType = "all";
  let activeCompanyType = "all";
  let activeExp = "all";
  const activeYearSet = new Set();
  const activeSkills = new Set();
  let activeSalary = "all";
  let roleQuery = "";
  let visibleCount = PAGE_SIZE;
  /** @type {{ key: string, label: string, count: number }[]} */
  let companyCatalog = [];
  let suggestIndex = -1;

  /* ---------- date helpers ---------- */

  function formatDate(iso) {
    return window.IPDJobDeadline.formatDate(iso, { short: true });
  }

  function deadlineLabel(job) {
    return window.IPDJobDeadline.deadlineLabel(job, { short: true });
  }

  function isNew(job) {
    const posted = parseIso(job.postedDate);
    if (posted === null) return false;
    const ageMs = Date.now() - posted;
    return ageMs >= 0 && ageMs <= NEW_DAYS * DAY_MS;
  }

  /* ---------- misc helpers ---------- */

  function normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/(^|[^a-z0-9])\.net\b/g, "$1 dotnet ")
      .replace(/\b(asp|ado|vb)\.net\b/g, "$1 dotnet")
      .replace(/[^a-z0-9+#]+/g, " ")
      .trim();
  }

  /* ---------- search ----------
     Words match at the start of a word ("java" finds "Java", not "JavaScript"-only listings by accident of
     a longer word; "acc" finds "accountant"), short words (hr, qa, ai) must match a whole word, every query
     word must match, and common place / role spellings are treated as the same word. */
  const SYNONYMS = {
    bangalore: ["bengaluru"], bengaluru: ["bangalore"], blr: ["bangalore", "bengaluru"],
    trivandrum: ["thiruvananthapuram", "technopark", "tvm"], thiruvananthapuram: ["trivandrum"], tvm: ["trivandrum", "thiruvananthapuram"],
    kochi: ["cochin", "ernakulam", "kakkanad", "infopark"], cochin: ["kochi", "ernakulam"], ernakulam: ["kochi", "cochin"],
    calicut: ["kozhikode", "cyberpark"], kozhikode: ["calicut"], gurgaon: ["gurugram"], gurugram: ["gurgaon"],
    mysore: ["mysuru"], mysuru: ["mysore"], madras: ["chennai"], bombay: ["mumbai"],
    wfh: ["remote"], remote: ["wfh"], fresher: ["freshers", "entry", "trainee", "graduate"], freshers: ["fresher", "entry", "trainee"],
    intern: ["internship", "interns"], internship: ["intern", "interns"], interns: ["intern", "internship"],
    dev: ["developer", "development"], developer: ["dev", "engineer"], engineer: ["engineering"],
    accountant: ["accounts", "accounting"], accounts: ["accountant", "accounting"], accounting: ["accountant", "accounts"],
    js: ["javascript"], javascript: ["js"], react: ["reactjs"], reactjs: ["react"], node: ["nodejs"], nodejs: ["node"],
    qa: ["testing", "tester"], tester: ["qa", "testing"], testing: ["qa", "tester"],
    nurse: ["nursing"], nursing: ["nurse"], telecaller: ["telecalling", "telesales"], bpo: ["voice", "process"],
    hr: ["recruiter", "recruitment"], recruiter: ["hr", "recruitment", "talent"], ml: ["machine"], ai: ["artificial"],
    sales: ["business development", "bde"], bde: ["business", "sales"], dotnet: ["net"], net: ["dotnet"]
  };

  function queryWords(query) {
    return normalizeText(query).split(" ").filter(Boolean);
  }

  function wordVariants(word) {
    const out = new Set([word, ...(SYNONYMS[word] || []).flatMap((v) => normalizeText(v).split(" "))]);
    if (word.length > 3 && word.endsWith("s")) out.add(word.slice(0, -1));
    return [...out];
  }

  /* A token string " a b c " matches a variant when a word starts with it (whole word for 1–2 letters). */
  function tokensHave(tokens, variant) {
    return variant.length <= 2 ? tokens.includes(` ${variant} `) : tokens.includes(` ${variant}`);
  }

  function tokensOf(parts) {
    return ` ${normalizeText(parts.filter(Boolean).join(" "))} `;
  }

  function textMatches(parts, query) {
    const words = queryWords(query);
    if (!words.length) return true;
    const tokens = tokensOf(parts);
    return words.every((word) => wordVariants(word).some((v) => tokensHave(tokens, v)));
  }

  /* Searchable text per job, split by how much a hit there should count. */
  const searchFields = memo((job) => {
    const title = tokensOf(job.roles || []);
    const company = tokensOf([job.company]);
    const tags = tokensOf([...(job.tags || []), ...(job.skills || []), job.industry]);
    const rest = tokensOf([
      job.companyBlurb, job.location, job.address, job.employmentType, job.workMode, job.experienceRange,
      job.qualification, job.description, job.workDetails, job.email, job._q,
      ...(job._q ? [] : [job.companyDetails, ...(job.requirements || []), ...(job.responsibilities || [])])
    ]);
    return { title, company, tags, all: `${title}${company}${tags}${rest}` };
  });

  let searchWordsCache = { query: null, words: [] };
  function currentSearchWords() {
    if (searchWordsCache.query !== searchQuery) {
      searchWordsCache = { query: searchQuery, words: queryWords(searchQuery).map((w) => ({ w, vs: wordVariants(w) })) };
    }
    return searchWordsCache.words;
  }

  function searchScore(job) {
    const words = currentSearchWords();
    if (!words.length) return 0;
    const f = searchFields(job);
    let score = 0;
    for (const { w, vs } of words) {
      if (f.title.includes(` ${w} `)) score += 10;
      else if (vs.some((v) => tokensHave(f.title, v))) score += 7;
      else if (vs.some((v) => tokensHave(f.company, v))) score += 6;
      else if (vs.some((v) => tokensHave(f.tags, v))) score += 4;
      else score += 1;
    }
    const phrase = normalizeText(searchQuery);
    if (words.length > 1 && f.title.includes(` ${phrase}`)) score += 8;
    return score;
  }

  function initials(name) {
    const skip = new Set([
      "ltd",
      "pvt",
      "private",
      "limited",
      "llc",
      "inc",
      "opc",
      "p",
      "the",
      "and",
      "of",
      "india",
      "technologies",
      "technology",
      "solutions",
      "systems",
      "software",
      "services"
    ]);
    const parts = String(name || "?")
      .replace(/[().,&/]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .filter((part) => !skip.has(part.toLowerCase()) && !/^\d+$/.test(part));
    if (!parts.length) return "?";
    if (parts.length === 1) {
      return parts[0].replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "?";
    }
    return parts
      .slice(0, 4)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, "&#39;");
  }

  function employmentType(job) {
    return String(job.employmentType || job.workStatus || "").toLowerCase();
  }

  function vacancyCount(job) {
    const raw = job.vacancies;
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (typeof raw === "string" && raw.trim()) {
      const n = parseInt(raw.replace(/[^\d]/g, ""), 10);
      return Number.isFinite(n) ? n : 0;
    }
    return 0;
  }

  function vacancyLabel(job) {
    if (job.vacancyText) return String(job.vacancyText);
    const n = vacancyCount(job);
    if (n >= MASS_HIRING_MIN) return "100+";
    if (n > 0) return String(n);
    return "";
  }

  function isMassHiring(job) {
    if (vacancyCount(job) >= MASS_HIRING_MIN) return true;
    if (job.featured === true) return true;
    const text = String(job.vacancyText || "").toLowerCase();
    return text.includes("100+") || text.includes("100 +");
  }

  function isUrgentSpotlight(job) {
    return job.urgentSpotlight === true;
  }

  function isWalkInJob(job) {
    return Boolean(job.isWalkIn || job.walkin);
  }

  function isReferralJob(job) {
    return Boolean(job.isReferral || job.referral);
  }

  function referralWhatsAppHref(job) {
    const custom = String(job.referralMessage || "").trim();
    if (custom) {
      const phone = String(job.referralPhone || "918891454290").replace(/\D/g, "") || "918891454290";
      return `https://wa.me/${phone}?text=${encodeURIComponent(custom)}`;
    }
    const roles = (job.roles || [])
      .slice(0, 3)
      .map((role) => cardRoleLabel(role))
      .filter(Boolean);
    const page = `https://infoparkdaily.online${jobHref(job)}`;
    const lines = [
      "Hi InfoparkDaily, I want a referral for this job.",
      "",
      `Company: ${job.company || "Company"}`,
      `Role: ${roles.join(", ") || "Open role"}`,
      job.location ? `Location: ${job.location}` : "",
      page
    ].filter((line) => line !== "");
    return `https://wa.me/918891454290?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function walkInDateText(job) {
    return job.walkinDates || job.walkInDate || "";
  }

  const REMOTE_RE = /\bremote\b|work[\s-]*from[\s-]*home|\bwfh\b|work[\s-]*from[\s-]*anywhere|work[\s-]*at[\s-]*home/i;
  const HYBRID_RE = /\bhybrid\b/i;

  function workModeText(job) {
    return [job.workMode, job.employmentType, job.workStatus, job.location, ...(job.tags || []), ...(job.roles || [])]
      .filter(Boolean)
      .join(" ");
  }

  function isRemoteJob(job) {
    return REMOTE_RE.test(workModeText(job));
  }

  /** Remote / hybrid only when the listing says so; everything else counts as on-site. */
  const jobWorkMode = memo(jobWorkModeRaw);
  function jobWorkModeRaw(job) {
    const text = workModeText(job);
    if (REMOTE_RE.test(text)) return "remote";
    if (HYBRID_RE.test(text)) return "hybrid";
    return "onsite";
  }

  const jobEmpType = memo(jobEmpTypeRaw);
  function jobEmpTypeRaw(job) {
    const text = `${job.employmentType || ""} ${job.workStatus || ""} ${(job.roles || []).join(" ")}`;
    if (/apprentic/i.test(text)) return "apprenticeship";
    if (/\bintern(?:ship)?s?\b|\btrainee intern/i.test(text)) return "internship";
    if (/part[\s-]?time/i.test(text)) return "parttime";
    if (/contract|temporary|fixed[\s-]?term|\bftc\b|daily wage/i.test(text)) return "contract";
    return "fulltime";
  }

  const MNC_RE =
    /\b(amazon|google|microsoft|apple|meta|accenture|deloitte|kpmg|pwc|\bey\b|ernst|ibm|oracle|\bsap\b|capgemini|cognizant|infosys|tcs|tata consultancy|wipro|hcl|tech mahindra|\bust\b|ust global|quest global|nissan|hpe|hewlett|\bdell\b|\bhp\b|cisco|intel|nvidia|qualcomm|shell|bnp paribas|jp ?morgan|american express|nike|ntt data|conduent|\bexl\b|genpact|sutherland|concentrix|teleperformance|zoho|flipkart|stripe|visa inc|mastercard|siemens|bosch|honeywell|philips|abb|schneider|allianz|envestnet|ey gds|experian|h&r block|ibs software|hexaware|mphasis|ltimindtree|l&t|larsen|virtusa|cgi|nokia|ericsson|samsung|adobe|salesforce|servicenow|paypal|walmart|uber|hdfc|icici|axis bank|sbi card|tata|reliance|airtel|byju|swiggy|zomato|razorpay|freshworks)\b/i;

  const jobCompanyType = memo(jobCompanyTypeRaw);
  function jobCompanyTypeRaw(job) {
    const sectors = jobSectors(job);
    if (sectors.has("government")) return "government";
    if (sectors.has("healthcare")) return "healthcare";
    const who = `${job.company || ""} ${job.industry || ""}`;
    if (/academy|institute|college|university|school|edtech|education|learning|training|tuition|coaching/i.test(who)) return "education";
    if (MNC_RE.test(job.company || "")) return "mnc";
    return "other";
  }

  function matchesWorkMode(job) {
    return activeMode === "all" || jobWorkMode(job) === activeMode;
  }

  function matchesEmpType(job) {
    return activeEmpType === "all" || jobEmpType(job) === activeEmpType;
  }

  function matchesCompanyType(job) {
    return activeCompanyType === "all" || jobCompanyType(job) === activeCompanyType;
  }

  function isHospitalJob(job) {
    const ind = String(job.industry || "").toLowerCase();
    if (ind.includes("hospital") || ind.includes("healthcare")) return true;
    const tags = (job.tags || []).map((t) => String(t).toLowerCase());
    return tags.includes("hospital") || tags.includes("healthcare");
  }

  const isNonITJob = memo(isNonITJobRaw);
  function isNonITJobRaw(job) {
    const tags = (job.tags || []).map((t) => String(t).toLowerCase());
    const hay = [
      ...(job.roles || []),
      job.industry || "",
      job.workDetails || "",
      job.description || ""
    ]
      .join(" ")
      .toLowerCase();

    if (tags.some((t) => t === "non-it" || t === "non it" || t.includes("non-it"))) return true;

    const itTags = new Set(["it", "software", "engineering", "qa", "cloud", "ai", "data", "devops", "development"]);
    if (tags.some((t) => itTags.has(t))) return false;

    const nonItTags = new Set([
      "bpo",
      "support",
      "admin",
      "sales",
      "business",
      "marketing",
      "hr",
      "finance",
      "operations",
      "media",
      "insurance",
      "training"
    ]);
    if (tags.some((t) => nonItTags.has(t))) return true;

    return /\b(telecall|customer support|customer care|voice process|non[- ]?it|hr cum|human resource|accountant|receptionist|data entry|back office|business development|digital marketing|graphic designer|content creator|operations executive)\b/.test(
      hay
    );
  }

  const jobRegion = memo(jobRegionRaw);
  function jobRegionRaw(job) {
    const loc = String(job.location || "").toLowerCase();
    if (loc.includes("pan india") || loc.includes("pan-india") || job.alertSheet) return "Pan India";
    if (loc.includes("bangalore") || loc.includes("bengaluru")) return "Bangalore";
    if (loc.includes("infopark") && loc.includes("thrissur")) return "Infopark, Thrissur";
    if (loc.includes("infopark")) return "Infopark, Kochi";
    if (loc.includes("technopark")) return "Technopark, Trivandrum";
    if (loc.includes("cyberpark")) return "Cyberpark, Calicut";
    if (loc.includes("kochi")) return "Kochi";
    if (loc.includes("trivandrum")) return "Trivandrum";
    if (loc.includes("calicut") || loc.includes("kozhikode")) return "Calicut";
    if (loc.includes("angamaly")) return "Angamaly";
    if (loc.includes("thrissur")) return "Thrissur";
    if (loc.includes("palakkad")) return "Palakkad";
    if (loc.includes("malappuram") || loc.includes("kottakkal") || loc.includes("nilambur") || loc.includes("ponnani")) return "Malappuram";
    if (loc.includes("alappuzha")) return "Alappuzha";
    if (loc.includes("ernakulam") || loc.includes("edappally") || loc.includes("padivattom") || loc.includes("kakkanad")) return "Kochi";
    if (/\b(dubai|united arab|oman|united kingdom|\buk\b|derby|douglas|ibri)\b/.test(loc)) return "Outside India";
    if (/\b(hyderabad|chennai|pune|mumbai|powai|gurugram|gurgaon|noida|delhi|mohali|kolkata|ahmedabad|coimbatore|mysore|mysuru)\b/.test(loc)) return "Other India";
    return "Other Kerala";
  }

  /* ---------- filtering ---------- */

  function matchesFilter(job) {
    if (activeFilter === "all") return true;
    if (activeFilter === "masshiring") return isMassHiring(job);
    if (activeFilter === "referral") return isReferralJob(job);
    if (activeFilter === "walkin") return isWalkInJob(job);
    if (activeFilter === "remote") return isRemoteJob(job);
    if (activeFilter === "nonit") return isNonITJob(job);
    if (activeFilter === "hospital") return isHospitalJob(job);
    if (activeFilter === "verified") return Boolean(job.verified);
    if (activeFilter === "internship") {
      const type = employmentType(job);
      return type.includes("internship") || type.includes("apprenticeship");
    }
    if (activeFilter === "parttime") return jobEmpType(job) === "parttime";
    if (activeFilter === "contract") return jobEmpType(job) === "contract";
    if (activeFilter === "apprenticeship") return jobEmpType(job) === "apprenticeship";
    if (activeFilter === "fresher") return openToFreshers(job);
    if (activeFilter === "experienced") return openToExperienced(job);
    if (activeFilter === "both") return openToFreshers(job) && openToExperienced(job);
    return job.experience === activeFilter;
  }

  /* ---------- sector / education / experience ---------- */

  const GOVERNMENT_RE =
    /\bgovernment\b|\bgovt\.?\b|panchayat|municipal|\bpsc\b|\blsgd\b|national health mission|\bnhm\b|district (?:medical|collector)|kerala state|public service commission/i;
  // Public-sector undertakings and state/central government companies (park tenants are private).
  const PSU_RE =
    /kochi metro|\bkmrl\b|cochin shipyard|\bbpcl\b|\bfact\b|\bkseb\b|\bksidc\b|keltron|c-?dit\b|\bksrtc\b|hll lifecare|indian oil|\bongc\b|\bbsnl\b|cochin port|airports authority|\bcial\b|\bkinfra\b|india post|\bsbi\b|state bank of india|indian railways|\brrb\b/i;

  const jobSectors = memo(jobSectorsRaw);
  function jobSectorsRaw(job) {
    const tags = (job.tags || []).map((t) => String(t).toLowerCase());
    const who = `${job.company || ""} ${(job.tags || []).join(" ")}`;
    const kind = `${job.employmentType || ""} ${(job.roles || []).join(" ")} ${tags.join(" ")}`;
    const sectors = new Set();
    if (tags.includes("government") || GOVERNMENT_RE.test(who)) sectors.add("government");
    if (PSU_RE.test(job.company || "")) {
      sectors.add("psu");
      sectors.add("government");
    }
    if (/apprentic/i.test(kind)) sectors.add("apprenticeship");
    if (isHospitalJob(job) || /hospital|medical (?:centre|center|college|trust)|clinic|healthcare/i.test(job.company || "")) {
      sectors.add("healthcare");
    }
    const roleBlob = `${(job.roles || []).join(" ")} ${job.industry || ""} ${tags.join(" ")} ${job.jobFamily || ""} ${job.department || ""}`;
    if (/\bfinance\b|accountant|accounting|procure to pay|order to cash|record to report|\btaxation\b|\baudit\b/i.test(roleBlob)) {
      sectors.add("finance");
    }
    if (/\bsales\b|business development|\bbdm\b/i.test(roleBlob)) sectors.add("sales");
    if (/\bbpo\b|\bkpo\b|voice process|customer (?:service|support|care)|back office|shared services/i.test(roleBlob)) {
      sectors.add("bpo");
    }
    if (!sectors.has("healthcare") && !sectors.has("government") && !isNonITJob(job)) sectors.add("it");
    return sectors;
  }

  // Education levels are read only from what the listing states, never inferred from the role.
  const EDUCATION_PATTERNS = {
    sslc: /\bsslc\b|\b10th\b|matriculation|\bclass\s*10\b/i,
    plustwo: /\bplus\s*two\b|\b10\s*\+\s*2\b|\+2\b|\b12th\b|higher secondary|\bhsc\b/i,
    iti: /\biti\b|\bncvt\b|\bnctvt\b/i,
    diploma: /\bdiploma\b|\bgnm\b|\bd\.?\s?pharm\b/i,
    degree:
      /\bbachelor|\bgraduat|\bany degree\b|\bdegree\b|\bb\.?\s?(?:com|tech|sc|ca|ba|pharm|des|arch)\b|\bb\.e\b|\bmbbs\b|\bllb\b|\bbsc\b|\bbca\b|\bbba\b/i,
    pg: /\bmaster|\bpost\s?graduat|\bpg\b|\bmba\b|\bmha\b|\bmhrm\b|\bm\.?\s?(?:com|tech|sc|ca|pharm)\b|\bm\.e\b|\bmca\b/i
  };

  const educationText = memo(educationTextRaw);
  function educationTextRaw(job) {
    return [job._edu, job.qualification, job.experienceRange, ...(job.requirements || []), ...(job.roles || []), ...(job.tags || [])]
      .filter(Boolean)
      .join(" ");
  }

  function matchesSector(job) {
    if (activeSectors.size === 0) return true;
    const sectors = jobSectors(job);
    for (const sector of activeSectors) {
      if (sectors.has(sector)) return true;
    }
    return false;
  }

  function matchesEducation(job) {
    if (activeEducation === "all") return true;
    const text = educationText(job);
    if (activeEducation === "graduate") {
      return EDUCATION_PATTERNS.degree.test(text) || EDUCATION_PATTERNS.pg.test(text);
    }
    const pattern = EDUCATION_PATTERNS[activeEducation];
    return Boolean(pattern && pattern.test(text));
  }

  function openToFreshers(job) {
    const code = String(job.experience || "").toLowerCase();
    const range = String(job.experienceRange || job.experienceYears || "").toLowerCase();
    if (code === "fresher" || /\bfresher/.test(range)) return true;
    const years = jobYears(job);
    // "Both" with no number of years is not a fresher opening.
    return Boolean(years && years[0] < 1);
  }

  function openToExperienced(job) {
    const code = String(job.experience || "").toLowerCase();
    if (code === "experienced") return true;
    const years = jobYears(job);
    if (!years) return false;
    return years[0] >= 1 || years[1] > 1;
  }

  /* ---------- experience in years ----------
     Bands are 0, 1+, 2+, 3+, and 5+. A job sits in the band of its stated minimum:
     under 1 year is 0, 1 is 1+, 2 is 2+, 3–4 is 3+, and 5 or more is 5+.
     Jobs that state no years only match "Any". */
  const YEAR_BANDS = {
    "0": [0, 1],
    "1+": [1, 2],
    "2+": [2, 3],
    "3+": [3, 5],
    "5+": [5, 100]
  };
  const YEAR_LABELS = {
    "0": "0",
    "1+": "1+",
    "2+": "2+",
    "3+": "3+",
    "5+": "5+"
  };
  const YEAR_ALIASES = {
    "0-1": "0", "0-2": "0",
    "1-2": "1+",
    "2-3": "2+", "2-5": "2+",
    "3-5": "3+",
    "5-8": "5+", "5-10": "5+", "8-12": "5+", "10+": "5+", "12+": "5+"
  };
  const jobYears = memo((job) => {
    const text = String(job.experienceRange || job.experienceYears || "").toLowerCase().replace(/[–—]/g, "-");
    const code = String(job.experience || "").toLowerCase();
    if (!/\d/.test(text)) {
      if (code === "fresher" || /fresher|no experience|entry[\s-]?level|trainee|\bintern/.test(text)) return [0, 1];
      return null;
    }
    const months = /month/.test(text) && !/year|yr/.test(text);
    const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n <= 50);
    const scale = (n) => (months ? n / 12 : n);
    if (nums.length >= 2) return [scale(Math.min(nums[0], nums[1])), scale(Math.max(nums[0], nums[1]))];
    if (nums.length === 1) {
      const n = scale(nums[0]);
      // A minimum ("2+ years") is that level, not a range that runs up to 60.
      if (/\+|above|more than|minimum|min\.?\s|at least|over|onwards/.test(text)) return [n, n];
      if (/up ?to|under|below|less than|max/.test(text)) return [0, n];
      return [n, n];
    }
    if (code === "fresher") return [0, 1];
    return null;
  });

  function jobInYearBand(job, band) {
    const range = YEAR_BANDS[band];
    if (!range) return true;
    const years = jobYears(job);
    if (!years) return false;
    const floor = years[0];
    return floor >= range[0] && floor < range[1];
  }

  function matchesYears(job) {
    if (activeYearSet.size === 0) return true;
    for (const band of activeYearSet) {
      if (jobInYearBand(job, band)) return true;
    }
    return false;
  }

  function buildYearCounts() {
    if (!yearsBar) return;
    const open = parkJobs(JOBS).filter((job) => deadlineStatus(job) !== "expired");
    yearsBar.querySelectorAll("[data-years]").forEach((btn) => {
      const band = btn.dataset.years;
      if (!YEAR_BANDS[band]) return;
      const n = open.filter((job) => jobInYearBand(job, band)).length;
      btn.textContent = `${YEAR_LABELS[band]} (${n})`;
    });
  }

  function matchesExp(job) {
    if (activeExp === "fresher") return openToFreshers(job);
    if (activeExp === "experienced") return openToExperienced(job);
    return true;
  }

  function matchesRole(job) {
    if (!roleQuery) return true;
    return textMatches(
      [...(job.roles || []), job.company, job.companyBlurb, ...(job.tags || []), ...(job.skills || [])],
      roleQuery
    );
  }

  function matchesStatus(job) {
    const status = deadlineStatus(job);
    if (activeStatus === "all") return true;
    if (activeStatus === "open") return status !== "expired";
    return status === activeStatus;
  }

  function matchesTag(job) {
    if (activeTag === "all") return true;
    return (job.tags || []).some((tag) => String(tag).toLowerCase() === activeTag);
  }

  const LOCATION_REGIONS = [
    "Infopark, Kochi", "Technopark, Trivandrum", "Infopark, Thrissur", "Cyberpark, Calicut",
    "Kochi", "Trivandrum", "Calicut", "Thrissur", "Palakkad", "Malappuram", "Angamaly", "Alappuzha",
    "Bangalore", "Other India", "Other Kerala", "Outside India", "Pan India"
  ];

  function regionsForJob(job) {
    const hit = new Set([jobRegion(job)]);
    LOCATION_REGIONS.forEach((region) => {
      if (jobMatchesRegion(job, region)) hit.add(region);
    });
    hit.delete("");
    return hit;
  }

  function jobMatchesRegion(job, region) {
    if (!region || region === "all") return true;
    if (jobRegion(job) === region) return true;
    const loc = String(job.location || "").toLowerCase();
    if (region === "Infopark, Kochi") return loc.includes("infopark") && !/thrissur|koratty/.test(loc);
    if (region === "Infopark, Thrissur") return loc.includes("infopark") && /thrissur|koratty/.test(loc);
    if (region === "Technopark, Trivandrum") return loc.includes("technopark");
    if (region === "Cyberpark, Calicut") return loc.includes("cyberpark");
    if (region === "Kochi") return /kochi|cochin|ernakulam|kakkanad|edappally|padivattom/.test(loc) || (loc.includes("infopark") && !/thrissur|koratty/.test(loc));
    if (region === "Trivandrum") return /trivandrum|thiruvananthapuram|technopark/.test(loc);
    if (region === "Calicut") return /calicut|kozhikode|cyberpark/.test(loc);
    if (region === "Thrissur") return /thrissur|koratty/.test(loc);
    if (region === "Palakkad") return /palakkad|palghat/.test(loc);
    if (region === "Malappuram") return /malappuram|kottakkal|nilambur|ponnani/.test(loc);
    if (region === "Angamaly") return loc.includes("angamaly");
    if (region === "Alappuzha") return loc.includes("alappuzha");
    if (region === "Bangalore") return /bangalore|bengaluru/.test(loc);
    if (region === "Other India") return /\b(hyderabad|chennai|pune|mumbai|powai|gurugram|gurgaon|noida|delhi|mohali|kolkata|ahmedabad|coimbatore|mysore|mysuru)\b/.test(loc);
    if (region === "Outside India") return /\b(dubai|united arab|oman|united kingdom|\buk\b|derby|douglas|ibri)\b/.test(loc);
    if (region === "Pan India") return loc.includes("pan india") || loc.includes("pan-india");
    return loc.includes(String(region).toLowerCase());
  }

  function matchesLocation(job) {
    if (activeLocation === "all") return true;
    return jobMatchesRegion(job, activeLocation);
  }

  function matchesPark(job) {
    if (activePark === "all") return true;
    const region = jobRegion(job).toLowerCase();
    if (activePark === "infopark") return region.includes("infopark");
    if (activePark === "technopark") return region.includes("technopark");
    if (activePark === "cyberpark") return region.includes("cyberpark");
    return true;
  }

  const CITY_PATTERNS = {
    kochi: /kochi|cochin|ernakulam|kakkanad|edappally|vyttila|aluva|kalamassery|thripunithura|tripunithura|perumbavoor|angamaly|vaduthala|ponnurunni|palarivattom|smartcity/,
    trivandrum: /trivandrum|thiruvananthapuram|technopark|kazhakoottam|kazhakkoottam|karyavattom|eanchakkal|technocity|\btvm\b/,
    kozhikode: /kozhikode|calicut|cyberpark/,
    thrissur: /thrissur|koratty/,
    kannur: /kannur/,
    kollam: /kollam|quilon/,
    palakkad: /palakkad|palghat/,
    bangalore: /bangalore|bengaluru/,
    chennai: /chennai/,
    hyderabad: /hyderabad/,
    pune: /\bpune\b/,
    mumbai: /mumbai|powai/,
    delhi: /\bdelhi\b/,
    noida: /noida/,
    gurugram: /gurugram|gurgaon/,
    jaipur: /jaipur/,
    coimbatore: /coimbatore/,
    kolkata: /kolkata|calcutta/,
    ahmedabad: /ahmedabad/,
    mysore: /mysore|mysuru/
  };
  const CITY_LABELS = {
    kochi: "Kochi", trivandrum: "Trivandrum", kozhikode: "Kozhikode", thrissur: "Thrissur", kannur: "Kannur",
    kollam: "Kollam", palakkad: "Palakkad",
    bangalore: "Bangalore", chennai: "Chennai", hyderabad: "Hyderabad", pune: "Pune", mumbai: "Mumbai",
    delhi: "Delhi", noida: "Noida", gurugram: "Gurugram", jaipur: "Jaipur", coimbatore: "Coimbatore",
    kolkata: "Kolkata", ahmedabad: "Ahmedabad", mysore: "Mysore"
  };

  function cityTextMatches(text, city) {
    if (CITY_PATTERNS[city].test(text)) return true;
    // Infopark is Kochi unless the listing is for Infopark Thrissur (Koratty)
    return city === "kochi" && text.includes("infopark") && !/thrissur|koratty/.test(text);
  }

  const cityCache = new WeakMap();
  function jobInCity(job, city) {
    let byCity = cityCache.get(job);
    if (!byCity) {
      byCity = {};
      cityCache.set(job, byCity);
    }
    if (!(city in byCity)) byCity[city] = jobInCityRaw(job, city);
    return byCity[city];
  }

  function jobInCityRaw(job, city) {
    const loc = String(job.location || "").toLowerCase();
    if (Object.keys(CITY_PATTERNS).some((c) => cityTextMatches(loc, c))) return cityTextMatches(loc, city);
    // Address often lists every company office, so only use it when the location names no city
    return cityTextMatches(String(job.address || "").toLowerCase(), city);
  }

  function matchesCity(job) {
    if (activeCities.size === 0) return true;
    for (const city of activeCities) {
      if (CITY_PATTERNS[city] && jobInCity(job, city)) return true;
    }
    return false;
  }

  function buildCityCounts() {
    if (!cityBar) return;
    const open = parkJobs(JOBS).filter((job) => deadlineStatus(job) !== "expired");
    cityBar.querySelectorAll("[data-city]").forEach((btn) => {
      const city = btn.dataset.city;
      if (!CITY_PATTERNS[city]) return;
      const n = open.filter((job) => jobInCity(job, city)).length;
      btn.textContent = `${CITY_LABELS[city]} (${n})`;
    });
  }

  function matchesPosted(job) {
    if (activePosted === "all") return true;
    const posted = parseIso(job.postedDate);
    if (posted === null) return false;
    const today = todayStart();
    if (activePosted === "today") return posted >= today;
    if (activePosted === "3days") return posted >= today - 2 * DAY_MS;
    if (activePosted === "week") return posted >= today - 6 * DAY_MS;
    if (activePosted === "2weeks") return posted >= today - 13 * DAY_MS;
    if (activePosted === "month") return posted >= today - 29 * DAY_MS;
    return true;
  }

  const SALARY_BANDS = {
    under3: [0, 3],
    "3-6": [3, 6],
    "6-10": [6, 10],
    "10-20": [10, 20],
    "20+": [20, 200]
  };
  const SALARY_LABELS = {
    under3: "Under ₹3 LPA",
    "3-6": "₹3–6 LPA",
    "6-10": "₹6–10 LPA",
    "10-20": "₹10–20 LPA",
    "20+": "₹20 LPA+"
  };

  const jobSalaryLakhs = memo(jobSalaryLakhsRaw);
  function jobSalaryLakhsRaw(job) {
    const raw = String(job.salary || job.salaryRange || "").trim();
    if (!raw) return null;
    const text = raw.replace(/[–—]/g, "-").replace(/,/g, "");
    const lower = text.toLowerCase();
    if ((/\$|\busd\b|\beur\b|\bgbp\b/.test(lower)) && !/₹|inr|\blpa\b|lakhs?|lacs?/.test(lower)) return null;
    const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0 && n < 100000000);
    if (!nums.length) return null;
    const annualWords = /\blpa\b|lakhs?|lacs?|per annum|per year|annum|yearly|\/\s*year/.test(lower);
    const toLpa = (n) => {
      if (n >= 100000) return n / 100000;
      // 28,000 or 45,000 with no "LPA" is a monthly rupee salary, not 45000 LPA.
      if (!annualWords && n >= 1000 && n < 100000) return (n * 12) / 100000;
      return n;
    };
    const vals = nums.map(toLpa).filter((n) => n > 0 && n <= 200);
    if (!vals.length) return null;
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    if (/\+|above|more than|minimum|at least|over/.test(lower) && vals.length === 1) return [lo, 200];
    if (/up ?to|under|below|less than|max/.test(lower) && vals.length === 1) return [0, hi];
    return [lo, hi];
  }

  function matchesSalary(job) {
    if (activeSalary === "all") return true;
    const band = SALARY_BANDS[activeSalary];
    if (!band) return true;
    const pay = jobSalaryLakhs(job);
    if (!pay) return false;
    return pay[0] <= band[1] && pay[1] >= band[0];
  }

  const SKILL_PATTERNS = {
    java: /\bjava\b(?!script)/i,
    python: /\bpython\b/i,
    javascript: /\bjavascript\b|\btypescript\b|\bnode\.?js\b/i,
    react: /\breact(?:\.js|js)?\b/i,
    angular: /\bangular\b/i,
    dotnet: /\.net\b|\bdotnet\b|\bc#\b|\basp\.net\b/i,
    sql: /\bsql\b/i,
    sap: /\bsap\b/i,
    aws: /\baws\b/i,
    devops: /\bdevops\b|\bkubernetes\b|\bdocker\b/i,
    excel: /\bexcel\b/i,
    salesforce: /\bsalesforce\b/i
  };
  const SKILL_LABELS = {
    java: "Java", python: "Python", javascript: "JavaScript", react: "React", angular: "Angular",
    dotnet: ".NET / C#", sql: "SQL", sap: "SAP", aws: "AWS", devops: "DevOps", excel: "Excel", salesforce: "Salesforce"
  };

  const skillText = memo(skillTextRaw);
  function skillTextRaw(job) {
    return [job.roles, job.skills, job.requirements, job.tags]
      .flat()
      .concat(job.qualification || "", job.experienceRange || "", job.companyBlurb || "")
      .filter(Boolean)
      .join(" ");
  }

  function matchesSkill(job) {
    if (activeSkills.size === 0) return true;
    const text = skillText(job);
    for (const skill of activeSkills) {
      const pattern = SKILL_PATTERNS[skill];
      if (pattern && pattern.test(text)) return true;
    }
    return false;
  }

  function companySlug(name) {
    return String(name || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function companyKey(job) {
    return companySlug(job.company);
  }

  function companyLabelFromSlug(slug) {
    if (!slug || slug === "all") return "";
    const hit = companyCatalog.find((item) => item.key === slug);
    return hit ? hit.label : slug;
  }

  function matchesCompany(job) {
    if (activeCompany !== "all") return companyKey(job) === activeCompany;
    if (!companyQuery) return true;
    return String(job.company || "").toLowerCase().includes(companyQuery);
  }

  /** Open roles for a company slug (ignores location / park scope). */
  function companyOpenJobs(slug) {
    if (!slug || slug === "all") return [];
    return JOBS.filter((job) => companyKey(job) === slug && deadlineStatus(job) !== "expired");
  }

  /**
   * Pan-India employers (e.g. Amazon) do not match Infopark/Kochi-only filters.
   * When a company is selected from the URL or picker, widen scope so listings appear.
   */
  function widenScopeForCompanyIfNeeded() {
    if (activeCompany === "all") return false;
    if (companyOpenJobs(activeCompany).length === 0) return false;
    if (filteredJobs().length > 0) return false;

    const hadScope =
      activeLocation !== "all" || activePark !== "all" || activeCities.size > 0 || defaultLocation !== "all";
    if (!hadScope) return false;

    activeLocation = "all";
    activePark = "all";
    activeCities.clear();
    if (locationSelect) locationSelect.value = "all";

    const syncGroup = (bar, attr, value) => {
      if (!bar) return;
      bar.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
        const isActive = btn.dataset[attr] === value;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    };
    syncGroup(parkBar, "park", "all");
    syncMulti(cityBar, "city", activeCities);
    syncHeroParkButtons();
    syncUrlFromFilters();
    return true;
  }

  function locationSlug(region) {
    return companySlug(region);
  }

  function locationFromSlug(slug) {
    if (!slug || slug === "all" || !locationSelect) return "all";
    const match = [...locationSelect.options].find((opt) => locationSlug(opt.value) === slug);
    return match ? match.value : "all";
  }

  function syncUrlFromFilters() {
    const params = new URLSearchParams();
    if (activeCompany !== "all") params.set("company", activeCompany);
    if (activeLocation !== "all") params.set("location", locationSlug(activeLocation));
    if (activeStatus !== "open") params.set("status", activeStatus);
    if (activeFilter !== "all") params.set("type", activeFilter);
    if (activeTag !== "all") params.set("tag", activeTag);
    if (sortMode !== "newest") params.set("sort", sortMode);
    if (searchQuery) params.set("q", searchQuery);
    if (activePark !== "all") params.set("park", activePark);
    if (activePosted !== "all") params.set("posted", activePosted);
    if (activeCities.size) params.set("city", [...activeCities].join(","));
    if (activeSectors.size) params.set("sector", [...activeSectors].join(","));
    if (activeEducation !== "all") params.set("edu", activeEducation);
    if (activeMode !== "all") params.set("mode", activeMode);
    if (activeEmpType !== "all") params.set("emp", activeEmpType);
    if (activeCompanyType !== "all") params.set("ctype", activeCompanyType);
    if (activeExp !== "all") params.set("exp", activeExp);
    if (activeYearSet.size) params.set("years", [...activeYearSet].join(","));
    if (activeSkills.size) params.set("skill", [...activeSkills].join(","));
    if (activeSalary !== "all") params.set("pay", activeSalary);
    if (roleQuery) params.set("role", roleQuery);
    if (LATEST && latestScope !== "latest") params.set("view", latestScope);

    const qs = params.toString();
    const path = window.location.pathname || "/jobs/";
    const next = qs ? `${path}?${qs}` : path;
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== next) {
      window.history.replaceState({ jobsFilter: true }, "", next);
    }
    if (shareHint) {
      shareHint.hidden =
        activeCompany === "all" && activeLocation === "all" && !searchQuery && !companyQuery;
    }
  }

  function applyFiltersFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const companyParam = companySlug(params.get("company") || "");
      const locationParam = companySlug(params.get("location") || "");
      const statusParam = (params.get("status") || "").trim().toLowerCase();
      const typeParam = (params.get("type") || "").trim().toLowerCase();
      const tagParam = (params.get("tag") || "").trim().toLowerCase();
      const sortParam = (params.get("sort") || "").trim().toLowerCase();
      const qParam = (params.get("q") || "").trim();
      const parkParam = (params.get("park") || "").trim().toLowerCase();
      const postedParam = (params.get("posted") || "").trim().toLowerCase();
      const cityParam = (params.get("city") || "").trim().toLowerCase();

      if (companyParam) {
        const match = companyCatalog.find((item) => {
          const val = item.key;
          const label = companySlug(item.label);
          return (
            val === companyParam ||
            val.includes(companyParam) ||
            label.includes(companyParam) ||
            companyParam.includes(val)
          );
        });
        if (match) {
          selectCompany(match.key, match.label, false);
        }
      }

      if (locationParam && locationSelect) {
        const loc = locationFromSlug(locationParam);
        if (loc !== "all") {
          locationSelect.value = loc;
          activeLocation = loc;
        }
      }

      if (statusParam && ["open", "closing", "expired", "all"].includes(statusParam)) {
        activeStatus = statusParam;
      }
      const knownTypes = [
        "all",
        "masshiring",
        "referral",
        "walkin",
        "fresher",
        "remote",
        "nonit",
        "experienced",
        "both",
        "internship",
        "parttime",
        "contract",
        "apprenticeship",
        "verified"
      ];
      if (typeParam && knownTypes.includes(typeParam)) activeFilter = typeParam;
      if (tagParam) activeTag = tagParam;
      if (parkParam && ["infopark", "technopark", "cyberpark"].includes(parkParam)) activePark = parkParam;
      if (postedParam && ["today", "3days", "week", "2weeks", "month"].includes(postedParam)) activePosted = postedParam;
      readMultiParam(cityParam, (value) => Boolean(CITY_PATTERNS[value]), activeCities);
      const sectorParam = (params.get("sector") || "").trim().toLowerCase();
      const eduParam = (params.get("edu") || "").trim().toLowerCase();
      const expParam = (params.get("exp") || "").trim().toLowerCase();
      const sectorKeys = new Set(["government", "psu", "apprenticeship", "it", "healthcare", "finance", "sales", "bpo"]);
      readMultiParam(sectorParam, (value) => sectorKeys.has(value), activeSectors);
      if (eduParam === "graduate" || EDUCATION_PATTERNS[eduParam]) activeEducation = eduParam;
      const modeParam = (params.get("mode") || params.get("view") || "").trim().toLowerCase();
      const empParam = (params.get("emp") || "").trim().toLowerCase();
      const ctypeParam = (params.get("ctype") || "").trim().toLowerCase();
      if (["remote", "hybrid", "onsite"].includes(modeParam)) activeMode = modeParam;
      if (modeParam === "wfh") activeMode = "remote";
      if (["fulltime", "parttime", "contract", "internship", "apprenticeship"].includes(empParam)) activeEmpType = empParam;
      if (["mnc", "healthcare", "education", "government", "other"].includes(ctypeParam)) activeCompanyType = ctypeParam;
      if (["fresher", "experienced"].includes(expParam)) activeExp = expParam;
      const yearsParam = (params.get("years") || "").trim();
      activeYearSet.clear();
      yearsParam.split(",").map((part) => part.trim().toLowerCase()).forEach((value) => {
        const band = YEAR_BANDS[value] ? value : YEAR_ALIASES[value];
        if (band) activeYearSet.add(band);
      });
      readMultiParam(params.get("skill") || "", (value) => Boolean(SKILL_PATTERNS[value]), activeSkills);
      const payParam = (params.get("pay") || "").trim();
      if (SALARY_BANDS[payParam]) activeSalary = payParam;
      roleQuery = (params.get("role") || "").trim().toLowerCase();
      if (sortParam) {
        sortMode = sortParam;
        if (sortSelect) sortSelect.value = sortParam;
      }
      if (qParam) {
        searchQuery = qParam.toLowerCase();
        if (searchInput) searchInput.value = qParam;
      }

      const syncGroup = (bar, attr, value) => {
        if (!bar) return;
        bar.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
          const isActive = btn.dataset[attr] === value;
          btn.classList.toggle("is-active", isActive);
          btn.setAttribute("aria-pressed", isActive ? "true" : "false");
        });
      };
      syncGroup(filterBar, "filter", activeFilter);
      syncGroup(statusBar, "status", activeStatus);
      syncGroup(tagBar, "tag", activeTag);
      syncGroup(parkBar, "park", activePark);
      syncGroup(postedBar, "posted", activePosted);
      syncMulti(cityBar, "city", activeCities);
      syncMulti(sectorBar, "sector", activeSectors);
      syncGroup(educationBar, "education", activeEducation);
      syncGroup(workModeBar, "mode", activeMode);
      syncGroup(empTypeBar, "emptype", activeEmpType);
      syncGroup(companyTypeBar, "ctype", activeCompanyType);
      syncMulti(yearsBar, "years", activeYearSet);
      syncMulti(skillBar, "skill", activeSkills);
      syncGroup(salaryBar, "salary", activeSalary);
      syncViewTabs();
      syncQuickBar();
      widenScopeForCompanyIfNeeded();
    } catch (_e) {
      /* ignore bad query */
    }
  }

  function matchesSearch(job) {
    if (!searchQuery) return true;
    const words = currentSearchWords();
    if (!words.length) return true;
    const all = searchFields(job).all;
    return words.every(({ vs }) => vs.some((v) => tokensHave(all, v)));
  }

  function deadlineSortValue(job) {
    const ts = parseIso(job.applyDeadline);
    return ts === null ? Number.POSITIVE_INFINITY : ts;
  }

  const portalListingId = memo(portalListingIdRaw);
  function portalListingIdRaw(job) {
    const fromId = String(job.id || "").match(/-(\d{4,})$/);
    if (fromId) return Number(fromId[1]);
    const blob = [
      job.applyLink,
      job.howToApply,
      (job.officialLinks && (job.officialLinks.infoparkJob || job.officialLinks.technoparkJob)) || ""
    ].join(" ");
    const fromUrl = blob.match(/\/(?:details\/\d+\/|job-details\/)(\d+)/i);
    return fromUrl ? Number(fromUrl[1]) : 0;
  }

  function pinRank(job) {
    const n = Number(job.pinOrder);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function isInfoparkJob(job) {
    return jobRegion(job).toLowerCase().includes("infopark") || job.infoparkVerified === true || job.source === "Infopark";
  }

  // Listing order: Infopark jobs always lead (latest first), then everything else.
  // A priority-one pin can only jump the queue when it is itself an Infopark job.
  function groupRank(job) {
    if (!isInfoparkJob(job)) return 2;
    return pinRank(job) === 1 ? 0 : 1;
  }

  function comparePin(a, b) {
    return groupRank(a) - groupRank(b);
  }

  function newestFirst(a, b) {
    const posted = String(b.postedDate || "").localeCompare(String(a.postedDate || ""));
    if (posted !== 0) return posted;
    const portal = portalListingId(b) - portalListingId(a);
    if (portal !== 0) return portal;
    return (jobIndex.get(a) ?? 0) - (jobIndex.get(b) ?? 0);
  }

  function filteredJobs() {
    if (savedOnly && saveActions) {
      const byId = new Map(JOBS.map((job) => [String(job.id), job]));
      const list = saveActions.savedIds().map((id) => byId.get(id)).filter(Boolean);
      if (savedSort === "deadline") {
        const rank = (job) => (deadlineStatus(job) === "expired" ? 1 : 0);
        list.sort((a, b) => rank(a) - rank(b) || deadlineSortValue(a) - deadlineSortValue(b));
      }
      return list;
    }
    const list = JOBS.filter(
      (job) =>
        matchesScope(job) &&
        matchesFilter(job) &&
        matchesStatus(job) &&
        matchesTag(job) &&
        matchesLocation(job) &&
        matchesCompany(job) &&
        matchesSearch(job) &&
        matchesPark(job) &&
        matchesCity(job) &&
        matchesPosted(job) &&
        matchesSector(job) &&
        matchesEducation(job) &&
        matchesWorkMode(job) &&
        matchesEmpType(job) &&
        matchesCompanyType(job) &&
        matchesExp(job) &&
        matchesYears(job) &&
        matchesSalary(job) &&
        matchesSkill(job) &&
        matchesRole(job)
    );

    /* With a search, the best matches lead (title > company > skills/tags > description) on the default sort. */
    const ranked = Boolean(searchQuery) && sortMode === "newest";
    const scores = ranked ? new Map(list.map((job) => [job, searchScore(job)])) : null;

    const expiredWeight = (job) =>
      activeStatus === "expired"
        ? 0
        : deadlineStatus(job) === "expired"
          ? 1
          : 0;

    /* Work-from-home and internship views are "what's new" feeds: plain latest-first,
       without the Infopark-first grouping or urgent pins used on the main list. */
    const latestFeed = activeMode === "remote" || activeEmpType === "internship";

    list.sort((a, b) => {
      const sink = expiredWeight(a) - expiredWeight(b);
      if (sink !== 0) return sink;

      if (LATEST && latestScope !== "more") {
        const ra = pickRank(a);
        const rb = pickRank(b);
        if (ra !== rb) return ra < rb ? -1 : 1;
        if (ra !== Number.POSITIVE_INFINITY) return 0;
      }

      if (scores) {
        const diff = scores.get(b) - scores.get(a);
        if (diff !== 0) return diff;
      }

      if (latestFeed && sortMode === "newest") {
        /* Same day → most recently added first (new jobs are inserted at the top of JOBS). */
        return String(b.postedDate || "").localeCompare(String(a.postedDate || "")) || (jobIndex.get(a) ?? 0) - (jobIndex.get(b) ?? 0);
      }

      const pin = comparePin(a, b);
      if (pin !== 0) return pin;

      if (sortMode === "deadline") {
        return deadlineSortValue(a) - deadlineSortValue(b);
      }
      if (sortMode === "closing") {
        const la = daysLeft(a);
        const lb = daysLeft(b);
        const va = la === null || la < 0 ? Number.POSITIVE_INFINITY : la;
        const vb = lb === null || lb < 0 ? Number.POSITIVE_INFINITY : lb;
        if (va !== vb) return va - vb;
        return newestFirst(a, b);
      }
      if (sortMode === "company") {
        return String(a.company || "").localeCompare(String(b.company || ""));
      }
      if (sortMode === "roles") {
        return (b.roles || []).length - (a.roles || []).length;
      }
      // Urgent/community alerts first on default sort, then latest posted.
      const urg = (b.urgentHiring ? 1 : 0) - (a.urgentHiring ? 1 : 0);
      if (urg !== 0) return urg;
      return newestFirst(a, b);
    });

    return list;
  }

  /* ---------- rendering ---------- */

  function jobHref(job) {
    const id = job.id || String(job.company || "").toLowerCase().replace(/\s+/g, "-");
    return `/job/${encodeURIComponent(id)}`;
  }

  function assetUrl(path) {
    if (!path) return "";
    const value = String(path);
    if (/^(https?:|data:|mailto:|tel:|\/\/)/i.test(value)) return value;
    return `/${value.replace(/^\.?\//, "")}`;
  }

  function logoBlock(job, sizeClass) {
    const mark = initials(job.company);
    const size = sizeClass ? ` ${sizeClass}` : "";
    // Letter-only marks — do not render real company logo images on job cards.
    return `
      <div class="job-logo-wrap job-logo-wrap--text${size}" data-initials="${escapeAttr(mark)}" aria-hidden="true">
        <span class="job-logo-fallback">${escapeHtml(mark)}</span>
      </div>
    `;
  }

  function massHiringBadgeHtml() {
    return `
      <span class="job-badge job-badge--mass-hiring" title="100 or more open positions">
        <svg class="job-badge-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
          <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
        </svg>
        100+ Vacancies
      </span>
    `;
  }

  function massHiringRibbonHtml() {
    return `<span class="job-mass-ribbon" aria-label="Mass hiring">🔥 100+ Hiring</span>`;
  }

  function cardToplineHtml(job, mass, expired) {
    if (expired || !mass) return "";
    return `
      <div class="job-card-topline">
        ${massHiringRibbonHtml()}
      </div>
    `;
  }

  /** Card preview: short role title only (full details on job page). */
  function cardRoleLabel(role) {
    return String(role || "").split("—")[0].trim();
  }

  function shortCardText(value, maxLen) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    if (!text) return "";
    if (text.length <= maxLen) return text;
    return `${text.slice(0, Math.max(0, maxLen - 1)).trim()}…`;
  }

  function cardBlurb(job) {
    if (isReferralJob(job)) {
      return shortCardText(job.referralLabel || "Referral opportunity via InfoparkDaily", 96);
    }
    if (isWalkInJob(job)) {
      const date = walkInDateText(job);
      const time = job.walkinTime ? String(job.walkinTime).replace(/\s+onwards$/i, "") : "";
      // Vacancy count is already shown via mass badge / ribbon — don't repeat "100+" in the blurb.
      const bits = [date ? `Walk-in ${date}` : "Walk-in drive", time].filter(Boolean).join(" · ");
      return shortCardText(bits, 96);
    }
    return shortCardText(job.companyBlurb || job.description || "", 96);
  }

  function rolesListHtml(roles, limit) {
    const list = (roles || []).map(cardRoleLabel).filter(Boolean);
    const shown = typeof limit === "number" ? list.slice(0, limit) : list;
    const extra = typeof limit === "number" ? Math.max(0, list.length - limit) : 0;
    const items = shown.map((role) => `<li>${escapeHtml(role)}</li>`).join("");
    const more =
      extra > 0 ? `<li class="job-roles-more">+${extra} more role${extra > 1 ? "s" : ""}</li>` : "";
    return `<ul class="job-roles">${items}${more}</ul>`;
  }

  function deadlinePill(job) {
    const status = deadlineStatus(job);
    const label = deadlineLabel(job);
    if (!label) return "";
    return `<span class="job-deadline-pill job-deadline-pill--${status}">${escapeHtml(label)}</span>`;
  }

  function postedAgo(iso) {
    const ts = parseIso(iso);
    if (ts === null) return iso ? `Posted ${formatDate(iso)}` : "";
    const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (mins < 2) return "Posted just now";
    if (mins < 60) return `Posted ${mins} minutes ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `Posted ${hours} hour${hours === 1 ? "" : "s"} ago`;
    const days = Math.round(hours / 24);
    if (days < 14) return `Posted ${days} day${days === 1 ? "" : "s"} ago`;
    return `Posted ${formatDate(iso)}`;
  }

  function salaryText(job) {
    const value = String(job.salary || job.salaryRange || "").trim();
    return value || "Not disclosed";
  }

  function typeText(job) {
    const raw = String(job.employmentType || job.workStatus || "Full-time").trim();
    if (/intern/i.test(raw)) return "Internship";
    if (/part/i.test(raw)) return "Part Time";
    if (/contract/i.test(raw)) return "Contract";
    if (/remote/i.test(raw)) return "Remote";
    return raw.replace(/-/g, " ");
  }

  function renderFeaturedCard(job) {
    const exp = job.experience || "both";
    const badgeLabel = EXP_LABELS[exp] || EXP_LABELS.both;
    const role = shortCardText(cardRoleLabel((job.roles || [])[0] || "Hiring"), 52);
    const walkDate = walkInDateText(job);
    const openings = vacancyLabel(job) || "100+";
    return `
      <article class="job-featured-card">
        <span class="job-featured-flag">🔥 MASS HIRING</span>
        <header class="job-featured-head">
          ${logoBlock(job, "job-logo-wrap--lg")}
          <div class="job-featured-meta">
            <p class="job-featured-company">${escapeHtml(job.company || "")}</p>
            <h3 class="job-featured-role">${escapeHtml(role)}</h3>
            <p class="job-featured-location">${escapeHtml(shortCardText(job.location || "", 48))}</p>
          </div>
        </header>
        <ul class="job-featured-facts">
          ${
            job.industry
              ? `<li><span>Industry</span><strong>${escapeHtml(shortCardText(job.industry, 36))}</strong></li>`
              : ""
          }
          <li><span>Experience</span><strong>${escapeHtml(shortCardText(job.experienceRange || job.experienceYears || badgeLabel, 28))}</strong></li>
          <li><span>Openings</span><strong>${escapeHtml(openings)} Openings</strong></li>
          ${
            isWalkInJob(job)
              ? `<li><span>Walk-in</span><strong>${escapeHtml(shortCardText(walkDate || "Available", 28))}</strong></li>`
              : ""
          }
        </ul>
        <div class="job-featured-aside">
          <div class="job-featured-badges">
            ${massHiringBadgeHtml()}
            ${isReferralJob(job) ? `<span class="job-badge job-badge--referral">Referral</span>` : ""}
            ${isWalkInJob(job) ? `<span class="job-badge job-badge--walkin">Walk-In Available</span>` : ""}
          </div>
          <footer class="job-featured-actions">
            <a class="btn btn-secondary" href="${escapeAttr(jobHref(job))}">View Details</a>
          </footer>
        </div>
      </article>
    `;
  }

  function renderUrgentSpotlightCard(job) {
    const role = shortCardText(cardRoleLabel((job.roles || [])[0] || "Open role"), 56);
    const badge = String(job.alertBadge || "Immediate joiners").trim();
    return `
      <article class="job-urgent-spotlight-card" role="listitem">
        <div class="job-urgent-spotlight-card-main">
          ${logoBlock(job)}
          <div class="job-urgent-spotlight-card-copy">
            <p class="job-urgent-spotlight-card-company">${escapeHtml(job.company || "")}</p>
            <h3 class="job-urgent-spotlight-card-role">
              <a href="${escapeAttr(jobHref(job))}">${escapeHtml(role)}</a>
            </h3>
            <p class="job-urgent-spotlight-card-meta">${escapeHtml(
              shortCardText(job.experienceRange || job.experienceYears || "", 52)
            )}</p>
          </div>
        </div>
        <div class="job-urgent-spotlight-card-aside">
          <span class="job-badge job-badge--urgent job-urgent-spotlight-card-badge">${escapeHtml(
            shortCardText(badge, 22)
          )}</span>
          <a class="btn btn-primary btn-urgent-spotlight-apply" href="${escapeAttr(jobHref(job))}">View &amp; apply</a>
        </div>
      </article>
    `;
  }

  function renderUrgentSpotlightSection(jobs) {
    if (!urgentSpotlightSection || !urgentSpotlightTrack) return;
    const spotlight = jobs
      .filter((job) => isUrgentSpotlight(job) && deadlineStatus(job) !== "expired")
      .sort((a, b) => String(b.postedDate || "").localeCompare(String(a.postedDate || "")));
    const showStrip =
      spotlight.length > 0 &&
      activeFilter !== "masshiring" &&
      activeCompany === "all" &&
      !searchQuery &&
      !companyQuery &&
      activeStatus !== "expired";
    urgentSpotlightSection.hidden = !showStrip;
    if (!showStrip) {
      urgentSpotlightTrack.innerHTML = "";
      return;
    }
    const lead = spotlight[0] || {};
    if (urgentSpotlightTitle) {
      urgentSpotlightTitle.textContent = String(
        lead.spotlightTitle || `${lead.company || "Employer"} · urgent hiring`
      );
    }
    if (urgentSpotlightIntro) {
      urgentSpotlightIntro.textContent = String(
        lead.spotlightIntro ||
          "Priority openings with immediate joining — verify details on the full listing before you apply."
      );
    }
    if (urgentSpotlightCount) {
      urgentSpotlightCount.textContent =
        spotlight.length === 1 ? "1 open role" : `${spotlight.length} open roles`;
    }
    urgentSpotlightTrack.dataset.count = String(spotlight.length);
    urgentSpotlightTrack.innerHTML = spotlight.map((job) => renderUrgentSpotlightCard(job)).join("");
  }

  function renderMassHiringSection(jobs) {
    if (!massHiringSection || !massHiringTrack) return;
    const featured = jobs.filter(
      (job) => isMassHiring(job) && deadlineStatus(job) !== "expired"
    );
    // Hide strip when Mass Hiring filter is on (grid already shows these) or when scoped search/company.
    const showStrip =
      featured.length > 0 &&
      activeFilter !== "masshiring" &&
      activeCompany === "all" &&
      !searchQuery &&
      !companyQuery;
    massHiringSection.hidden = !showStrip;
    if (!showStrip) {
      massHiringTrack.innerHTML = "";
      return;
    }
    if (massHiringCount) {
      massHiringCount.textContent =
        featured.length === 1 ? "1 campaign" : `${featured.length} campaigns`;
    }
    massHiringTrack.dataset.count = String(featured.length);
    massHiringTrack.innerHTML = featured.map((job) => renderFeaturedCard(job)).join("");
  }

  function factChip(label, value) {
    const text = String(value || "").trim() || "—";
    return `
      <span class="job-fact">
        <span class="job-fact-label">${escapeHtml(label)}</span>
        <span class="job-fact-value">${escapeHtml(text)}</span>
      </span>
    `;
  }

  function listingStatusMeta(job) {
    const status = deadlineStatus(job);
    if (status === "expired") return { cls: "expired", label: "Expired" };
    if (status === "closing") return { cls: "closing", label: "Closing soon" };
    return { cls: "live", label: "Live" };
  }

  function renderCard(job, index) {
    const exp = job.experience || "both";
    const badgeLabel = EXP_LABELS[exp] || EXP_LABELS.both;
    const status = deadlineStatus(job);
    const expired = status === "expired";
    const mass = isMassHiring(job);
    const st = listingStatusMeta(job);
    const previewBlurb = cardBlurb(job);
    const roleCount = (job.roles || []).length;
    const modeShort = job.workMode
      ? String(job.workMode).split("·")[0].trim()
      : "";
    const expShort = shortCardText(job.experienceRange || job.experienceYears || "", 22);

    const badges = [
      `<span class="ej-status ej-status--${st.cls}">${st.label}</span>`,
      expired
        ? `<span class="job-badge job-badge--expired" title="Apply deadline has passed">EXPIRED</span>`
        : "",
      !expired && mass ? massHiringBadgeHtml() : "",
      !expired && isReferralJob(job)
        ? `<span class="job-badge job-badge--referral">Referral</span>`
        : "",
      !expired && isNew(job) ? `<span class="job-badge job-badge--new">New</span>` : "",
      !expired && (job.alertSheet || job.urgentHiring)
        ? `<span class="job-badge job-badge--alert${job.urgentHiring ? " job-badge--urgent" : ""}">${escapeHtml(
            shortCardText(job.alertBadge || (job.urgentHiring ? "Hiring Alert" : "Intern Alert"), 18)
          )}</span>`
        : "",
      `<span class="job-badge job-badge--${escapeHtml(exp)}">${escapeHtml(badgeLabel)}</span>`,
      isWalkInJob(job) && !(job.alertSheet || job.urgentHiring) && !isReferralJob(job)
        ? `<span class="job-badge job-badge--walkin">Walk-in</span>`
        : "",
      job.verified ? `<span class="job-badge job-badge--verified">Verified</span>` : ""
    ]
      .filter(Boolean)
      .slice(0, isReferralJob(job) ? 4 : 3)
      .join("");

    const facts = [
      factChip("Type", job.employmentType || job.workStatus || "Full-time"),
      factChip("Mode", modeShort || "On-site"),
      factChip("Exp", expShort || badgeLabel),
      factChip("Posted", job.postedDate ? formatDate(job.postedDate) : "—")
    ].join("");

    const tagChips = (job.tags || [])
      .slice(0, 2)
      .map((tag) => `<span class="job-tag-pill">${escapeHtml(tag)}</span>`)
      .join("");

    const ctaLabel = expired ? "View expired listing" : "View Details";
    const href = jobHref(job);
    const mobileBlurb = isWalkInJob(job) || isReferralJob(job) ? previewBlurb : "";

    return `
      <article
        class="job-card${expired ? " job-card--expired" : ""}${status === "closing" ? " job-card--closing" : ""}${mass && !expired ? " job-card--mass-hiring" : ""}${isReferralJob(job) && !expired ? " job-card--referral" : ""}${job.urgentHiring && !expired ? " job-card--urgent" : ""}"
        data-experience="${escapeHtml(exp)}"
        style="--delay: ${Math.min(index, 8) * 40}ms"
      >
        <div class="job-card-accent" aria-hidden="true"></div>
        ${saveActions ? saveActions.saveButtonHtml(job.id) : ""}
        ${saveActions && saveActions.shareButtonHtml ? saveActions.shareButtonHtml(job.id) : ""}
        ${cardToplineHtml(job, mass, expired)}
        <header class="job-card-head">
          ${logoBlock(job)}
          <div class="job-card-meta">
            <h3><a class="job-company-link" href="${escapeAttr(`/company/${companyKey(job)}/`)}">${escapeHtml(job.company || "Company")}</a></h3>
            <p class="job-location">${escapeHtml(job.location || "")}</p>
          </div>
        </header>
        <div class="job-card-tags">${deadlinePill(job) || ""}${badges}</div>
        <div class="job-fact-row">${facts}</div>
        <div class="job-card-body">
          <p class="job-roles-label">${
            roleCount === 1 ? "Open role" : `${roleCount || 1} open roles`
          }</p>
          ${rolesListHtml(job.roles, MAX_ROLES_ON_CARD)}
        </div>
        <div class="job-tag-row">${tagChips || ""}</div>
        ${
          mobileBlurb && isReferralJob(job) && !expired
            ? `<a class="job-referral-ask" href="${escapeAttr(
                referralWhatsAppHref(job)
              )}">${escapeHtml(shortCardText(mobileBlurb, 72))}</a>`
            : mobileBlurb
              ? `<p class="job-desc">${escapeHtml(shortCardText(mobileBlurb, 72))}</p>`
              : ""
        }
        <footer class="job-card-foot">
          <a class="btn ${expired ? "btn-secondary" : "btn-primary"} job-details-btn" href="${escapeAttr(href)}">${ctaLabel}</a>
        </footer>
      </article>
    `;
  }

  function renderSavedTools(jobs) {
    const summary = document.getElementById("saved-summary");
    const tools = document.getElementById("saved-toolbar");
    const clear = document.getElementById("saved-clear-expired");
    const ids = saveActions ? saveActions.savedIds() : [];
    const known = new Set(JOBS.map((job) => String(job.id)));
    const gone = ids.filter((id) => !known.has(id));
    const expired = jobs.filter((job) => deadlineStatus(job) === "expired");
    const closing = jobs.filter((job) => deadlineStatus(job) === "closing");
    const walkins = jobs.filter((job) => deadlineStatus(job) !== "expired" && isWalkInJob(job));
    if (summary) {
      if (!jobs.length) {
        summary.textContent = "Tap the heart on any job to keep it here.";
      } else {
        const parts = [jobs.length === 1 ? "1 saved job" : jobs.length + " saved jobs"];
        if (closing.length) parts.push(closing.length + " closing soon");
        if (walkins.length) parts.push(walkins.length === 1 ? "1 walk-in" : walkins.length + " walk-ins");
        if (expired.length) parts.push(expired.length + " expired");
        summary.textContent = parts.join(" · ");
      }
    }
    if (tools) tools.hidden = jobs.length === 0;
    if (clear) {
      const n = expired.length + gone.length;
      clear.hidden = n === 0;
      clear.textContent = n === 1 ? "Remove 1 expired job" : "Remove " + n + " expired jobs";
      clear.onclick = () => {
        const removed = saveActions.removeSaved(expired.map((job) => job.id).concat(gone));
        clear.blur();
        if (removed) {
          const toast = document.getElementById("ipd-save-toast");
          if (toast) toast.classList.remove("is-open");
        }
      };
    }
    document.querySelectorAll("[data-saved-sort]").forEach((btn) => {
      const on = btn.dataset.savedSort === savedSort;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.onclick = () => {
        if (savedSort === btn.dataset.savedSort) return;
        savedSort = btn.dataset.savedSort;
        render();
      };
    });
  }

  function hasActiveFilters() {
    return (
      activeFilter !== "all" ||
      activeStatus !== "open" ||
      activeTag !== "all" ||
      activeLocation !== "all" ||
      activeCompany !== "all" ||
      companyQuery !== "" ||
      searchQuery !== "" ||
      sortMode !== "newest" ||
      activePark !== "all" ||
      activePosted !== "all" ||
      activeCities.size > 0 ||
      activeSectors.size > 0 ||
      activeYearSet.size > 0 ||
      activeSkills.size > 0 ||
      activeSalary !== "all" ||
      activeEducation !== "all" ||
      activeMode !== "all" ||
      activeEmpType !== "all"
    );
  }

  function updateStatusFilterLabels() {
    if (!statusBar) return;
    const openCount = JOBS.filter((job) => deadlineStatus(job) !== "expired").length;
    const closingCount = JOBS.filter((job) => deadlineStatus(job) === "closing").length;
    const pending = expiredLoaded() ? 0 : Number(window.IPD_JOBS_EXPIRED_COUNT) || 0;
    const expiredCount = JOBS.filter((job) => deadlineStatus(job) === "expired").length + pending;
    const labels = {
      open: `Open jobs (${openCount})`,
      closing: `Closing soon (${closingCount})`,
      expired: `Expired only (${expiredCount})`,
      all: `Open + Expired (${JOBS.length + pending})`
    };
    statusBar.querySelectorAll("[data-status]").forEach((btn) => {
      const key = btn.dataset.status;
      if (labels[key]) btn.textContent = labels[key];
    });
  }

  function syncFilterChip(value) {
    if (!filterBar) return;
    filterBar.querySelectorAll("[data-filter]").forEach((btn) => {
      const isActive = btn.dataset.filter === value;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  function updateNonITVisibility() {
    const hasOpenNonIT = JOBS.some(
      (job) => isNonITJob(job) && deadlineStatus(job) !== "expired"
    );

    const filterBtn = filterBar && filterBar.querySelector('[data-filter="nonit"]');
    if (filterBtn) {
      filterBtn.hidden = !hasOpenNonIT;
      if (!hasOpenNonIT && activeFilter === "nonit") {
        activeFilter = "all";
        syncFilterChip("all");
      }
    }
  }

  /* Every chip group, tab, select and hero button mirrors the filter state on each render, so a filter
     cleared from one place (active chip ×, Clear all, hero button, quick bar, URL) never leaves another
     control highlighted. */
  function syncChipGroup(bar, attr, value) {
    if (!bar) return;
    bar.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
      const on = btn.dataset[attr] === value;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function syncAllControls() {
    syncChipGroup(filterBar, "filter", activeFilter);
    syncChipGroup(statusBar, "status", activeStatus);
    syncChipGroup(tagBar, "tag", activeTag);
    syncChipGroup(parkBar, "park", activePark);
    syncChipGroup(postedBar, "posted", activePosted);
    syncMulti(cityBar, "city", activeCities);
    syncMulti(sectorBar, "sector", activeSectors);
    syncChipGroup(educationBar, "education", activeEducation);
    syncChipGroup(workModeBar, "mode", activeMode);
    syncChipGroup(empTypeBar, "emptype", activeEmpType);
    syncChipGroup(companyTypeBar, "ctype", activeCompanyType);
    syncMulti(yearsBar, "years", activeYearSet);
    syncMulti(skillBar, "skill", activeSkills);
    syncChipGroup(salaryBar, "salary", activeSalary);
    syncHeroParkButtons();
    syncViewTabs();
    syncQuickBar();
    if (sortSelect && sortSelect.value !== sortMode) sortSelect.value = sortMode;
    if (locationSelect && locationSelect.value !== activeLocation) {
      locationSelect.value = activeLocation;
      if (locationSelect.value !== activeLocation) locationSelect.value = "all";
    }
    if (searchInput && document.activeElement !== searchInput && searchInput.value.trim().toLowerCase() !== searchQuery) {
      searchInput.value = searchQuery;
    }
  }

  function render() {
    syncAllControls();
    if ((activeStatus === "expired" || activeStatus === "all" || savedOnly) && !expiredLoaded()) {
      grid.setAttribute("aria-busy", "true");
      if (countEl) countEl.textContent = "Loading expired listings…";
      loadExpiredJobs().then(() => {
        grid.setAttribute("aria-busy", "false");
        updateStatusFilterLabels();
        render();
      });
      return;
    }
    const jobs = filteredJobs();
    if (savedOnly) {
      renderSavedTools(jobs);
      const key = savedSort + "|" + jobs.map((job) => job.id).join(",");
      if (key === savedRenderKey) return;
      savedRenderKey = key;
      grid.setAttribute("aria-busy", "false");
    }
    const visible = jobs.slice(0, visibleCount);
    grid.innerHTML = visible
      .map((job, i) => {
        const card = renderCard(job, i);
        const prev = visible[i - 1];
        if (latestCombined && latestScope === "latest" && prev && latestIds.has(String(prev.id)) && !latestIds.has(String(job.id))) {
          return `<div class="lip-divider" role="separator"><span>More recent Infopark jobs</span></div>${card}`;
        }
        return card;
      })
      .join("");
    renderUrgentSpotlightSection(savedOnly ? [] : jobs);
    renderMassHiringSection(savedOnly ? [] : jobs);

    if (expiredBanner) {
      expiredBanner.hidden = activeStatus !== "expired" && activeStatus !== "all";
      if (activeStatus === "all") {
        expiredBanner.innerHTML = `
          <strong>Mixed view: Open + Expired</strong>
          <p>
            Cards marked <span class="job-badge job-badge--expired">EXPIRED</span> have passed their apply date or
            45-day listing window. Prefer <strong>Open jobs</strong> for current hiring. Always verify with the company.
          </p>`;
      } else if (activeStatus === "expired") {
        expiredBanner.innerHTML = `
          <strong>You are viewing expired listings only</strong>
          <p>
            These openings have passed their apply / walk-in date or 45-day listing period. Do <em>not</em> travel or
            apply unless the company confirms the role is still open. Switch back to <strong>Open jobs</strong> for
            current hiring.
          </p>`;
      }
    }

    if (countEl) {
      const roleCount = jobs.reduce((sum, job) => sum + (job.roles || []).length, 0);
      const expiredInView = jobs.filter((job) => deadlineStatus(job) === "expired").length;
      const closingCount = jobs.filter((job) => deadlineStatus(job) === "closing").length;
      const companyName = companyLabelFromSlug(activeCompany);
      const parts = [];

      if (companyName) {
        parts.push(`Company: ${companyName}`);
        parts.push(roleCount === 1 ? "1 open role shown" : `${roleCount} roles shown`);
      } else {
        parts.push(jobs.length === 1 ? "1 listing" : `${jobs.length} listings`);
        parts.push(`${roleCount} roles`);
      }

      if (activeStatus === "expired") parts.unshift("Expired archive");
      else if (activeStatus === "open") parts.unshift("Open hiring");
      else if (activeStatus === "closing") parts.unshift("Closing soon");

      if (activeLocation !== "all") parts.push(activeLocation);
      if (closingCount > 0 && activeStatus !== "expired") parts.push(`${closingCount} closing soon`);
      if (expiredInView > 0 && activeStatus === "all") parts.push(`${expiredInView} expired`);

      countEl.textContent = parts.join(" · ");
    }

    if (companyBanner) {
      if (activeCompany !== "all") {
        const companyName = companyLabelFromSlug(activeCompany);
        const roleCount = jobs.reduce((sum, job) => sum + (job.roles || []).length, 0);
        const totalOpen = companyOpenJobs(activeCompany).length;
        const sharePath = `/jobs/?company=${encodeURIComponent(activeCompany)}`;
        const scopeNote =
          totalOpen > roleCount
            ? `<p class="jobs-company-scope-note">Including <strong>all India locations</strong> (${totalOpen} open role${totalOpen === 1 ? "" : "s"}). Amazon and similar employers hire in Bangalore, Chennai, and remote — not only Infopark Kochi.</p>`
            : "";
        companyBanner.hidden = false;
        companyBanner.innerHTML = `
          <div>
            <strong>${escapeHtml(companyName)}</strong>
            <p>
              Showing ${roleCount} role${roleCount === 1 ? "" : "s"} for this company.
              Shareable link updates in the address bar as
              <code>${escapeHtml(sharePath)}</code>.
              Expired roles appear under <strong>Expired only</strong>.
            </p>
            ${scopeNote}
          </div>
          <div class="jobs-company-banner-actions">
            <a class="btn btn-primary" href="${escapeAttr(`/company/${activeCompany}/`)}">Company profile</a>
            <button type="button" class="btn btn-secondary" id="jobs-clear-company">Clear company</button>
            <button type="button" class="btn btn-ghost" id="jobs-copy-company-link">Copy link</button>
          </div>
        `;
        const clearCompanyBtn = document.getElementById("jobs-clear-company");
        const copyLinkBtn = document.getElementById("jobs-copy-company-link");
        if (clearCompanyBtn) {
          clearCompanyBtn.addEventListener("click", () => {
            clearCompanyFilter();
            resetVisibleAndRender();
          });
        }
        if (copyLinkBtn) {
          copyLinkBtn.addEventListener("click", async () => {
            const url = `${window.location.origin}${sharePath}`;
            try {
              await navigator.clipboard.writeText(url);
              copyLinkBtn.textContent = "Copied";
              setTimeout(() => {
                copyLinkBtn.textContent = "Copy link";
              }, 1600);
            } catch (_e) {
              window.prompt("Copy this company jobs link:", url);
            }
          });
        }
      } else {
        companyBanner.hidden = true;
        companyBanner.innerHTML = "";
      }
    }

    syncUrlFromFilters();

    if (clearBtn) {
      const n = [
        activeFilter !== "all",
        activeStatus !== "open",
        activeTag !== "all",
        activeLocation !== "all",
        activeCompany !== "all",
        Boolean(companyQuery),
        Boolean(searchQuery),
        activePark !== "all",
        activePosted !== "all",
        activeEducation !== "all",
        activeMode !== "all",
        activeEmpType !== "all",
        activeCompanyType !== "all",
        activeExp !== "all",
        activeSalary !== "all",
        Boolean(roleQuery),
        ...activeCities,
        ...activeSectors,
        ...activeYearSet,
        ...activeSkills
      ].filter(Boolean).length;
      const filterCount = document.getElementById("jobs-filter-count");
      if (filterCount) filterCount.textContent = `${n} filter${n === 1 ? "" : "s"} applied`;
      const fabCount = document.getElementById("jobs-filter-fab-count");
      if (fabCount) {
        fabCount.hidden = n === 0;
        fabCount.textContent = String(n);
      }
      clearBtn.hidden = false;
      clearBtn.disabled = n === 0;
    }

    renderActiveChips();

    if (emptyState) {
      emptyState.hidden = jobs.length > 0;
      if (savedOnly) {
        /* The saved page keeps its own empty message. */
      } else if (jobs.length === 0 && activeStatus === "expired") {
        emptyState.innerHTML = `No expired listings in this filter — great news. Switch to <strong>Open jobs</strong> to browse current openings, or follow our <a href="https://whatsapp.com/channel/0029VbDJFfA4Y9lm5L4kpm22" target="_blank" rel="noopener noreferrer">WhatsApp channel</a>.`;
      } else if (jobs.length === 0 && activeCompany !== "all") {
        const total = companyOpenJobs(activeCompany).length;
        const name = companyLabelFromSlug(activeCompany);
        if (total > 0) {
          emptyState.innerHTML = `
            <p><strong>${escapeHtml(name)}</strong> has <strong>${total}</strong> open role${total === 1 ? "" : "s"}, but none match your current location or park filters (these roles are often in Bangalore, Chennai, or Pan India).</p>
            <p><a class="btn btn-primary" href="/jobs/?company=${escapeAttr(activeCompany)}">View all ${escapeHtml(name)} jobs (all locations)</a></p>`;
        } else {
          emptyState.innerHTML = `No open listings for <strong>${escapeHtml(name)}</strong> right now. Follow our <a href="https://whatsapp.com/channel/0029VbDJFfA4Y9lm5L4kpm22" target="_blank" rel="noopener noreferrer">WhatsApp channel</a> for updates.`;
        }
      } else if (jobs.length === 0) {
        emptyState.innerHTML = `No listings match — check back soon or follow our <a href="https://whatsapp.com/channel/0029VbDJFfA4Y9lm5L4kpm22" target="_blank" rel="noopener noreferrer">WhatsApp channel</a> for live updates.`;
      }
    }

    if (loadMoreBtn) {
      const hasMore = jobs.length > visibleCount;
      loadMoreBtn.hidden = !hasMore;
      loadMoreBtn.textContent = hasMore
        ? `Load more (${jobs.length - visibleCount} remaining)`
        : "Load more";
    }
  }

  function resetVisibleAndRender() {
    visibleCount = PAGE_SIZE;
    render();
  }

  /* ---------- hero stats + dynamic controls ---------- */

  function parkJobs(list) {
    if (LATEST) return list.filter(matchesScope);
    if (defaultLocation === "all") return list;
    return list.filter((job) => jobRegion(job) === defaultLocation);
  }

  function updateHeroStats() {
    const scoped = parkJobs(JOBS);
    const active = scoped.filter((job) => deadlineStatus(job) !== "expired");
    const roleCount = active.reduce((sum, job) => sum + (job.roles || []).length, 0);
    const fresherFriendly = active.filter((job) => openToFreshers(job)).length;
    const closingWeek = scoped.filter((job) => deadlineStatus(job) === "closing").length;

    if (statCompanies) statCompanies.textContent = String(active.length);
    if (statRoles) statRoles.textContent = String(roleCount);
    if (statFreshers) statFreshers.textContent = String(fresherFriendly);
    if (statClosing) statClosing.textContent = String(closingWeek);
  }

  const TAG_CHIP_LIMIT = 40;
  function buildTagChips() {
    if (!tagBar) return;
    /* Only the most-used categories (open jobs) get a chip; a chosen tag from the URL is always kept. */
    const counts = new Map();
    JOBS.forEach((job) => {
      if (deadlineStatus(job) === "expired") return;
      (job.tags || []).forEach((tag) => {
        const key = String(tag).toLowerCase();
        const entry = counts.get(key) || { label: String(tag), n: 0 };
        entry.n += 1;
        counts.set(key, entry);
      });
    });
    const top = [...counts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, TAG_CHIP_LIMIT);
    const urlTag = (new URLSearchParams(window.location.search).get("tag") || "").trim().toLowerCase();
    if (urlTag && !top.some(([key]) => key === urlTag) && counts.has(urlTag)) top.push([urlTag, counts.get(urlTag)]);
    const sorted = top.map(([, entry]) => entry.label).sort((a, b) => a.localeCompare(b));

    tagBar.innerHTML = [
      `<button type="button" class="jobs-tag-chip is-active" data-tag="all" aria-pressed="true">All categories</button>`,
      ...sorted.map(
        (tag) =>
          `<button type="button" class="jobs-tag-chip" data-tag="${escapeAttr(
            tag.toLowerCase()
          )}" aria-pressed="false">${escapeHtml(tag)}</button>`
      )
    ].join("");
  }

  function categoryIcon(tag) {
    const t = String(tag || "").toLowerCase();
    if (t.includes("ai") || t.includes("data")) return "🧠";
    if (t.includes("design")) return "🎨";
    if (t.includes("market") || t.includes("sales")) return "📣";
    if (t.includes("hr") || t.includes("admin")) return "👥";
    if (t.includes("qa") || t.includes("test")) return "🧪";
    if (t.includes("cloud") || t.includes("devops")) return "☁️";
    if (t.includes("it") || t.includes("software") || t.includes("engineer")) return "💻";
    return "📁";
  }

  function buildCategoryBrowse() {
    const root = document.getElementById("jobs-category-browse");
    if (!root) return;
    const counts = new Map();
    parkJobs(JOBS).forEach((job) => {
      if (deadlineStatus(job) === "expired") return;
      (job.tags || []).forEach((tag) => {
        const key = String(tag);
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    });
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    root.innerHTML = top
      .map(
        ([tag, count]) => `
        <button type="button" class="ej-cat" data-browse-tag="${escapeAttr(tag.toLowerCase())}">
          <span class="ej-cat-icon" aria-hidden="true">${categoryIcon(tag)}</span>
          <strong>${escapeHtml(tag)}</strong>
          <span>${count}+ jobs</span>
        </button>`
      )
      .join("");
    root.querySelectorAll("[data-browse-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTag = btn.dataset.browseTag || "all";
        if (tagBar) {
          tagBar.querySelectorAll("[data-tag]").forEach((chip) => {
            const on = chip.dataset.tag === activeTag;
            chip.classList.toggle("is-active", on);
            chip.setAttribute("aria-pressed", on ? "true" : "false");
          });
        }
        document.getElementById("job-listings")?.scrollIntoView({ behavior: "smooth", block: "start" });
        resetVisibleAndRender();
      });
    });
  }

  function buildLocationBrowse() {
    const root = document.getElementById("jobs-location-browse");
    if (!root) return;
    const counts = new Map();
    JOBS.forEach((job) => {
      if (deadlineStatus(job) === "expired") return;
      regionsForJob(job).forEach((region) => counts.set(region, (counts.get(region) || 0) + 1));
    });
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    root.innerHTML = top
      .map(
        ([region, count]) => `
        <button type="button" class="ej-loc" data-browse-loc="${escapeAttr(region)}">
          <span class="ej-loc-pin" aria-hidden="true">📍</span>
          <span><strong>${escapeHtml(region)}</strong><span>${count}+ openings</span></span>
          <span class="ej-loc-chevron" aria-hidden="true">›</span>
        </button>`
      )
      .join("");
    root.querySelectorAll("[data-browse-loc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeLocation = btn.dataset.browseLoc || "all";
        if (locationSelect) locationSelect.value = activeLocation;
        document.getElementById("job-listings")?.scrollIntoView({ behavior: "smooth", block: "start" });
        resetVisibleAndRender();
      });
    });
  }

  function buildLocationOptions() {
    if (!locationSelect) return;
    const counts = new Map();
    JOBS.forEach((job) => {
      regionsForJob(job).forEach((region) => counts.set(region, (counts.get(region) || 0) + 1));
    });
    const preferred = [
      "Infopark, Kochi",
      "Technopark, Trivandrum",
      "Infopark, Thrissur",
      "Cyberpark, Calicut",
      "Kochi",
      "Trivandrum",
      "Calicut"
    ];
    const sorted = [...counts.entries()].sort((a, b) => {
      const ai = preferred.indexOf(a[0]);
      const bi = preferred.indexOf(b[0]);
      if (ai !== -1 || bi !== -1) {
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      }
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    });
    const current = locationSelect.value || "all";
    locationSelect.innerHTML = [
      `<option value="all">All locations</option>`,
      ...sorted.map(
        ([region, count]) =>
          `<option value="${escapeAttr(region)}">${escapeHtml(region)} (${count})</option>`
      )
    ].join("");
    locationSelect.value = [...locationSelect.options].some((opt) => opt.value === current)
      ? current
      : "all";
    copyOptions(locationSelect, quickLocation);
    if (quickLocation) quickLocation.value = activeLocation;
  }

  function hideCompanySuggestions() {
    if (!companySuggest || !companyInput) return;
    companySuggest.hidden = true;
    companySuggest.innerHTML = "";
    companyInput.setAttribute("aria-expanded", "false");
    suggestIndex = -1;
  }

  function filterCompanyMatches(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    return companyCatalog
      .filter((item) => {
        const label = item.label.toLowerCase();
        return label.includes(q) || item.key.includes(companySlug(q));
      })
      .slice(0, 8);
  }

  function renderCompanySuggestions(query) {
    if (!companySuggest || !companyInput) return;
    const matches = filterCompanyMatches(query);
    if (!matches.length) {
      hideCompanySuggestions();
      return;
    }
    companySuggest.innerHTML = matches
      .map(
        (item, index) =>
          `<li role="option" id="jobs-company-opt-${index}" class="jobs-company-suggest-item" data-key="${escapeAttr(
            item.key
          )}" data-label="${escapeAttr(item.label)}" aria-selected="false">` +
          `<span class="jobs-company-suggest-name">${escapeHtml(item.label)}</span>` +
          `<span class="jobs-company-suggest-count">${item.count}</span>` +
          `</li>`
      )
      .join("");
    companySuggest.hidden = false;
    companyInput.setAttribute("aria-expanded", "true");
    suggestIndex = -1;
  }

  function highlightSuggest(index) {
    if (!companySuggest) return;
    const items = [...companySuggest.querySelectorAll(".jobs-company-suggest-item")];
    items.forEach((el, i) => {
      const on = i === index;
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-selected", on ? "true" : "false");
    });
    suggestIndex = index;
    if (index >= 0 && items[index]) {
      companyInput?.setAttribute("aria-activedescendant", items[index].id);
    } else {
      companyInput?.removeAttribute("aria-activedescendant");
    }
  }

  function selectCompany(key, label, shouldRender) {
    activeCompany = key || "all";
    companyQuery = "";
    if (companyInput) {
      companyInput.value = activeCompany === "all" ? "" : label || companyLabelFromSlug(key);
    }
    hideCompanySuggestions();
    if (activeCompany !== "all") widenScopeForCompanyIfNeeded();
    if (shouldRender !== false) resetVisibleAndRender();
  }

  function clearCompanyFilter() {
    activeCompany = "all";
    companyQuery = "";
    if (companyInput) companyInput.value = "";
    hideCompanySuggestions();
  }

  function buildCompanyOptions() {
    const counts = new Map();
    JOBS.forEach((job) => {
      const name = String(job.company || "").trim();
      if (!name) return;
      const key = companyKey(job);
      const prev = counts.get(key);
      if (prev) prev.count += 1;
      else counts.set(key, { label: name, count: 1 });
    });
    companyCatalog = [...counts.entries()]
      .sort((a, b) => a[1].label.localeCompare(b[1].label, undefined, { sensitivity: "base" }))
      .map(([key, info]) => ({ key, label: info.label, count: info.count }));
  }

  function clearAllFilters() {
    activeFilter = "all";
    activeStatus = "open";
    activeTag = "all";
    activeLocation = defaultLocation;
    searchQuery = "";
    sortMode = "newest";
    activePark = "all";
    activePosted = "all";
    activeCities.clear();
    activeSectors.clear();
    activeEducation = "all";
    activeMode = "all";
    activeEmpType = "all";
    activeCompanyType = "all";
    activeExp = "all";
    activeYearSet.clear();
    activeSkills.clear();
    activeSalary = "all";
    roleQuery = "";
    clearCompanyFilter();

    if (searchInput) searchInput.value = "";
    if (sortSelect) sortSelect.value = "newest";
    if (locationSelect) locationSelect.value = defaultLocation;

    const syncGroup = (bar, attr, value) => {
      if (!bar) return;
      bar.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
        const isActive = btn.dataset[attr] === value;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    };
    syncGroup(filterBar, "filter", "all");
    syncGroup(statusBar, "status", "open");
    syncGroup(tagBar, "tag", "all");
    syncGroup(parkBar, "park", "all");
    syncGroup(postedBar, "posted", "all");
    syncGroup(cityBar, "city", "all");
    syncGroup(sectorBar, "sector", "all");
    syncGroup(educationBar, "education", "all");
    syncGroup(workModeBar, "mode", "all");
    syncGroup(empTypeBar, "emptype", "all");
    syncGroup(companyTypeBar, "ctype", "all");
    syncGroup(yearsBar, "years", "all");
    syncGroup(salaryBar, "salary", "all");
    syncMulti(skillBar, "skill", activeSkills);
    syncViewTabs();
    syncHeroParkButtons();
    syncQuickBar();

    resetVisibleAndRender();
  }

  function renderActiveChips() {
    if (!activeChipsEl) return;
    const parkLabels = { infopark: "Infopark", technopark: "Technopark", cyberpark: "Cyberpark" };
    const postedLabels = { today: "Today", "3days": "Last 3 days", week: "This week", "2weeks": "Last 2 weeks", month: "This month" };
    const filterLabels = { masshiring: "Mass Hiring", referral: "Referral", walkin: "Walk-in", fresher: "Freshers", remote: "Remote", nonit: "Non IT", hospital: "Hospital", experienced: "Experienced", both: "Both", internship: "Internship", parttime: "Part-time", contract: "Contract", apprenticeship: "Apprenticeship", verified: "Verified" };
    const chips = [];
    if (activePark !== "all") chips.push({ key: "park", label: `Park: ${parkLabels[activePark] || activePark}` });
    if (activePosted !== "all") chips.push({ key: "posted", label: `Posted: ${postedLabels[activePosted] || activePosted}` });
    for (const city of activeCities) chips.push({ key: "city", value: city, label: `City: ${CITY_LABELS[city] || city}` });
    const sectorLabels = { government: "Government", psu: "PSU", apprenticeship: "Apprenticeship", it: "IT / Tech", healthcare: "Healthcare", finance: "Finance", sales: "Sales", bpo: "BPO / KPO" };
    const educationLabels = { sslc: "SSLC / 10th", plustwo: "Plus Two", iti: "ITI", diploma: "Diploma", degree: "Degree", graduate: "Any graduate", pg: "Postgraduate" };
    for (const sector of activeSectors) chips.push({ key: "sector", value: sector, label: `Sector: ${sectorLabels[sector] || sector}` });
    if (activeEducation !== "all") chips.push({ key: "education", label: `Education: ${educationLabels[activeEducation]}` });
    const modeLabels = { remote: "Remote / WFH", hybrid: "Hybrid", onsite: "On-site" };
    const empLabels = { fulltime: "Full-time", parttime: "Part-time", contract: "Contract", internship: "Internship", apprenticeship: "Apprenticeship" };
    const ctypeLabels = { mnc: "MNC / large employer", healthcare: "Hospital / healthcare", education: "Education / training", government: "Government / PSU", other: "Other companies" };
    if (activeMode !== "all") chips.push({ key: "mode", label: `Work mode: ${modeLabels[activeMode]}` });
    if (activeEmpType !== "all") chips.push({ key: "emptype", label: `Type: ${empLabels[activeEmpType]}` });
    if (activeCompanyType !== "all") chips.push({ key: "ctype", label: `Company: ${ctypeLabels[activeCompanyType]}` });
    if (activeExp !== "all") chips.push({ key: "exp", label: activeExp === "fresher" ? "Open to freshers" : "Experienced" });
    for (const band of activeYearSet) chips.push({ key: "years", value: band, label: `Experience: ${YEAR_LABELS[band] || band}` });
    for (const skill of activeSkills) chips.push({ key: "skill", value: skill, label: `Skill: ${SKILL_LABELS[skill] || skill}` });
    if (activeSalary !== "all") chips.push({ key: "salary", label: `Salary: ${SALARY_LABELS[activeSalary] || activeSalary}` });
    if (roleQuery) chips.push({ key: "role", label: `Role: ${roleQuery}` });
    if (activeFilter !== "all") chips.push({ key: "filter", label: filterLabels[activeFilter] || activeFilter });
    if (activeTag !== "all") chips.push({ key: "tag", label: `Category: ${activeTag}` });
    if (activeLocation !== "all") chips.push({ key: "location", label: activeLocation });
    if (activeStatus !== "open") {
      const sl = { closing: "Closing soon", expired: "Expired only", all: "Open + Expired" };
      chips.push({ key: "status", label: sl[activeStatus] || activeStatus });
    }
    if (!chips.length) { activeChipsEl.hidden = true; activeChipsEl.innerHTML = ""; return; }
    activeChipsEl.hidden = false;
    activeChipsEl.innerHTML = chips.map(chip =>
      `<button type="button" class="ej-active-chip" data-chip-key="${escapeAttr(chip.key)}"${chip.value ? ` data-chip-value="${escapeAttr(chip.value)}"` : ""} role="listitem">${escapeHtml(chip.label)} <span aria-hidden="true">&times;</span></button>`
    ).join("") + `<button type="button" class="ej-active-chip ej-active-chip--clear-all">Clear all</button>`;

    const syncSidebar = (bar, attr, value) => {
      if (!bar) return;
      bar.querySelectorAll(`[data-${attr}]`).forEach(btn => {
        const on = btn.dataset[attr] === value;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
    };
    const clearActions = {
      park: () => { activePark = "all"; syncSidebar(parkBar, "park", "all"); },
      posted: () => { activePosted = "all"; syncSidebar(postedBar, "posted", "all"); },
      city: () => { activeCities.clear(); syncMulti(cityBar, "city", activeCities); },
      sector: () => { activeSectors.clear(); syncMulti(sectorBar, "sector", activeSectors); },
      skill: () => { activeSkills.clear(); syncMulti(skillBar, "skill", activeSkills); },
      salary: () => { activeSalary = "all"; syncSidebar(salaryBar, "salary", "all"); },
      education: () => { activeEducation = "all"; syncSidebar(educationBar, "education", "all"); },
      mode: () => { activeMode = "all"; syncSidebar(workModeBar, "mode", "all"); syncViewTabs(); },
      emptype: () => { activeEmpType = "all"; syncSidebar(empTypeBar, "emptype", "all"); syncViewTabs(); },
      ctype: () => { activeCompanyType = "all"; syncSidebar(companyTypeBar, "ctype", "all"); },
      exp: () => { activeExp = "all"; syncQuickBar(); },
      years: () => { activeYearSet.clear(); syncMulti(yearsBar, "years", activeYearSet); },
      role: () => { roleQuery = ""; syncQuickBar(); },
      filter: () => { activeFilter = "all"; syncFilterChip("all"); },
      tag: () => { activeTag = "all"; syncSidebar(tagBar, "tag", "all"); },
      location: () => { activeLocation = defaultLocation; if (locationSelect) locationSelect.value = defaultLocation; },
      status: () => { activeStatus = "open"; syncSidebar(statusBar, "status", "open"); }
    };
    const multiSets = { city: activeCities, years: activeYearSet, sector: activeSectors, skill: activeSkills };
    const multiBars = { city: [cityBar, "city"], years: [yearsBar, "years"], sector: [sectorBar, "sector"], skill: [skillBar, "skill"] };
    activeChipsEl.querySelectorAll("[data-chip-key]").forEach(btn => {
      const key = btn.dataset.chipKey;
      const value = btn.dataset.chipValue || "";
      btn.addEventListener("click", () => {
        if (value && multiSets[key]) {
          multiSets[key].delete(value);
          syncMulti(multiBars[key][0], multiBars[key][1], multiSets[key]);
        } else if (clearActions[key]) {
          clearActions[key]();
        }
        resetVisibleAndRender();
      });
    });
    const clearAllChip = activeChipsEl.querySelector(".ej-active-chip--clear-all");
    if (clearAllChip) clearAllChip.addEventListener("click", clearAllFilters);
  }

  /* ---------- events ---------- */

  function syncMulti(bar, attr, set) {
    if (!bar) return;
    bar.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
      const value = btn.dataset[attr];
      const on = value === "all" ? set.size === 0 : set.has(value);
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function readMultiParam(raw, allowed, set) {
    set.clear();
    String(raw || "")
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .forEach((value) => {
        if (value && value !== "all" && allowed(value)) set.add(value);
      });
  }

  function bindMulti(bar, attr, set) {
    if (!bar) return;
    bar.addEventListener("click", (event) => {
      const button = event.target.closest(`[data-${attr}]`);
      if (!button || button.hidden || button.disabled) return;
      const value = button.dataset[attr];
      if (value === "all") set.clear();
      else if (set.has(value)) set.delete(value);
      else set.add(value);
      syncMulti(bar, attr, set);
      resetVisibleAndRender();
    });
  }

  function bindChipGroup(bar, attr, onChange) {
    if (!bar) return;
    bar.addEventListener("click", (event) => {
      const button = event.target.closest(`[data-${attr}]`);
      if (!button || button.hidden || button.disabled) return;
      onChange(button.dataset[attr]);
      bar.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
        const isActive = btn === button;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
      resetVisibleAndRender();
    });
  }

  bindChipGroup(filterBar, "filter", (value) => {
    activeFilter = value;
    try {
      window.IPDAnalytics?.trackJobFilter?.({ status: value });
    } catch (_e) {}
  });
  bindChipGroup(statusBar, "status", (value) => (activeStatus = value));
  bindChipGroup(tagBar, "tag", (value) => (activeTag = value));
  const heroParkBtns = document.querySelectorAll("[data-hero-park]");

  function syncHeroParkButtons() {
    heroParkBtns.forEach(btn => {
      const on = btn.dataset.heroPark === activePark;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  heroParkBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const park = btn.dataset.heroPark;
      activePark = activePark === park ? "all" : park;
      if (parkBar) {
        parkBar.querySelectorAll("[data-park]").forEach(b => {
          const on = b.dataset.park === activePark;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      syncHeroParkButtons();
      document.getElementById("job-listings")?.scrollIntoView({ behavior: "smooth", block: "start" });
      resetVisibleAndRender();
    });
  });

  bindChipGroup(parkBar, "park", (value) => { activePark = value; syncHeroParkButtons(); });
  bindChipGroup(postedBar, "posted", (value) => (activePosted = value));
  bindMulti(cityBar, "city", activeCities);
  bindMulti(sectorBar, "sector", activeSectors);
  bindChipGroup(educationBar, "education", (value) => (activeEducation = value));
  bindChipGroup(workModeBar, "mode", (value) => { activeMode = value; syncViewTabs(); });
  bindChipGroup(empTypeBar, "emptype", (value) => { activeEmpType = value; syncViewTabs(); });
  bindChipGroup(companyTypeBar, "ctype", (value) => (activeCompanyType = value));
  bindMulti(yearsBar, "years", activeYearSet);
  bindMulti(skillBar, "skill", activeSkills);
  bindChipGroup(salaryBar, "salary", (value) => (activeSalary = value));

  /* "All jobs" / "Work from home" tabs: a shortcut for the Remote / WFH work-mode filter. */
  /* Tabs: All jobs · Work from home (work mode = remote) · Internships (employment type = internship).
     "Certifications & Courses" is a plain link to /courses/. */
  function syncViewTabs() {
    if (!viewTabs) return;
    const view = activeEmpType === "internship" && activeMode === "all" ? "internship" : activeMode === "remote" && activeEmpType === "all" ? "remote" : activeMode === "all" && activeEmpType === "all" ? "all" : "";
    viewTabs.querySelectorAll("[data-view]").forEach((tab) => {
      const on = tab.dataset.view === view;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  if (viewTabs) {
    viewTabs.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-view]");
      if (!tab) return;
      activeMode = tab.dataset.view === "remote" ? "remote" : "all";
      activeEmpType = tab.dataset.view === "internship" ? "internship" : "all";
      if (empTypeBar) {
        empTypeBar.querySelectorAll("[data-emptype]").forEach((btn) => {
          const on = btn.dataset.emptype === activeEmpType;
          btn.classList.toggle("is-active", on);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      if (workModeBar) {
        workModeBar.querySelectorAll("[data-mode]").forEach((btn) => {
          const on = btn.dataset.mode === activeMode;
          btn.classList.toggle("is-active", on);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      syncViewTabs();
      resetVisibleAndRender();
    });
    const internCount = document.getElementById("jobs-intern-count");
    if (internCount) {
      const n = JOBS.filter((job) => jobEmpType(job) === "internship" && deadlineStatus(job) !== "expired").length;
      internCount.textContent = n ? `(${n})` : "";
    }
    const wfhCount = document.getElementById("jobs-wfh-count");
    if (wfhCount) {
      const n = JOBS.filter((job) => isRemoteJob(job) && deadlineStatus(job) !== "expired").length;
      wfhCount.textContent = n ? `(${n})` : "";
    }
  }

  /* Quick bar above the list: same state as the sidebar, so either control updates the other. */
  function copyOptions(from, to) {
    if (!from || !to) return;
    to.innerHTML = [...from.options]
      .map((opt) => `<option value="${escapeAttr(opt.value)}">${escapeHtml(opt.textContent)}</option>`)
      .join("");
  }

  function syncQuickBar() {
    if (!quickBar) return;
    if (quickRole && document.activeElement !== quickRole && quickRole.value.trim().toLowerCase() !== roleQuery) {
      quickRole.value = roleQuery;
    }
    if (quickLocation) quickLocation.value = activeLocation;
    if (quickExp) quickExp.value = activeExp;
    if (quickSort) quickSort.value = sortMode;
  }

  if (quickBar) {
    copyOptions(locationSelect, quickLocation);
    copyOptions(sortSelect, quickSort);
    quickBar.addEventListener("submit", (event) => event.preventDefault());
    if (quickRole) {
      let roleTimer = 0;
      quickRole.addEventListener("input", () => {
        roleQuery = quickRole.value.trim().toLowerCase();
        clearTimeout(roleTimer);
        roleTimer = setTimeout(resetVisibleAndRender, 120);
      });
    }
    if (quickLocation) {
      quickLocation.addEventListener("change", () => {
        activeLocation = quickLocation.value || "all";
        if (locationSelect) locationSelect.value = activeLocation;
        resetVisibleAndRender();
      });
    }
    if (quickExp) {
      quickExp.addEventListener("change", () => {
        activeExp = quickExp.value || "all";
        resetVisibleAndRender();
      });
    }
    if (quickSort) {
      quickSort.addEventListener("change", () => {
        sortMode = quickSort.value || "newest";
        if (sortSelect) sortSelect.value = sortMode;
        resetVisibleAndRender();
      });
    }
  }

  if (searchInput) {
    let searchTimer = 0;
    let renderTimer = 0;
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      clearTimeout(renderTimer);
      renderTimer = setTimeout(resetVisibleAndRender, 120);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        if (searchQuery.length >= 2) {
          try {
            window.IPDAnalytics?.trackJobSearch?.(searchQuery);
          } catch (_e) {}
        }
      }, 600);
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      sortMode = sortSelect.value || "newest";
      resetVisibleAndRender();
    });
  }

  if (locationSelect) {
    locationSelect.addEventListener("change", () => {
      activeLocation = locationSelect.value || "all";
      resetVisibleAndRender();
    });
  }

  if (companyInput) {
    companyInput.addEventListener("input", () => {
      const raw = companyInput.value;
      companyQuery = raw.trim().toLowerCase();
      activeCompany = "all";
      renderCompanySuggestions(raw);
      resetVisibleAndRender();
    });

    companyInput.addEventListener("keydown", (event) => {
      if (!companySuggest || companySuggest.hidden) {
        if (event.key === "Escape") {
          companyInput.blur();
        }
        return;
      }
      const items = [...companySuggest.querySelectorAll(".jobs-company-suggest-item")];
      if (!items.length) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        highlightSuggest(Math.min(suggestIndex + 1, items.length - 1));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        highlightSuggest(Math.max(suggestIndex - 1, 0));
      } else if (event.key === "Enter") {
        event.preventDefault();
        const pick = items[suggestIndex >= 0 ? suggestIndex : 0];
        if (pick) selectCompany(pick.dataset.key, pick.dataset.label);
      } else if (event.key === "Escape") {
        hideCompanySuggestions();
      }
    });

    companyInput.addEventListener("blur", () => {
      setTimeout(() => hideCompanySuggestions(), 150);
    });
  }

  if (companySuggest) {
    companySuggest.addEventListener("mousedown", (event) => {
      const item = event.target.closest(".jobs-company-suggest-item");
      if (!item) return;
      event.preventDefault();
      selectCompany(item.dataset.key, item.dataset.label);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", clearAllFilters);
  }

  const searchForm = document.querySelector(".ej-search-bar");
  if (searchForm) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      document.getElementById("job-listings")?.scrollIntoView({ behavior: "smooth", block: "start" });
      resetVisibleAndRender();
    });
  }

  (function bindMobileFilters() {
    const openBtn = document.getElementById("jobs-filter-open");
    const overlay = document.getElementById("jobs-filter-overlay");
    const doneBtn = document.getElementById("jobs-filter-done");
    function setOpen(on) {
      document.body.classList.toggle("ej-filters-open", on);
      if (overlay) overlay.hidden = !on;
      if (openBtn) openBtn.setAttribute("aria-expanded", on ? "true" : "false");
      document.body.style.overflow = on ? "hidden" : "";
    }
    const closeBtn = document.getElementById("jobs-filter-close");
    const sheet = document.getElementById("jobs-filters-sheet");
    if (openBtn)
      openBtn.addEventListener("click", () => {
        setOpen(true);
        if (sheet) sheet.scrollTop = 0;
        closeBtn?.focus({ preventScroll: true });
      });
    const close = () => {
      if (!document.body.classList.contains("ej-filters-open")) return;
      setOpen(false);
      openBtn?.focus({ preventScroll: true });
    };
    if (doneBtn) doneBtn.addEventListener("click", close);
    if (closeBtn) closeBtn.addEventListener("click", close);
    if (overlay) overlay.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
    /* Rotating / resizing to desktop must not leave the page scroll-locked. */
    window.matchMedia("(min-width: 981px)").addEventListener?.("change", (e) => e.matches && setOpen(false));
  })();

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", () => {
      visibleCount += PAGE_SIZE;
      render();
    });
  }

  mergeExpiredJobs(); // pages that include /data/jobs-expired.js up front (e.g. Saved jobs)
  updateHeroStats();
  if (LATEST) {
    const openNow = JOBS.filter((job) => deadlineStatus(job) !== "expired");
    const picks = openNow.filter((job) => latestIds.has(String(job.id))).length;
    const more = openNow.filter((job) => !latestIds.has(String(job.id)) && isInfoparkJob(job)).length;
    window.IPD_LATEST_COUNTS = { latest: latestCombined ? picks + more : picks, picks, more };
    window.dispatchEvent(new CustomEvent("ipd:latest-counts", { detail: window.IPD_LATEST_COUNTS }));
    window.addEventListener("ipd:latest-scope", (event) => {
      latestScope = event.detail === "more" || event.detail === "picks" ? event.detail : "latest";
      visibleCount = PAGE_SIZE;
      updateHeroStats();
      render();
      syncUrlFromFilters();
    });
  }
  buildTagChips();
  buildLocationOptions();
  buildCityCounts();
  buildYearCounts();
  const urlParamsEarly = new URLSearchParams(window.location.search);
  const urlCompanyEarly = urlParamsEarly.get("company");
  if (locationSelect && defaultLocation !== "all" && !urlCompanyEarly) {
    locationSelect.value = defaultLocation;
    activeLocation = defaultLocation;
  }
  buildCategoryBrowse();
  buildLocationBrowse();
  buildCompanyOptions();
  applyFiltersFromUrl();
  syncHeroParkButtons();
  if (
    locationSelect &&
    defaultLocation !== "all" &&
    activeCompany === "all" &&
    !new URLSearchParams(window.location.search).get("location")
  ) {
    locationSelect.value = defaultLocation;
    activeLocation = defaultLocation;
  }
  widenScopeForCompanyIfNeeded();
  updateNonITVisibility();
  updateStatusFilterLabels();
  render();
  if (savedOnly) document.addEventListener("ipd:saved-change", render);
})();
