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
    const picksGuess = jobs.filter((j) => ids.has(String(j.id)) && isOpen(j)).length;
    const moreGuess = jobs.filter((j) => !ids.has(String(j.id)) && isInfopark(j) && isOpen(j)).length;
    const counts = {
      picks: picksGuess,
      more: moreGuess,
      latest: cfg.combined ? picksGuess + moreGuess : picksGuess
    };

    const $ = (id) => document.getElementById(id);
    const setText = (id, text) => {
      const el = $(id);
      if (el) el.textContent = text;
    };
    function paintCounts() {
      setText("lip-count-latest", counts.latest);
      setText("lip-count-picks", counts.picks);
      setText("lip-count-more", counts.more);
    }
    paintCounts();
    const updated = niceDate(cfg.updated);
    if (updated) setText("lip-updated", `Updated ${updated}`);

    const tabs = Array.from(document.querySelectorAll(".lip-scope-btn"));
    const nextBtn = $("lip-next-btn");
    const nextPanel = $("lip-next");
    const when = updated ? ` · ${updated}` : "";

    /* What each view says, and where the panel under the grid leads. */
    function views() {
      const v = {
        picks: {
          title: cfg.listTitle || "Newest Infopark picks",
          note: `${counts.picks} ${cfg.noteLabel || "hand-picked from the Infopark portal"}${when} · open a card for full details`,
          next: cfg.combined
            ? { scope: "latest", kicker: "Want more?", title: `All ${counts.latest} latest Infopark jobs`, text: "These picks first, then every other recent Infopark job.", btn: "See all latest jobs →" }
            : { scope: "more", kicker: "Seen these?", title: `${counts.more} more open jobs at Infopark`, text: "Every other open Infopark job on InfoparkDaily, with the same filters.", btn: "See more Infopark jobs →" }
        },
        more: {
          title: "More open Infopark jobs",
          note: "Every other open Infopark job on InfoparkDaily · newest first",
          next: { scope: cfg.combined ? "picks" : "latest", kicker: "Just landed", title: `${counts.picks} ${cfg.nextLabel || "newest Infopark picks"}`, text: "The latest hand-picked openings.", btn: `← Back to ${cfg.nextLabel || "the newest picks"}` }
        }
      };
      v.latest = cfg.combined
        ? { title: cfg.combinedTitle || "Latest Infopark jobs", note: `${cfg.combinedNote || "Top picks first, then every recent Infopark job"}${when}`, next: null }
        : v.picks;
      return v;
    }

    function paint(scope) {
      document.body.dataset.latestScope = scope;
      tabs.forEach((tab) => {
        const on = tab.dataset.scope === scope;
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
      });
      const all = views();
      const view = all[scope] || all.latest;
      setText("lip-list-title", view.title);
      setText("lip-list-note", view.note);
      if (nextPanel) nextPanel.hidden = !view.next;
      if (view.next) {
        setText("lip-next-kicker", view.next.kicker);
        setText("lip-next-title", view.next.title);
        setText("lip-next-text", view.next.text);
        nextBtn.dataset.scope = view.next.scope;
        nextBtn.textContent = view.next.btn;
      }
    }

    function setScope(scope, scroll) {
      paint(scope);
      window.dispatchEvent(new CustomEvent("ipd:latest-scope", { detail: scope }));
      if (scroll) {
        const target = document.querySelector(".ej-listings-head") || $("job-listings");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    const viewParam = new URLSearchParams(window.location.search).get("view");
    const initial = viewParam === "more" || viewParam === "picks" ? viewParam : "latest";
    paint(initial);

    window.addEventListener("ipd:latest-counts", (event) => {
      const c = event.detail || {};
      ["latest", "picks", "more"].forEach((k) => {
        if (Number.isFinite(c[k])) counts[k] = c[k];
      });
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
