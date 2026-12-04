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

  /* Start = walkInDate (ISO). End = applyDeadline when it is an ISO date on or after the start. */
  function driveWindow(job) {
    var start = parseIso(job.walkInDate);
    if (!start) return null;
    var end = parseIso(job.applyDeadline);
    if (!end || end < start) end = start;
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

  function render(main, roles) {
    var dates = walkDates(main);
    var time = main.walkinTime || "";
    var venue = venueOf(main);
    var phones = phonesOf(main);
    var email = main.email || "";
    var win = driveWindow(main);
    var status = statusOf(win);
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
    var common = reqSets.length
      ? reqSets[0].filter(function (x) {
          return reqSets.every(function (set) {
            return set.indexOf(x) !== -1;
          });
        })
      : [];

    var facts = [
      card("📅", "Dates", esc(dates || "Check with the company")),
      time ? card("⏰", "Time", esc(time)) : "",
      venue
        ? card(
            "📍",
            "Venue",
            esc(venue) + "<br><a href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Get directions →</a>"
          )
        : "",
      phones.length
        ? card(
            "📞",
            "Phone",
            phones.map(function (p) {
              return "<a href=\"tel:" + esc(p.replace(/[^\d+]/g, "")) + "\">" + esc(p) + "</a>";
            }).join("<br>")
          )
        : "",
      email ? card("✉️", "Email", "<a href=\"mailto:" + esc(email) + "\">" + esc(email) + "</a>") : ""
    ].join("");

    var rolesHtml = roles.map(function (r) {
      var extra = (r.requirements || []).filter(function (x) {
        return common.indexOf(String(x).trim()) === -1;
      });
      var exp = expLabel(r);
      return (
        "<li class=\"walkin-role" + (r.id === main.id ? " is-current" : "") + "\">" +
        "<div class=\"walkin-role-head\"><a class=\"walkin-role-title\" href=\"/job/" + esc(encodeURIComponent(r.id)) + "\">" +
        esc(roleTitle(r)) + "</a>" + (exp ? "<span class=\"walkin-chip\">" + esc(exp) + "</span>" : "") + "</div>" +
        (r.qualification ? "<p class=\"walkin-role-meta\">Qualification: " + esc(r.qualification) + "</p>" : "") +
        (extra.length ? list(extra) : "") +
        "<a class=\"walkin-role-link\" href=\"/job/" + esc(encodeURIComponent(r.id)) + "\">Full role details →</a></li>"
      );
    }).join("");

    var actions = [];
    if (email) {
      actions.push(
        "<a class=\"btn btn-primary\" href=\"mailto:" + esc(email) + "?subject=" +
          esc(encodeURIComponent("Walk-in drive – " + main.company)) + "\">Email your resume</a>"
      );
    }
    if (phones.length) {
      actions.push("<a class=\"btn btn-secondary\" href=\"tel:" + esc(phones[0].replace(/[^\d+]/g, "")) + "\">Call " + esc(phones[0]) + "</a>");
    }
    if (venue) {
      actions.push("<a class=\"btn btn-secondary\" href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Get directions</a>");
    }

    var shareText = main.company + " walk-in drive" + (dates ? " · " + dates : "") + (time ? " · " + time : "") +
      "\n" + roles.map(function (r) {
        return "• " + roleTitle(r);
      }).join("\n") + "\n" + pageUrl;

    root.innerHTML =
      "<a class=\"walkin-back\" href=\"/job/" + esc(encodeURIComponent(main.id)) + "\">← Back to " + esc(roleTitle(main)) + "</a>" +
      "<header class=\"walkin-hero\">" +
      "<p class=\"walkin-kicker\">Walk-in drive</p>" +
      "<h1>" + esc(main.company) + " walk-in drive</h1>" +
      "<p class=\"walkin-sub\">" + esc([dates, time].filter(Boolean).join(" · ")) + "</p>" +
      (status ? "<p class=\"walkin-status walkin-status--" + status.cls + "\">" + esc(status.text) + "</p>" : "") +
      (actions.length ? "<div class=\"walkin-actions\">" + actions.join("") + "</div>" : "") +
      "</header>" +
      "<div class=\"walkin-facts\">" + facts + "</div>" +
      section(
        roles.length === 1 ? "Position" : roles.length + " positions at this drive",
        "<ul class=\"walkin-roles\">" + rolesHtml + "</ul>"
      ) +
      (common.length ? section(roles.length > 1 ? "Requirements for all positions" : "Requirements", list(common)) : "") +
      (main.howToApply ? section("How to apply", "<p>" + esc(main.howToApply) + "</p>") : "") +
      (main.hiringNotes ? section("Notes", "<p>" + esc(main.hiringNotes) + "</p>") : "") +
      (venue
        ? section(
            "Venue map",
            "<div class=\"walkin-map\"><iframe title=\"Walk-in venue map\" src=\"https://maps.google.com/maps?q=" +
              esc(encodeURIComponent(venue)) + "&hl=en&z=16&output=embed\" loading=\"lazy\" referrerpolicy=\"no-referrer-when-downgrade\"></iframe></div>" +
              "<p class=\"walkin-map-note\">The pin is placed from the address text. Check it before you travel.</p>"
          )
        : "") +
      section(
        "Share this walk-in",
        "<div class=\"walkin-share\"><a class=\"btn walkin-share-wa\" href=\"https://wa.me/?text=" +
          esc(encodeURIComponent(shareText)) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Share on WhatsApp</a>" +
          "<button type=\"button\" class=\"btn btn-secondary\" data-copy-link>Copy link</button></div>"
      ) +
      "<p class=\"walkin-safety\"><strong>Note:</strong> Verify this drive on the company’s official website or email before you go. " +
      "InfoparkDaily is not the employer. Never pay anyone for a job or interview.</p>";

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
