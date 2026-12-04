/* Walk-in drive page: /walkin/?id=<job-id>
 *
 * Shows everything about one walk-in drive on a single page: dates, time, venue (with map),
 * contacts, every open role at the same drive, requirements and how to apply.
 * Roles are grouped with the given job when they share company, walk-in dates and venue.
 * Full records (requirements, how to apply) come from /data/job-details/<shard>.json,
 * the same files job pages use.
 */
(function () {
  "use strict";

  var root = document.getElementById("walkin-root");
  if (!root) return;

  var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function norm(value) {
    return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function idFromUrl() {
    try {
      var q = new URLSearchParams(window.location.search).get("id");
      if (q) return q.trim().toLowerCase();
    } catch (_e) {}
    var m = String(window.location.pathname || "").match(/\/walkin\/([^\/?#]+)\/?$/i);
    return m ? decodeURIComponent(m[1]).trim().toLowerCase() : "";
  }

  /* Must match shardOf() in scripts/build-jobs-index.mjs (FNV-1a, 32-bit). */
  function shardOf(id, shards) {
    var h = 0x811c9dc5;
    var s = String(id || "").trim().toLowerCase();
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h % shards;
  }

  var shardCache = {};
  function loadShard(n) {
    if (!shardCache[n]) {
      var url = "/data/job-details/" + n + ".json?v=" + encodeURIComponent(window.IPD_JOBS_VERSION || "");
      shardCache[n] = fetch(url, { credentials: "same-origin" })
        .then(function (res) {
          return res.ok ? res.json() : {};
        })
        .catch(function () {
          return {};
        });
    }
    return shardCache[n];
  }

  function withDetails(job) {
    var shards = Number(window.IPD_JOBS_SHARDS) || 0;
    if (!shards) return Promise.resolve(job);
    var id = String(job.id || "").toLowerCase();
    return loadShard(shardOf(id, shards)).then(function (byId) {
      return byId && byId[id] ? Object.assign({}, job, byId[id]) : job;
    });
  }

  function usablePhone(text) {
    var t = String(text || "").trim();
    if (!t || /not officially|verified from|not available|n\/?a\b/i.test(t)) return "";
    return t.replace(/\D/g, "").length >= 6 ? t : "";
  }

  function phonesOf(job) {
    return String(job.phone || "")
      .split(/[,/;]|\bor\b/i)
      .map(function (p) {
        return usablePhone(p);
      })
      .filter(Boolean);
  }

  function isWalkIn(job) {
    return Boolean(job && (job.isWalkIn || job.walkin || job.walkinDates || job.walkInDate));
  }

  function walkDates(job) {
    return job.walkinDates || job.walkInDate || "";
  }

  function venueOf(job) {
    return job.walkinLocation || job.address || job.location || "";
  }

  function parseIso(value) {
    var m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }

  function fmt(d) {
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  /* Start = walkInDate (ISO). End = applyDeadline only when it is within two weeks and the
   * walk-in date text names that day (e.g. "7–11 Dec"); otherwise a one-day drive. */
  function driveWindow(job) {
    var start = parseIso(job.walkInDate);
    if (!start) return null;
    var end = parseIso(job.applyDeadline);
    var text = String(job.walkinDates || "");
    var spans = end && end >= start && (end - start) / 86400000 <= 13;
    if (!spans || !new RegExp("\\b" + end.getDate() + "\\b").test(text)) end = start;
    return { start: start, end: end };
  }

  function statusOf(win) {
    if (!win) return null;
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var day = 86400000;
    if (today > win.end) return { cls: "ended", text: "This walk-in drive has ended" };
    if (today >= win.start) {
      return win.end.getTime() === today.getTime()
        ? { cls: "live", text: "Happening today — last day" }
        : { cls: "live", text: "Happening now · last day " + fmt(win.end) };
    }
    var days = Math.round((win.start - today) / day);
    return { cls: "soon", text: days === 1 ? "Starts tomorrow" : "Starts in " + days + " days" };
  }

  function sameDrive(a, b) {
    return (
      norm(a.company) === norm(b.company) &&
      norm(walkDates(a)) === norm(walkDates(b)) &&
      norm(venueOf(a)) === norm(venueOf(b))
    );
  }

  function roleTitle(job) {
    return (job.roles && job.roles[0]) || job.title || "Role";
  }

  function expLabel(job) {
    var r = job.experienceRange || job.experienceYears || "";
    if (r) return r;
    if (job.experience === "fresher") return "Fresher";
    if (job.experience === "experienced") return "Experienced";
    if (job.experience === "both") return "Fresher / Experienced";
    return "";
  }

  function list(items) {
    return "<ul class=\"walkin-list\">" + items.map(function (x) {
      return "<li>" + esc(x) + "</li>";
    }).join("") + "</ul>";
  }

  function card(icon, label, body) {
    return (
      "<div class=\"walkin-fact\"><span class=\"walkin-fact-icon\" aria-hidden=\"true\">" + icon +
      "</span><div><p class=\"walkin-fact-label\">" + esc(label) + "</p><div class=\"walkin-fact-value\">" +
      body + "</div></div></div>"
    );
  }

  function section(title, body) {
    return "<section class=\"walkin-card\"><h2>" + esc(title) + "</h2>" + body + "</section>";
  }

  function notFound(message) {
    root.innerHTML =
      "<div class=\"walkin-card walkin-empty\"><h1>Walk-in drive not found</h1><p>" + esc(message) +
      "</p><p><a class=\"btn btn-primary\" href=\"/jobs/?type=walkin\">See current walk-in drives</a></p></div>";
  }

  function dayList(win) {
    var days = [];
    if (!win) return days;
    for (var d = new Date(win.start); d <= win.end && days.length < 14; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d));
    }
    return days;
  }

  function todayDate() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function expTone(job) {
    if (job.experience === "fresher") return "fresher";
    if (job.experience === "both") return "both";
    return "exp";
  }

  function initials(name) {
    var words = String(name || "").replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/);
    return ((words[0] || "")[0] || "").toUpperCase() + ((words[1] || "")[0] || "").toUpperCase();
  }

  function logoHtml(job) {
    var src = job.logo || "";
    var fallback = "<span class=\"walkin-logo walkin-logo--text\">" + esc(initials(job.company) || "W") + "</span>";
    if (!src) return fallback;
    if (!/^(https?:)?\//.test(src)) src = "/" + src;
    return (
      "<span class=\"walkin-logo\"><img src=\"" + esc(src) + "\" alt=\"\" loading=\"lazy\" " +
      "onerror=\"this.parentNode.outerHTML=this.parentNode.getAttribute('data-fallback')\"></span>"
    ).replace("<span class=\"walkin-logo\">", "<span class=\"walkin-logo\" data-fallback=\"" + esc(fallback) + "\">");
  }

  function telHref(p) {
    return "tel:" + p.replace(/[^\d+]/g, "");
  }

  function render(main, roles) {
    var dates = walkDates(main);
    var time = main.walkinTime || "";
    var venue = venueOf(main);
    var phones = phonesOf(main);
    var email = main.email || "";
    var win = driveWindow(main);
    var status = statusOf(win);
    var days = dayList(win);
    var today = todayDate().getTime();
    var mapsHref = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(venue);
    var pageUrl = window.location.origin + "/walkin/?id=" + encodeURIComponent(main.id);

    document.title = main.company + " Walk-in Drive · " + (dates || "Details") + " | InfoparkDaily";
    var desc = document.querySelector('meta[name="description"]');
    if (desc) {
      desc.setAttribute(
        "content",
        main.company + " walk-in drive" + (dates ? " on " + dates : "") + (time ? ", " + time : "") +
          ". " + roles.length + " position" + (roles.length === 1 ? "" : "s") + ". Venue, contacts and how to apply."
      );
    }

    /* Requirements every role shares go in one list; the rest stay with their role. */
    var reqSets = roles.map(function (r) {
      return (r.requirements || []).map(function (x) {
        return String(x).trim();
      }).filter(Boolean);
    });
    var common = reqSets.length > 1
      ? reqSets[0].filter(function (x) {
          return reqSets.every(function (set) {
            return set.indexOf(x) !== -1;
          });
        })
      : reqSets[0] || [];

    /* ---- Hero ---- */
    var calendar = days.length
      ? "<ol class=\"walkin-days\" aria-label=\"Drive days\">" + days.map(function (d) {
          var cls = d.getTime() === today ? " is-today" : d.getTime() < today ? " is-past" : "";
          return (
            "<li class=\"walkin-day" + cls + "\"><span class=\"walkin-day-wk\">" + WEEKDAYS[d.getDay()] +
            "</span><span class=\"walkin-day-num\">" + d.getDate() + "</span><span class=\"walkin-day-mon\">" +
            MONTHS[d.getMonth()] + "</span>" + (d.getTime() === today ? "<span class=\"walkin-day-tag\">Today</span>" : "") + "</li>"
          );
        }).join("") + "</ol>"
      : "<p class=\"walkin-days-text\">📅 " + esc(dates || "Check the date with the company") + "</p>";

    var actions = [];
    if (email) {
      actions.push(
        "<a class=\"btn btn-primary\" href=\"mailto:" + esc(email) + "?subject=" +
          esc(encodeURIComponent("Walk-in drive – " + main.company)) + "\">Email your resume</a>"
      );
    }
    if (venue) {
      actions.push("<a class=\"btn btn-secondary\" href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Get directions</a>");
    }
    if (phones.length) {
      actions.push("<a class=\"btn btn-secondary\" href=\"" + esc(telHref(phones[0])) + "\">Call</a>");
    }

    var hero =
      "<header class=\"walkin-hero\">" +
      "<div class=\"walkin-hero-main\">" +
      "<div class=\"walkin-hero-id\">" + logoHtml(main) +
      "<div><p class=\"walkin-kicker\">Walk-in drive</p><h1>" + esc(main.company) + "</h1></div></div>" +
      "<p class=\"walkin-hero-meta\">" +
      "<span>" + roles.length + " position" + (roles.length === 1 ? "" : "s") + "</span>" +
      (time ? "<span>⏰ " + esc(time) + "</span>" : "") +
      (main.location ? "<span>📍 " + esc(main.location) + "</span>" : "") +
      "</p>" +
      (status ? "<p class=\"walkin-status walkin-status--" + status.cls + "\"><span class=\"walkin-status-dot\" aria-hidden=\"true\"></span>" + esc(status.text) + "</p>" : "") +
      (actions.length ? "<div class=\"walkin-actions\">" + actions.join("") + "</div>" : "") +
      "</div>" +
      "<div class=\"walkin-hero-cal\"><p class=\"walkin-cal-label\">" + esc(dates || "Drive dates") + "</p>" + calendar + "</div>" +
      "</header>";

    /* ---- Positions ---- */
    var rolesHtml = roles.map(function (r) {
      var extra = (r.requirements || []).filter(function (x) {
        return common.indexOf(String(x).trim()) === -1;
      });
      var showQual = r.qualification && !extra.some(function (x) {
        return /degree|diploma|graduate|qualification/i.test(x);
      });
      var exp = expLabel(r);
      var href = "/job/" + encodeURIComponent(r.id);
      return (
        "<li class=\"walkin-role\">" +
        "<a class=\"walkin-role-title\" href=\"" + esc(href) + "\">" + esc(roleTitle(r)) + "</a>" +
        (exp ? "<span class=\"walkin-chip walkin-chip--" + expTone(r) + "\">" + esc(exp) + "</span>" : "") +
        (showQual ? "<p class=\"walkin-role-meta\">" + esc(r.qualification) + "</p>" : "") +
        (extra.length ? "<ul class=\"walkin-role-reqs\">" + extra.map(function (x) {
          return "<li>" + esc(x) + "</li>";
        }).join("") + "</ul>" : "") +
        "<a class=\"walkin-role-link\" href=\"" + esc(href) + "\">View role <span aria-hidden=\"true\">→</span></a>" +
        "</li>"
      );
    }).join("");

    var main_col =
      "<div class=\"walkin-main\">" +
      "<section class=\"walkin-card\"><div class=\"walkin-card-head\"><h2>Open positions</h2><span class=\"walkin-count\">" +
      roles.length + "</span></div><ul class=\"walkin-roles\">" + rolesHtml + "</ul></section>" +
      (common.length
        ? "<section class=\"walkin-card\"><h2>" + (roles.length > 1 ? "Requirements for all positions" : "Requirements") +
          "</h2><ul class=\"walkin-checks\">" + common.map(function (x) {
            return "<li>" + esc(x) + "</li>";
          }).join("") + "</ul></section>"
        : "") +
      (main.howToApply || main.hiringNotes
        ? "<section class=\"walkin-card\"><h2>How to apply</h2>" +
          (main.howToApply ? "<p>" + esc(main.howToApply) + "</p>" : "") +
          (main.hiringNotes ? "<p class=\"walkin-footnote\">" + esc(main.hiringNotes) + "</p>" : "") +
          "</section>"
        : "") +
      "<p class=\"walkin-safety\"><strong>Before you go:</strong> verify this drive on the company’s official website or email. " +
      "InfoparkDaily is not the employer. Never pay anyone for a job or interview.</p>" +
      "</div>";

    /* ---- Sidebar ---- */
    var rows = [];
    rows.push(["📅", "Dates", esc(dates || "Check with the company")]);
    if (time) rows.push(["⏰", "Time", esc(time)]);
    if (venue) {
      rows.push([
        "📍",
        "Venue",
        esc(venue) + "<a class=\"walkin-inline-link\" href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Open in Google Maps →</a>"
      ]);
    }
    if (phones.length) {
      rows.push(["📞", "Phone", phones.map(function (p) {
        return "<a href=\"" + esc(telHref(p)) + "\">" + esc(p) + "</a>";
      }).join("<br>")]);
    }
    if (email) rows.push(["✉️", "Email", "<a href=\"mailto:" + esc(email) + "\">" + esc(email) + "</a>"]);

    var shareText = main.company + " walk-in drive" + (dates ? " · " + dates : "") + (time ? " · " + time : "") +
      "\n" + roles.map(function (r) {
        return "• " + roleTitle(r);
      }).join("\n") + "\n" + pageUrl;

    var side =
      "<aside class=\"walkin-side\">" +
      "<section class=\"walkin-card walkin-where\"><h2>When &amp; where</h2><dl class=\"walkin-rows\">" +
      rows.map(function (r) {
        return "<div class=\"walkin-row\"><dt><span aria-hidden=\"true\">" + r[0] + "</span>" + r[1] + "</dt><dd>" + r[2] + "</dd></div>";
      }).join("") + "</dl>" +
      (venue
        ? "<div class=\"walkin-map\"><iframe title=\"Walk-in venue map\" src=\"https://maps.google.com/maps?q=" +
          esc(encodeURIComponent(venue)) + "&hl=en&z=16&output=embed\" loading=\"lazy\" referrerpolicy=\"no-referrer-when-downgrade\"></iframe></div>" +
          "<p class=\"walkin-map-note\">Pin placed from the address text. Check it before you travel.</p>"
        : "") +
      "</section>" +
      "<section class=\"walkin-card walkin-share-card\"><h2>Share with a friend</h2><div class=\"walkin-share\">" +
      "<a class=\"btn walkin-share-wa\" href=\"https://wa.me/?text=" + esc(encodeURIComponent(shareText)) +
      "\" target=\"_blank\" rel=\"noopener noreferrer\">WhatsApp</a>" +
      "<button type=\"button\" class=\"btn btn-secondary\" data-copy-link>Copy link</button></div></section>" +
      "</aside>";

    root.innerHTML =
      "<a class=\"walkin-back\" href=\"/job/" + esc(encodeURIComponent(main.id)) + "\">← Back to " + esc(roleTitle(main)) + "</a>" +
      hero +
      "<div class=\"walkin-layout\">" + main_col + side + "</div>";

    var copy = root.querySelector("[data-copy-link]");
    if (copy) {
      copy.addEventListener("click", function () {
        var done = function () {
          copy.textContent = "Link copied";
          setTimeout(function () {
            copy.textContent = "Copy link";
          }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(pageUrl).then(done, function () {
            window.prompt("Copy this link", pageUrl);
          });
        } else {
          window.prompt("Copy this link", pageUrl);
        }
      });
    }
  }

  function start() {
    var id = idFromUrl();
    if (!id) return notFound("No walk-in drive was selected.");
    var jobs = typeof JOBS !== "undefined" && Array.isArray(JOBS) ? JOBS : [];
    var main = jobs.filter(function (j) {
      return String(j.id || "").toLowerCase() === id;
    })[0];
    if (!main || !isWalkIn(main)) {
      return notFound("This walk-in drive has ended or was removed.");
    }
    var group = jobs.filter(function (j) {
      return isWalkIn(j) && sameDrive(j, main);
    });
    group.sort(function (a, b) {
      return a.id === main.id ? -1 : b.id === main.id ? 1 : 0;
    });
    Promise.all(group.map(withDetails)).then(function (full) {
      render(full[0], full);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
