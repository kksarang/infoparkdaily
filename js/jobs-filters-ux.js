/* Filter panel polish for the jobs boards (/jobs/, /infopark-jobs/, /jobs/saved/ …).
   js/jobs.js owns the filtering; this file only reshapes the panel:
   - each filter group folds open/closed, and a folded group shows what is picked in it;
   - an "Active filters" row with one removable chip per pick;
   - long chip lists (city, skills, category) show 8 at first, with "Show all";
   - the mobile "Done" button says how many jobs the filters leave. */
(function () {
  const sheet = document.getElementById("jobs-filters-sheet");
  if (!sheet) return;

  /* Groups that start open; the rest start folded unless something in them is picked. */
  const OPEN_BY_DEFAULT = new Set(["jobs-years", "jobs-filters", "jobs-status", "jobs-park"]);
  /* Long lists shortened to their first chips; the main groups always show every chip. */
  const CLAMPED = new Set(["jobs-tags", "jobs-city", "jobs-skill"]);
  const CLAMP_SHOW = 8;

  const groups = [];
  let uid = 0;

  function cleanLabel(btn) {
    return (btn.textContent || "")
      .replace(/\s*\(\d[\d,]*\)\s*$/, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function chipsOf(group) {
    return Array.from(group.box.querySelectorAll("button"));
  }

  /* The first chip of a group is its "no filter" choice (Any / All / Open jobs / All parks …). */
  function picked(group) {
    const chips = chipsOf(group);
    return chips.slice(1).filter((b) => b.classList.contains("is-active"));
  }

  function setOpen(group, open) {
    group.open = open;
    group.block.classList.toggle("ipf-collapsed", !open);
    group.head.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function build() {
    sheet.querySelectorAll(".ej-filter-block.jobs-filter-group").forEach((block) => {
      const caption = block.querySelector(":scope > .jobs-filter-caption");
      const box = block.querySelector(":scope > .jobs-filters, :scope > .jobs-tags, :scope > [role='group']");
      if (!caption || !box || block.dataset.ipf) return;
      block.dataset.ipf = "1";
      if (!box.id) box.id = `ipf-box-${++uid}`;

      const raw = caption.textContent.replace(/\s+/g, " ").trim();
      const multi = /pick more than one/i.test(raw);
      const title = raw.replace(/\s*·\s*pick more than one/i, "").trim();

      const head = document.createElement("button");
      head.type = "button";
      head.className = "ipf-head";
      head.setAttribute("aria-controls", box.id);
      head.innerHTML =
        `<span class="ipf-title"></span>` +
        (multi ? `<span class="ipf-multi">Multi</span>` : "") +
        `<span class="ipf-summary"></span>` +
        `<span class="ipf-badge" hidden></span>` +
        `<svg class="ipf-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
      head.querySelector(".ipf-title").textContent = title;
      caption.hidden = true;
      caption.insertAdjacentElement("afterend", head);

      const group = { block, box, head, title, multi, open: true, clampBtn: null };
      groups.push(group);

      head.addEventListener("click", () => setOpen(group, !group.open));

      if (CLAMPED.has(box.id)) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "ipf-more";
        box.insertAdjacentElement("afterend", more);
        group.clampBtn = more;
        group.expanded = false;
        more.addEventListener("click", () => {
          group.expanded = !group.expanded;
          refresh(true);
        });
      }

      const startOpen = OPEN_BY_DEFAULT.has(box.id) || picked(group).length > 0;
      setOpen(group, startOpen);
    });
  }

  /* Active-filters row, under the panel heading */
  const bar = document.createElement("div");
  bar.className = "ipf-active";
  bar.hidden = true;
  bar.setAttribute("aria-label", "Active filters");
  const head = sheet.querySelector(".ej-filters-head");
  if (head) head.insertAdjacentElement("afterend", bar);

  function renderBar() {
    const items = [];
    groups.forEach((group, gi) => {
      picked(group).forEach((btn) => items.push({ gi, btn, label: cleanLabel(btn), title: group.title }));
    });
    const company = document.getElementById("jobs-company");
    const companyVal = company && company.value.trim();
    bar.hidden = items.length === 0 && !companyVal;
    if (bar.hidden) {
      bar.innerHTML = "";
      return;
    }
    bar.innerHTML =
      `<p class="ipf-active-label">Active filters</p><div class="ipf-active-chips">` +
      (companyVal
        ? `<button type="button" class="ipf-chip" data-company="1" aria-label="Remove company filter"><span>Company: ${escapeHtml(companyVal)}</span><b aria-hidden="true">×</b></button>`
        : "") +
      items
        .map(
          (it, i) =>
            `<button type="button" class="ipf-chip" data-i="${i}" aria-label="Remove ${escapeHtml(it.title)}: ${escapeHtml(it.label)}"><span>${escapeHtml(it.label)}</span><b aria-hidden="true">×</b></button>`
        )
        .join("") +
      `</div>`;
    bar.querySelectorAll(".ipf-chip[data-i]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const it = items[Number(chip.dataset.i)];
        const group = groups[it.gi];
        /* Multi-pick groups drop just this chip; single-pick groups go back to their "Any" chip. */
        if (group.multi) it.btn.click();
        else chipsOf(group)[0].click();
      });
    });
    const companyChip = bar.querySelector(".ipf-chip[data-company]");
    if (companyChip) {
      companyChip.addEventListener("click", () => {
        const clear = document.getElementById("jobs-clear-company");
        if (clear) clear.click();
        else {
          company.value = "";
          company.dispatchEvent(new Event("input", { bubbles: true }));
          company.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function renderGroups() {
    groups.forEach((group) => {
      const sel = picked(group);
      const summary = group.head.querySelector(".ipf-summary");
      const badge = group.head.querySelector(".ipf-badge");
      const labels = sel.map(cleanLabel);
      summary.textContent = labels.length ? labels.slice(0, 2).join(", ") + (labels.length > 2 ? ` +${labels.length - 2}` : "") : "";
      badge.hidden = labels.length === 0;
      badge.textContent = labels.length;
      group.block.classList.toggle("ipf-has-pick", labels.length > 0);

      if (group.clampBtn) {
        const chips = chipsOf(group);
        const clamp = !group.expanded && chips.length > CLAMP_SHOW + 1;
        chips.forEach((chip, i) => {
          chip.classList.toggle("ipf-hide", clamp && i >= CLAMP_SHOW && !chip.classList.contains("is-active"));
        });
        group.clampBtn.hidden = chips.length <= CLAMP_SHOW + 1;
        group.clampBtn.textContent = group.expanded ? "Show less" : `Show all ${chips.length - 1}`;
        group.clampBtn.setAttribute("aria-expanded", group.expanded ? "true" : "false");
      }
    });
  }

  /* "Done" on mobile says how many jobs are left */
  function renderDone() {
    const done = document.getElementById("jobs-filter-done");
    const count = document.getElementById("jobs-count");
    if (!done || !count) return;
    const m = /([\d,]+)\s+listings?/.exec(count.textContent || "");
    if (!m) return;
    const n = Number(m[1].replace(/,/g, ""));
    done.textContent = n === 0 ? "No jobs — adjust filters" : `Show ${n.toLocaleString("en-IN")} job${n === 1 ? "" : "s"}`;
  }

  let lastSig = "";
  function signature() {
    const company = document.getElementById("jobs-company");
    return (
      groups
        .map((g) => chipsOf(g).length + ":" + picked(g).map(cleanLabel).join("|") + ":" + (g.expanded ? 1 : 0))
        .join(";") +
      "#" +
      (company ? company.value : "") +
      "#" +
      ((document.getElementById("jobs-count") || {}).textContent || "")
    );
  }

  function refresh(force) {
    build();
    const sig = signature();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    renderGroups();
    renderBar();
    renderDone();
  }

  let queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      refresh(false);
    });
  }

  function start() {
    refresh(true);
    new MutationObserver(queue).observe(sheet, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"]
    });
    const company = document.getElementById("jobs-company");
    if (company) company.addEventListener("change", queue);
  }

  /* jobs.js fills the chips on load; start once it has run. */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
