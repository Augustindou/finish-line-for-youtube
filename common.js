// Shared by the popup, the background script and the YouTube content script.
//
// State in storage.local:
//   session  = { startedAt, endAt, watched: [videoId...] }   (see phase())
//   settings = { nearEndMin, graceMin, calm, hoursFrom, hoursTo, dailyMin }   (see DEFAULTS)
//   history  = { [startedAt]: { s, e, v } }   one entry per session: start, end, videos watched

// Chrome exposes `chrome`, Firefox both; MV3 `chrome.*` calls return promises in both.
if (typeof globalThis.browser === "undefined") globalThis.browser = globalThis.chrome;

var JAT = (() => {
  const MIN = 60000;
  const DAY = 24 * 60 * MIN;

  const DEFAULTS = {
    nearEndMin: 3, // a video that ends with less than this left ends the session
    graceMin: 5, // extra time allowed to finish the video playing at the end time
    calm: true, // hide comments and suggestions next to the video during a session
    hoursFrom: "", // "18:00": YouTube only from this time...
    hoursTo: "", // ...to this one (both empty = any time)
    dailyMin: 0, // daily maximum in minutes (0 = unlimited)
  };
  const withDefaults = (settings) => ({ ...DEFAULTS, ...settings });

  // --- text ------------------------------------------------------------------

  // t("pillEnds", "16:30", "12 min") -> "Ends at 16:30 · 12 min left" (from _locales).
  const t = (key, ...subs) => browser.i18n.getMessage(key, subs.map(String)) || key;

  const pad = (n) => String(n).padStart(2, "0");

  // "45", "45 min", "1h30", "1 h 30", "1:30", "1.5h", "2h" -> minutes (1..1440), else null.
  function parseDuration(text) {
    const s = String(text).trim().toLowerCase().replace(",", ".");
    let minutes = null;
    let m = s.match(/^(\d+):(\d{1,2})$/);
    if (m) {
      minutes = Number(m[1]) * 60 + Number(m[2]);
    } else {
      m = s.match(/^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*(?:m|mn|min|minutes?)?)?$/);
      if (m && (m[1] || m[2])) minutes = Number(m[1] || 0) * 60 + Number(m[2] || 0);
    }
    if (minutes === null) return null;
    minutes = Math.round(minutes);
    return minutes >= 1 && minutes <= 1440 ? minutes : null;
  }

  function formatDuration(minutes) {
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} h ${pad(m)}` : `${h} h`;
  }

  // Minutes only: displays refresh once a minute, never every second.
  const formatRemaining = (ms) => formatDuration(Math.max(1, Math.ceil(ms / MIN)));

  const clock = (ts) => {
    const d = new Date(ts);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // "16:30" -> next timestamp at that wall-clock time (today, or tomorrow if already past).
  function nextOccurrence(hhmm, now = Date.now()) {
    const m = String(hhmm).match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const d = new Date(now);
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (d.getTime() <= now) d.setDate(d.getDate() + 1);
    return d.getTime();
  }

  // "1:02:03", "12:34" -> seconds, else null.
  function parseClockDuration(text) {
    const m = String(text).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }

  // --- timing ----------------------------------------------------------------

  // Delay until the next moment worth redrawing: the next minute boundary, or the
  // earliest of `times` (ms timestamps; past or missing ones are ignored).
  function nextWake(times = [], now = Date.now()) {
    let next = (Math.floor(now / MIN) + 1) * MIN;
    for (const time of times) if (time && time > now && time < next) next = time;
    return next - now + 50;
  }

  // Calls fn now, then again at each nextWake(times()).
  function wakeLoop(fn, times = () => []) {
    let timer;
    const loop = () => {
      fn();
      clearTimeout(timer);
      timer = setTimeout(loop, nextWake(times()));
    };
    loop();
    return { now: loop, stop: () => clearTimeout(timer) };
  }

  // --- session, lock, opening hours, daily budget --------------------------

  // Once a session ends, YouTube stays locked for as long as the session lasted.
  const lockUntil = (s) => s.endAt + Math.max(0, s.endAt - (s.startedAt ?? s.endAt));
  function phase(s, now = Date.now()) {
    if (!s) return "none";
    if (now < s.endAt) return "running";
    if (now < lockUntil(s)) return "locked";
    return "none";
  }

  const startOfDay = (ts) => {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const nextMidnight = (ts) => {
    const d = new Date(startOfDay(ts));
    d.setDate(d.getDate() + 1);
    return d.getTime();
  };

  // Time spent in sessions between `from` and `to` (a running session counts up to now).
  function usedBetween(history, from, to, now = Date.now()) {
    let total = 0;
    for (const { s, e } of Object.values(history || {})) {
      const end = Math.min(e, now, to);
      const start = Math.max(s, from);
      if (end > start) total += end - start;
    }
    return total;
  }

  const minutesOfDay = (hhmm) => {
    const m = String(hhmm).match(/^(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };

  // Can a session start now, and until when at most?
  //   { open: true, maxEndAt }   maxEndAt = Infinity when nothing limits it
  //   { open: false, reason: "hours" | "budget", opensAt }
  function availability(settings, history, now = Date.now()) {
    const st = withDefaults(settings);
    let maxEndAt = Infinity;

    const from = minutesOfDay(st.hoursFrom);
    const to = minutesOfDay(st.hoursTo);
    if (from !== null && to !== null && from !== to) {
      const d = new Date(now);
      const cur = d.getHours() * 60 + d.getMinutes();
      const inside = from < to ? cur >= from && cur < to : cur >= from || cur < to;
      if (!inside) return { open: false, reason: "hours", opensAt: nextOccurrence(st.hoursFrom, now) };
      maxEndAt = nextOccurrence(st.hoursTo, now);
    }

    if (st.dailyMin > 0) {
      const left = st.dailyMin * MIN - usedBetween(history, startOfDay(now), nextMidnight(now), now);
      if (left < MIN) {
        let opensAt = nextMidnight(now);
        if (from !== null && to !== null && from !== to) opensAt = Math.max(opensAt, nextOccurrence(st.hoursFrom, opensAt - 1));
        return { open: false, reason: "budget", opensAt };
      }
      maxEndAt = Math.min(maxEndAt, now + left);
    }
    return { open: true, maxEndAt };
  }

  // What YouTube should look like right now:
  //   running | locked (after a session) | closed (hours/budget) | free
  function state(session, settings, history, now = Date.now()) {
    const p = phase(session, now);
    if (p !== "none") return { kind: p };
    const a = availability(settings, history, now);
    return a.open ? { kind: "free", maxEndAt: a.maxEndAt } : { kind: "closed", ...a };
  }

  // Without hours or a budget, YouTube may be used without a session.
  const canSkip = (settings) => {
    const st = withDefaults(settings);
    return !(st.dailyMin > 0) && !(st.hoursFrom && st.hoursTo);
  };

  // Minutes per day for the last `days` days, oldest first: [{ day, minutes }].
  function dailyTotals(history, days = 7, now = Date.now()) {
    const out = [];
    let dayStart = startOfDay(now);
    for (let i = 0; i < days; i++) {
      const end = nextMidnight(dayStart);
      out.unshift({ day: dayStart, minutes: Math.round(usedBetween(history, dayStart, end, now) / MIN) });
      dayStart = startOfDay(dayStart - 1);
    }
    return out;
  }

  // --- DOM helpers -----------------------------------------------------------

  // Tiny element builder. YouTube's CSP requires Trusted Types, which blocks innerHTML,
  // so markup injected into the page is built node by node.
  //   h("button", { class: "primary", onclick: fn }, "Start")
  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    el.append(...children);
    return el;
  }

  // Same for SVG (rings, charts).
  function svg(tag, attrs = {}, ...children) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...children);
    return el;
  }

  // A ring that shows `fraction` (0..1) of a circle; returns { el, set(fraction) }.
  function ring(className) {
    const R = 44;
    const C = 2 * Math.PI * R;
    const fill = svg("circle", { class: "ring-fill", cx: 50, cy: 50, r: R, "stroke-dasharray": C, transform: "rotate(-90 50 50)" });
    const el = svg("svg", { class: `ring ${className || ""}`, viewBox: "0 0 100 100", "aria-hidden": "true" },
      svg("circle", { class: "ring-track", cx: 50, cy: 50, r: R }),
      fill,
    );
    return { el, set: (f) => fill.setAttribute("stroke-dashoffset", String(C * (1 - Math.min(1, Math.max(0, f))))) };
  }

  // Only write when the value really changes (rewriting a time input resets what
  // the user is typing; rewriting text wakes MutationObservers).
  function setValue(input, value) {
    if (input.value !== value) input.value = value;
  }
  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  // Fill every [data-i18n] element of a page with its message.
  function localize(root = document) {
    for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  }

  return {
    MIN, DEFAULTS, withDefaults, t, pad, parseDuration, formatDuration, formatRemaining, clock,
    nextOccurrence, parseClockDuration, nextWake, wakeLoop, lockUntil, phase, startOfDay,
    usedBetween, availability, state, canSkip, dailyTotals, h, svg, ring, setValue, setText, localize,
  };
})();
