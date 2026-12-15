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

  function notFound(message) {
    root.innerHTML =
      "<div class=\"wk-card wk-empty\"><h1>Walk-in drive not found</h1><p>" + esc(message) +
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
    var fallback = "<span class=\"wk-logo wk-logo--text\">" + esc(initials(job.company) || "W") + "</span>";
    if (!src) return fallback;
    if (!/^(https?:)?\//.test(src)) src = "/" + src;
    return (
      "<span class=\"wk-logo\"><img src=\"" + esc(src) + "\" alt=\"\" loading=\"lazy\" " +
      "onerror=\"this.parentNode.outerHTML=this.parentNode.getAttribute('data-fallback')\"></span>"
    ).replace("<span class=\"wk-logo\">", "<span class=\"wk-logo\" data-fallback=\"" + esc(fallback) + "\">");
  }

  function telHref(p) {
    return "tel:" + p.replace(/[^\d+]/g, "");
  }

  /* "9 AM – 5 PM", "10:00 – 16:00", "10:30 AM to 1 PM" → minutes from midnight. */
  function parseHours(text) {
    var m = String(text || "").match(
      /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/i
    );
    if (!m) return null;
    function mer(x) {
      return x ? x.replace(/\./g, "").toLowerCase() : "";
    }
    function to24(h, mm, ap) {
      h = Number(h);
      if (ap === "pm" && h < 12) h += 12;
      if (ap === "am" && h === 12) h = 0;
      return h * 60 + Number(mm || 0);
    }
    var ap2 = mer(m[6]);
    var ap1 = mer(m[3]) || ap2;
    var start = to24(m[1], m[2], ap1);
    var end = to24(m[4], m[5], ap2);
    if (!mer(m[3]) && start > end) start = to24(m[1], m[2], "am");
    if (start >= end || end > 24 * 60) return null;
    return { start: start, end: end };
  }

  function clock(mins) {
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    var ap = h >= 12 ? "PM" : "AM";
    var h12 = h % 12 || 12;
    return h12 + (m ? ":" + (m < 10 ? "0" : "") + m : "") + " " + ap;
  }

  function nowMinutes() {
    var n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  }

  function statusOf(win, hours) {
    if (!win) return null;
    var today = todayDate();
    var day = 86400000;
    var last = win.end.getTime() === today.getTime();
    if (today > win.end) return { cls: "ended", text: "This walk-in drive has ended" };
    if (today >= win.start) {
      if (hours) {
        var now = nowMinutes();
        if (now < hours.start) return { cls: "live", text: "Today · opens at " + clock(hours.start) };
        if (now < hours.end) return { cls: "live", text: "Open now · until " + clock(hours.end) };
        if (last) return { cls: "ended", text: "This walk-in drive has ended" };
        return { cls: "soon", text: "Closed for today · reopens tomorrow " + clock(hours.start) };
      }
      return last
        ? { cls: "live", text: "Happening today — last day" }
        : { cls: "live", text: "Happening now · last day " + fmt(win.end) };
    }
    var days = Math.round((win.start - today) / day);
    return { cls: "soon", text: days === 1 ? "Starts tomorrow" : "Starts in " + days + " days" };
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function ymd(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  }

  function hm(mins) {
    return pad(Math.floor(mins / 60)) + pad(mins % 60) + "00";
  }

  function calendarInfo(main, win, hours, roles, venue) {
    if (!win) return null;
    var count = Math.round((win.end - win.start) / 86400000) + 1;
    var title = main.company + " walk-in drive";
    var details =
      "Positions: " + roles.map(roleTitle).join(", ") + "\n" +
      (main.howToApply ? main.howToApply + "\n" : "") +
      "Details: " + window.location.origin + "/walkin/?id=" + encodeURIComponent(main.id);
    var gDates, ics;
    if (hours) {
      gDates = ymd(win.start) + "T" + hm(hours.start) + "/" + ymd(win.start) + "T" + hm(hours.end);
    } else {
      var after = new Date(win.end);
      after.setDate(after.getDate() + 1);
      gDates = ymd(win.start) + "/" + ymd(after);
    }
    var google =
      "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(title) +
      "&dates=" + gDates + "&ctz=Asia/Kolkata&details=" + encodeURIComponent(details) +
      "&location=" + encodeURIComponent(venue) +
      (hours && count > 1 ? "&recur=" + encodeURIComponent("RRULE:FREQ=DAILY;COUNT=" + count) : "");
    function icsEsc(s) {
      return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    }
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//InfoparkDaily//Walk-in//EN",
      "BEGIN:VEVENT",
      "UID:" + main.id + "@infoparkdaily.online",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""),
      "SUMMARY:" + icsEsc(title),
      "LOCATION:" + icsEsc(venue),
      "DESCRIPTION:" + icsEsc(details)
    ];
    if (hours) {
      lines.push("DTSTART;TZID=Asia/Kolkata:" + ymd(win.start) + "T" + hm(hours.start));
      lines.push("DTEND;TZID=Asia/Kolkata:" + ymd(win.start) + "T" + hm(hours.end));
      if (count > 1) lines.push("RRULE:FREQ=DAILY;COUNT=" + count);
    } else {
      var next = new Date(win.end);
      next.setDate(next.getDate() + 1);
      lines.push("DTSTART;VALUE=DATE:" + ymd(win.start));
      lines.push("DTEND;VALUE=DATE:" + ymd(next));
    }
    lines.push("END:VEVENT", "END:VCALENDAR");
    ics = "data:text/calendar;charset=utf-8," + encodeURIComponent(lines.join("\r\n"));
    return { google: google, ics: ics, file: main.company.replace(/[^A-Za-z0-9]+/g, "-") + "-walk-in.ics" };
  }

  /* Other upcoming walk-in drives (next 3 weeks), one card per drive. */
  function otherDrives(main) {
    var jobs = typeof JOBS !== "undefined" && Array.isArray(JOBS) ? JOBS : [];
    var today = todayDate();
    var limit = new Date(today);
    limit.setDate(limit.getDate() + 21);
    var seen = {};
    var out = [];
    jobs.forEach(function (j) {
      if (!isWalkIn(j) || sameDrive(j, main)) return;
      var w = driveWindow(j);
      if (!w || w.end < today || w.start > limit) return;
      var key = norm(j.company) + "|" + norm(walkDates(j)) + "|" + norm(venueOf(j));
      if (seen[key]) {
        seen[key].count++;
        return;
      }
      seen[key] = { job: j, win: w, count: 1 };
      out.push(seen[key]);
    });
    out.sort(function (a, b) {
      return a.win.start - b.win.start;
    });
    return out.slice(0, 6);
  }

  function addEventSchema(main, win, hours, venue, roles) {
    if (!win) return;
    function iso(d, mins) {
      var s = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
      return mins == null ? s : s + "T" + pad(Math.floor(mins / 60)) + ":" + pad(mins % 60) + ":00+05:30";
    }
    var data = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: main.company + " walk-in drive",
      description: "Walk-in interviews for " + roles.map(roleTitle).join(", ") + ".",
      startDate: iso(win.start, hours ? hours.start : null),
      endDate: iso(win.end, hours ? hours.end : null),
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: venue.split(",")[0] || main.company, address: venue },
      organizer: { "@type": "Organization", name: main.company, url: main.website || undefined },
      url: window.location.origin + "/walkin/?id=" + encodeURIComponent(main.id)
    };
    var tag = document.createElement("script");
    tag.type = "application/ld+json";
    tag.textContent = JSON.stringify(data);
    document.head.appendChild(tag);
  }

  /* Line icons (24×24, stroke = currentColor). */
  var ICONS = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    phone: '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    nav: '<path d="m3 11 18-8-8 18-2-8-8-2z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4M8.2 13.2l7.6 4"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m9 12 2 2 4-4"/>'
  };

  function icon(name, cls) {
    return (
      "<svg class=\"wk-ico" + (cls ? " " + cls : "") + "\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" " +
      "stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">" + ICONS[name] + "</svg>"
    );
  }

  function copyText(btn, text, doneLabel) {
    var label = btn.innerHTML;
    var ok = function () {
      btn.classList.add("is-done");
      btn.innerHTML = icon("check") + "<span>" + doneLabel + "</span>";
      setTimeout(function () {
        btn.classList.remove("is-done");
        btn.innerHTML = label;
      }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, function () {
        window.prompt("Copy", text);
      });
    } else {
      window.prompt("Copy", text);
    }
  }

  function render(main, roles) {
    var dates = walkDates(main);
    var time = main.walkinTime || "";
    var venue = venueOf(main);
    var phones = phonesOf(main);
    var email = main.email || "";
    var win = driveWindow(main);
    var hours = parseHours(time);
    var status = statusOf(win, hours);
    var cal = calendarInfo(main, win, hours, roles, venue);
    var days = dayList(win);
    var today = todayDate().getTime();
    var mapsHref = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(venue);
    var pageUrl = window.location.origin + "/walkin/?id=" + encodeURIComponent(main.id);
    var mailHref = email
      ? "mailto:" + email + "?subject=" + encodeURIComponent("Walk-in drive – " + main.company)
      : "";
    /* Drives that need registration first (Google / Microsoft Forms, "register" links). */
    var regHref = /^https?:/i.test(main.applyLink || "") &&
      /forms\.gle|docs\.google\.com\/forms|forms\.cloud\.microsoft|forms\.office\.com|register/i.test(main.applyLink)
      ? main.applyLink
      : "";

    document.title = main.company + " Walk-in Drive · " + (dates || "Details") + " | InfoparkDaily";
    var desc = document.querySelector('meta[name="description"]');
    if (desc) {
      desc.setAttribute(
        "content",
        main.company + " walk-in drive" + (dates ? " on " + dates : "") + (time ? ", " + time : "") +
          ". " + roles.length + " position" + (roles.length === 1 ? "" : "s") + ". Venue, contacts and how to apply."
      );
    }

    /* ---- Requirements: shared by all → shared by a group (fresher / experienced) → role-only ---- */
    function reqs(r) {
      return (r.requirements || []).map(function (x) {
        return String(x).trim();
      }).filter(Boolean);
    }
    function sharedBy(list) {
      if (!list.length) return [];
      var sets = list.map(reqs);
      return sets[0].filter(function (x) {
        return sets.every(function (s) {
          return s.indexOf(x) !== -1;
        });
      });
    }
    var common = roles.length > 1 ? sharedBy(roles) : reqs(roles[0] || {});
    var toneNames = { fresher: "Fresher roles", exp: "Experienced roles", both: "Fresher / experienced roles" };
    var tones = { fresher: [], exp: [], both: [] };
    roles.forEach(function (r) {
      tones[expTone(r)].push(r);
    });
    var groupReqs = {};
    Object.keys(tones).forEach(function (k) {
      if (tones[k].length > 1 && tones[k].length < roles.length) {
        groupReqs[k] = sharedBy(tones[k]).filter(function (x) {
          return common.indexOf(x) === -1;
        });
      }
    });
    function roleOnly(r) {
      var g = groupReqs[expTone(r)] || [];
      return reqs(r).filter(function (x) {
        return common.indexOf(x) === -1 && g.indexOf(x) === -1;
      });
    }

    /* ---- Hero ---- */
    var statusHtml = status
      ? "<span class=\"wk-status wk-status--" + status.cls + "\"><span class=\"wk-dot\"></span>" + esc(status.text) + "</span>"
      : "";
    var metaHtml = [
      time ? "<li>" + icon("clock") + esc(time) + "</li>" : "",
      main.location ? "<li>" + icon("pin") + esc(main.location) + "</li>" : "",
      "<li>" + icon("briefcase") + roles.length + " open position" + (roles.length === 1 ? "" : "s") + "</li>"
    ].join("");
    var heroActions =
      (regHref
        ? "<a class=\"wk-btn wk-btn--primary\" href=\"" + esc(regHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + icon("check") + "Register for walk-in</a>"
        : mailHref ? "<a class=\"wk-btn wk-btn--primary\" href=\"" + esc(mailHref) + "\">" + icon("mail") + "Email your resume</a>" : "") +
      (venue ? "<a class=\"wk-btn wk-btn--ghost\" href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + icon("nav") + "Directions</a>" : "") +
      (phones.length ? "<a class=\"wk-btn wk-btn--ghost\" href=\"" + esc(telHref(phones[0])) + "\">" + icon("phone") + "Call</a>" : "");

    var dayStrip = days.length
      ? "<ol class=\"wk-days\">" + days.map(function (d) {
          var t = d.getTime();
          var cls = t === today ? " is-today" : t < today ? " is-past" : "";
          return (
            "<li class=\"wk-day" + cls + "\"><span>" + WEEKDAYS[d.getDay()] + "</span><b>" + d.getDate() + "</b>" +
            (t === today ? "<i>Today</i>" : "") + "</li>"
          );
        }).join("") + "</ol>"
      : "";
    var bigDate = "";
    if (win) {
      var sameMonth = win.start.getMonth() === win.end.getMonth();
      bigDate =
        win.start.getTime() === win.end.getTime()
          ? win.start.getDate() + " " + MONTHS[win.start.getMonth()]
          : win.start.getDate() + (sameMonth ? "" : " " + MONTHS[win.start.getMonth()]) + "–" + win.end.getDate() + " " + MONTHS[win.end.getMonth()];
    }

    var ticket =
      "<div class=\"wk-ticket\">" +
      "<div class=\"wk-ticket-top\">" +
      "<p class=\"wk-ticket-label\">Walk-in pass</p>" +
      "<p class=\"wk-ticket-date\">" + esc(bigDate || dates || "Date TBC") + "</p>" +
      (win ? "<p class=\"wk-ticket-year\">" + win.start.getFullYear() + (days.length > 1 ? " · " + days.length + " days" : "") + "</p>" : "") +
      dayStrip +
      "</div>" +
      "<div class=\"wk-ticket-cut\" aria-hidden=\"true\"></div>" +
      "<div class=\"wk-ticket-bottom\">" +
      (time ? "<p class=\"wk-ticket-row\">" + icon("clock") + "<span><small>Interview hours</small>" + esc(time) + "</span></p>" : "") +
      (cal
        ? "<div class=\"wk-ticket-cal\"><a href=\"" + esc(cal.google) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + icon("calendar") +
          "Google Calendar</a><a href=\"" + esc(cal.ics) + "\" download=\"" + esc(cal.file) + "\">" + icon("calendar") + "Apple / Outlook</a></div>"
        : "") +
      "</div></div>";

    var hero =
      "<header class=\"wk-hero\">" +
      "<div class=\"wk-hero-glow\" aria-hidden=\"true\"></div>" +
      "<div class=\"wk-hero-main\">" +
      "<div class=\"wk-hero-tags\"><span class=\"wk-tag\">" + icon("spark") + "Walk-in drive</span>" + statusHtml + "</div>" +
      "<div class=\"wk-hero-id\">" + logoHtml(main) + "<div><p class=\"wk-hero-kicker\">We are hiring at</p><h1>" + esc(main.company) + "</h1></div></div>" +
      "<ul class=\"wk-hero-meta\">" + metaHtml + "</ul>" +
      (heroActions ? "<div class=\"wk-hero-actions\">" + heroActions + "</div>" : "") +
      (regHref ? "<p class=\"wk-hero-reg\">" + icon("shield") + "Registration is required before you walk in.</p>" : "") +
      "</div>" + ticket + "</header>";

    /* ---- Quick stats ---- */
    var stats = [
      [roles.length, roles.length === 1 ? "Position" : "Positions", "briefcase"],
      tones.fresher.length ? [tones.fresher.length, "For freshers", "users"] : null,
      days.length ? [days.length, days.length === 1 ? "Drive day" : "Drive days", "calendar"] : null,
      hours ? [Math.round((hours.end - hours.start) / 60) + " hrs", "Each day", "clock"] : null
    ].filter(Boolean);
    var statsHtml = "<ul class=\"wk-stats\">" + stats.map(function (s) {
      return "<li>" + icon(s[2]) + "<b>" + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></li>";
    }).join("") + "</ul>";

    /* ---- Positions ---- */
    var usedTones = Object.keys(tones).filter(function (k) {
      return tones[k].length;
    });
    var chipNames = { fresher: "Fresher", exp: "Experienced", both: "Fresher / Exp." };
    var filters = roles.length > 3 && usedTones.length > 1
      ? "<div class=\"wk-filters\" role=\"group\" aria-label=\"Filter positions\">" +
        "<button type=\"button\" class=\"wk-filter is-active\" data-tone=\"all\" aria-pressed=\"true\">All <span>" + roles.length + "</span></button>" +
        usedTones.map(function (k) {
          return "<button type=\"button\" class=\"wk-filter\" data-tone=\"" + k + "\" aria-pressed=\"false\">" + chipNames[k] +
            " <span>" + tones[k].length + "</span></button>";
        }).join("") + "</div>"
      : "";

    var rolesHtml = roles.map(function (r, i) {
      var exp = expLabel(r);
      var only = roleOnly(r);
      var href = "/job/" + encodeURIComponent(r.id);
      var roleMail = (r.email || email)
        ? "mailto:" + (r.email || email) + "?subject=" +
          encodeURIComponent("Application – " + roleTitle(r) + (dates ? " (Walk-in " + dates + ")" : ""))
        : "";
      return (
        "<li class=\"wk-role\" data-tone=\"" + expTone(r) + "\">" +
        "<span class=\"wk-role-num\">" + (i + 1 < 10 ? "0" : "") + (i + 1) + "</span>" +
        "<div class=\"wk-role-body\">" +
        "<a class=\"wk-role-title\" href=\"" + esc(href) + "\">" + esc(roleTitle(r)) + "</a>" +
        "<div class=\"wk-role-tags\">" + (exp ? "<span class=\"wk-chip wk-chip--" + expTone(r) + "\">" + esc(exp) + "</span>" : "") +
        (r.qualification && !groupReqs[expTone(r)] ? "<span class=\"wk-role-qual\">" + esc(r.qualification) + "</span>" : "") + "</div>" +
        (only.length ? "<p class=\"wk-role-note\">" + only.map(esc).join(" · ") + "</p>" : "") +
        "</div>" +
        "<div class=\"wk-role-actions\">" +
        (roleMail ? "<a class=\"wk-icon-btn\" href=\"" + esc(roleMail) + "\" title=\"Email for this role\" aria-label=\"Email for " + esc(roleTitle(r)) + "\">" + icon("mail") + "</a>" : "") +
        "<a class=\"wk-role-go\" href=\"" + esc(href) + "\">Details" + icon("arrow") + "</a>" +
        "</div></li>"
      );
    }).join("");

    /* ---- Who can apply ---- */
    var whoBlocks = [];
    if (common.length) whoBlocks.push([roles.length > 1 ? "All positions" : "Requirements", common]);
    Object.keys(groupReqs).forEach(function (k) {
      if (groupReqs[k].length) whoBlocks.push([toneNames[k], groupReqs[k]]);
    });
    var whoHtml = whoBlocks.length
      ? "<section class=\"wk-card\"><h2>" + icon("users") + "Who can apply</h2><div class=\"wk-who\">" +
        whoBlocks.map(function (b) {
          return "<div class=\"wk-who-group\"><p class=\"wk-who-label\">" + esc(b[0]) + "</p><ul class=\"wk-checks\">" +
            b[1].map(function (x) {
              return "<li>" + icon("check") + "<span>" + esc(x) + "</span></li>";
            }).join("") + "</ul></div>";
        }).join("") + "</div></section>"
      : "";

    var howHtml = main.howToApply || main.hiringNotes
      ? "<section class=\"wk-card\"><h2>" + icon("briefcase") + "How to apply</h2>" +
        (main.howToApply ? "<p class=\"wk-how\">" + esc(main.howToApply) + "</p>" : "") +
        (main.hiringNotes ? "<p class=\"wk-foot\">" + esc(main.hiringNotes) + "</p>" : "") + "</section>"
      : "";

    var mainCol =
      "<div class=\"wk-main\">" +
      "<section class=\"wk-card\"><div class=\"wk-card-head\"><h2>" + icon("briefcase") + "Open positions</h2>" + filters + "</div>" +
      "<ol class=\"wk-roles\">" + rolesHtml + "</ol></section>" +
      whoHtml + howHtml +
      "<p class=\"wk-safety\">" + icon("shield") + "<span><strong>Stay safe.</strong> Verify this drive on the company’s official website or email before you go. " +
      "InfoparkDaily is not the employer. Never pay anyone for a job or interview.</span></p>" +
      "</div>";

    /* ---- Sidebar ---- */
    var venueCard = venue
      ? "<section class=\"wk-card wk-venue\">" +
        "<div class=\"wk-map\"><iframe title=\"Walk-in venue map\" src=\"https://maps.google.com/maps?q=" + esc(encodeURIComponent(venue)) +
        "&hl=en&z=16&output=embed\" loading=\"lazy\" referrerpolicy=\"no-referrer-when-downgrade\"></iframe></div>" +
        "<div class=\"wk-venue-body\"><p class=\"wk-side-label\">" + icon("pin") + "Interview venue</p>" +
        "<p class=\"wk-venue-addr\">" + esc(venue) + "</p>" +
        "<div class=\"wk-venue-actions\"><a class=\"wk-btn wk-btn--dark\" href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" +
        icon("nav") + "Get directions</a><button type=\"button\" class=\"wk-btn wk-btn--soft\" data-copy-addr>" + icon("copy") + "<span>Copy</span></button></div>" +
        "<p class=\"wk-map-note\">Map pin is placed from the address text. Check it before you travel.</p></div></section>"
      : "";

    var contactRows = phones.map(function (p) {
      return "<a class=\"wk-contact\" href=\"" + esc(telHref(p)) + "\"><span class=\"wk-contact-ico\">" + icon("phone") + "</span><span><small>Call</small>" + esc(p) + "</span></a>";
    });
    if (email) {
      contactRows.push("<a class=\"wk-contact\" href=\"" + esc(mailHref) + "\"><span class=\"wk-contact-ico\">" + icon("mail") + "</span><span><small>Email</small>" + esc(email) + "</span></a>");
    }
    var contactCard = contactRows.length
      ? "<section class=\"wk-card\"><p class=\"wk-side-label\">" + icon("phone") + "Contact</p><div class=\"wk-contacts\">" + contactRows.join("") + "</div></section>"
      : "";

    var shareText = main.company + " walk-in drive" + (dates ? " · " + dates : "") + (time ? " · " + time : "") +
      "\n" + roles.map(function (r) {
        return "• " + roleTitle(r);
      }).join("\n") + "\n" + pageUrl;
    var shareCard =
      "<section class=\"wk-card wk-share\"><p class=\"wk-side-label\">" + icon("share") + "Know someone who fits?</p><div class=\"wk-share-row\">" +
      "<a class=\"wk-btn wk-btn--wa\" href=\"https://wa.me/?text=" + esc(encodeURIComponent(shareText)) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Share on WhatsApp</a>" +
      "<button type=\"button\" class=\"wk-btn wk-btn--soft\" data-copy-link>" + icon("copy") + "<span>Copy link</span></button></div></section>";

    var side = "<aside class=\"wk-side\">" + venueCard + contactCard + shareCard + "</aside>";

    /* ---- More drives ---- */
    var more = otherDrives(main);
    var moreHtml = more.length
      ? "<section class=\"wk-more\"><div class=\"wk-more-head\"><h2>More walk-in drives coming up</h2>" +
        "<a href=\"/jobs/?type=walkin\">See all" + icon("arrow") + "</a></div><ul class=\"wk-more-grid\">" +
        more.map(function (d) {
          var j = d.job;
          return (
            "<li><a class=\"wk-more-card\" href=\"/walkin/?id=" + esc(encodeURIComponent(j.id)) + "\">" +
            "<span class=\"wk-more-date\"><b>" + d.win.start.getDate() + "</b>" + MONTHS[d.win.start.getMonth()] + "</span>" +
            "<span class=\"wk-more-body\"><strong>" + esc(j.company) + "</strong>" +
            "<span>" + esc(d.count > 1 ? d.count + " positions" : roleTitle(j)) + "</span>" +
            "<small>" + esc([walkDates(j), j.walkinTime].filter(Boolean).join(" · ")) + "</small></span></a></li>"
          );
        }).join("") + "</ul></section>"
      : "";

    /* ---- Mobile quick bar ---- */
    var mbar = [];
    if (regHref) mbar.push("<a class=\"wk-mbar-primary\" href=\"" + esc(regHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + icon("check") + "Register</a>");
    else if (mailHref) mbar.push("<a class=\"wk-mbar-primary\" href=\"" + esc(mailHref) + "\">" + icon("mail") + "Email resume</a>");
    if (phones.length) mbar.push("<a href=\"" + esc(telHref(phones[0])) + "\" aria-label=\"Call\">" + icon("phone") + "<span>Call</span></a>");
    if (venue) mbar.push("<a href=\"" + esc(mapsHref) + "\" target=\"_blank\" rel=\"noopener noreferrer\" aria-label=\"Directions\">" + icon("nav") + "<span>Map</span></a>");
    var mbarHtml = mbar.length ? "<nav class=\"wk-mbar\" aria-label=\"Quick actions\">" + mbar.join("") + "</nav>" : "";

    root.innerHTML =
      "<a class=\"wk-back\" href=\"/job/" + esc(encodeURIComponent(main.id)) + "\">← Back to " + esc(roleTitle(main)) + "</a>" +
      hero + statsHtml +
      "<div class=\"wk-layout\">" + mainCol + side + "</div>" +
      moreHtml + mbarHtml;

    addEventSchema(main, win, hours, venue, roles);
    if (mbarHtml) document.body.classList.add("has-wk-mbar");

    var list = root.querySelector(".wk-roles");
    root.querySelectorAll(".wk-filter").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var tone = btn.getAttribute("data-tone");
        root.querySelectorAll(".wk-filter").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        list.querySelectorAll(".wk-role").forEach(function (li) {
          li.hidden = tone !== "all" && li.getAttribute("data-tone") !== tone;
        });
      });
    });
    var addrBtn = root.querySelector("[data-copy-addr]");
    if (addrBtn) addrBtn.addEventListener("click", function () {
      copyText(addrBtn, venue, "Copied");
    });
    var linkBtn = root.querySelector("[data-copy-link]");
    if (linkBtn) linkBtn.addEventListener("click", function () {
      copyText(linkBtn, pageUrl, "Link copied");
    });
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
