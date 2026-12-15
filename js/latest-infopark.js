/* Hand-picked job pages (/infopark-jobs/latest/, /infopark-jobs/hr/).
   The list lives in data/latest-infopark.js; js/jobs.js renders cards and filters.
   This file runs the "Newest picks / More Infopark jobs" switch, the counts and the share button. */
(function () {
  const cfg = window.IPD_LATEST_INFOPARK;
  if (!cfg || !Array.isArray(cfg.ids)) return;

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function niceDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return "";
    return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  }

  ready(function () {
    const ids = new Set(cfg.ids.map(String));
    const jobs = Array.isArray(window.JOBS) ? window.JOBS : [];
    const dl = window.IPDJobDeadline;
    const isOpen = (job) => !dl || dl.deadlineStatus(job) !== "expired";
    const isInfopark = (job) =>
      String(job.location || "").toLowerCase().includes("infopark") ||
      job.infoparkVerified === true ||
      job.source === "Infopark";

    // First guess from the index; js/jobs.js then sends the exact counts it lists ("ipd:latest-counts").
    let latestCount = jobs.filter((j) => ids.has(String(j.id)) && isOpen(j)).length;
    let moreCount = jobs.filter((j) => !ids.has(String(j.id)) && isInfopark(j) && isOpen(j)).length;

    const $ = (id) => document.getElementById(id);
    function paintCounts() {
      if ($("lip-count-latest")) $("lip-count-latest").textContent = latestCount;
      if ($("lip-count-more")) $("lip-count-more").textContent = moreCount;
    }
    paintCounts();
    const updated = niceDate(cfg.updated);
    if ($("lip-updated") && updated) $("lip-updated").textContent = `Updated ${updated}`;

    const tabs = Array.from(document.querySelectorAll(".lip-scope-btn"));
    const nextBtn = $("lip-next-btn");

    function paint(scope) {
      document.body.dataset.latestScope = scope;
      tabs.forEach((tab) => {
        const on = tab.dataset.scope === scope;
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
      });
      const latest = scope === "latest";
      $("lip-list-title").textContent = latest ? cfg.listTitle || "Newest Infopark picks" : "More open Infopark jobs";
      $("lip-list-note").textContent = latest
        ? `${latestCount} ${cfg.noteLabel || "hand-picked from the Infopark portal"}${updated ? ` · ${updated}` : ""} · open a card for full details`
        : "Every other open Infopark job on InfoparkDaily · newest first";
      $("lip-next-kicker").textContent = latest ? "Seen the newest?" : "Just landed";
      $("lip-next-title").textContent = latest
        ? `${moreCount} more open jobs at Infopark`
        : `${latestCount} ${cfg.nextLabel || "newest Infopark picks"}`;
      $("lip-next-text").textContent = latest
        ? "Every other open Infopark job on InfoparkDaily, with the same filters."
        : "The latest hand-picked openings from the Infopark portal.";
      nextBtn.dataset.scope = latest ? "more" : "latest";
      nextBtn.textContent = latest ? "See more Infopark jobs →" : `← Back to ${cfg.nextLabel || "the newest picks"}`;
    }

    function setScope(scope, scroll) {
      paint(scope);
      window.dispatchEvent(new CustomEvent("ipd:latest-scope", { detail: scope }));
      if (scroll) {
        const target = document.querySelector(".ej-listings-head") || $("job-listings");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    const initial = new URLSearchParams(window.location.search).get("view") === "more" ? "more" : "latest";
    paint(initial);

    window.addEventListener("ipd:latest-counts", (event) => {
      const c = event.detail || {};
      if (Number.isFinite(c.latest)) latestCount = c.latest;
      if (Number.isFinite(c.more)) moreCount = c.more;
      paintCounts();
      paint(document.body.dataset.latestScope || initial);
    });

    tabs.forEach((tab) => tab.addEventListener("click", () => setScope(tab.dataset.scope, false)));
    nextBtn.addEventListener("click", () => setScope(nextBtn.dataset.scope, true));

    const share = $("lip-share");
    if (share) {
      share.addEventListener("click", async () => {
        const url = `${window.location.origin}${window.location.pathname}`;
        const title = `${cfg.title || "Latest Infopark Jobs"} | InfoparkDaily`;
        if (navigator.share) {
          try {
            await navigator.share({ title, text: cfg.title || "The newest Infopark job openings", url });
            return;
          } catch (_e) {
            /* fall through to copy */
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          share.querySelector("span").textContent = "Link copied";
          setTimeout(() => (share.querySelector("span").textContent = "Share"), 2000);
        } catch (_e) {
          window.prompt("Copy this link", url);
        }
      });
    }
  });
})();
