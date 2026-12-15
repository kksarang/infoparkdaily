const CACHE_NAME = "infoparkdaily-v479-latestinfopark-20261215";
const PRELOAD_ASSETS = [
  "./",
  "./jobs/",
  "./ats-checker/",
  "./companies/",
  "./recruit/",
  "./technopark-jobs/",
  "./infopark-jobs/",
  "./cyberpark-jobs/",
  "./guides/",
  "./guides/how-to-apply-infopark-technopark-jobs/",
  "./guides/fresher-guide-kochi-it-parks/",
  "./guides/walk-in-interview-tips-infopark/",
  "./guides/kerala-it-hiring-this-week/",
  "./guides/verify-jobs-before-you-apply/",
  "./job.html",
  "./company.html",
  "./404.html",
  "./contact/",
  "./join/",
  "./review/",
  "./media/",
  "./sarang/",
  "./social/",
  "./social-post/",
  "./onam/",
  "./rajaonam/",
  "./cpe/",
  "./news/",
  "./news-article/",
  "./services/",
  "./build/",
  "./privacy/",
  "./terms/",
  "./safety/",
  "./favicon.ico",
  "./assets/icons/favicon-48.png",
  "./assets/icons/favicon-192.png",
  "./assets/icons/favicon-180.png",
  "./css/styles.css?v=20261205page",
  "./css/sarang.css?v=20261030revamp",
  "./js/sarang.js?v=20261030revamp",
  "./css/onam.css?v=20260904v",
  "./css/jobs-marketplace.css?v=20261215lip",
  "./css/recruit-premium.css?v=20260905g",
  "./css/product-theme.css?v=20260905c",
  "./css/contact-premium.css?v=20260911i",
  "./css/ats-checker.css?v=20261102tools",
  "./css/resume-builder.css?v=20260911i",
  "./css/job-detail-premium.css?v=20261205nobg",
  "./css/company-premium.css?v=20260905a",
  "./assets/media/cpe-opscloud.png?v=20260902b",
  "./assets/media/onam-bg-light.svg",
  "./js/disclaimer.js?v=20260825b",
  "./js/site.js?v=20261110ip",
  "./js/ads.js?v=20260805a",
  "./assets/lottie/job-request.json",
  "./assets/lottie/job-search.json?v=20260802sd",
  "./data/applications-config.js?v=20260904f",
  "./data/site-reviews.json",
  "./js/cyberpark-jobs.js?v=20260805p",
  "./js/infopark-jobs.js?v=20260805p",
  "./js/technopark-jobs.js?v=20260805p",
  "./js/jobs.js?v=20261215lip",
  "./js/ats-checker.js?v=20261118bar",
  "./vendor/pdfjs/pdf.min.js",
  "./vendor/pdfjs/pdf.worker.min.js",
  "./vendor/mammoth/mammoth.browser.min.js",
  "./js/hiring-portal.js?v=20260905a",
  "./js/job-apply.js?v=20260904g",
  "./js/job.js?v=20261205page",
  "./js/job-detail-loader.js?v=20261119a",
  "./js/company.js?v=20261029profile",
  "./js/park-companies.js?v=20261029profile",
  "./data/infopark-companies-data.js?v=20260830d",
  "./data/technopark-companies-data.js?v=20260830d",
  "./data/cyberpark-companies-data.js?v=20260830d",
  "./js/contact.js?v=20260911i",
  "./data/media-data.js?v=20260905b",
  "./js/social.js?v=20260902a",
  "./js/social-post.js?v=20260815b",
  "./assets/media/onam-bg.svg",
  "./data/news-data.js?v=20261030hamilton",
  "./js/news.js?v=20260805x",
  "./js/news-article.js?v=20260805l",
  "./manifest.webmanifest",
  "./assets/logo-infoparkdaily.png"
];

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok && !/no-store/i.test(response.headers.get("Cache-Control") || "")) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (_error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw _error;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && !/no-store/i.test(response.headers.get("Cache-Control") || "")) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);
  return cached || networkPromise;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRELOAD_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin ||
      requestUrl.pathname.startsWith("/v1/") ||
      requestUrl.pathname.startsWith("/infoparkdaily/") ||
      requestUrl.pathname.startsWith("/js/infoparkdaily/") ||
      requestUrl.pathname.startsWith("/resume-builder/") ||
      requestUrl.pathname.startsWith("/js/resume-builder/") ||
      requestUrl.pathname.startsWith("/ats-checker") ||
      requestUrl.pathname.startsWith("/admin/resume-templates/") ||
      requestUrl.pathname.startsWith("/admin/members/")) return;

  const { destination, mode } = event.request;
  if (mode === "navigate" || destination === "style" || destination === "script" || destination === "document") {
    event.respondWith(networkFirst(event.request));
    return;
  }

  event.respondWith(staleWhileRevalidate(event.request));
});
