// Toolbar popup: picker when free, a message when closed (hours/budget), a dial while
// running or locked, the last 7 days, and the settings.

const $ = (id) => document.getElementById(id);
const { t } = JAT;
let session = null;
let settings = JAT.withDefaults();
let history = {};

JAT.localize();

const picker = JATPicker($("picker"), () => {
  const s = JAT.state(session, settings, history);
  return s.kind === "free" ? s.maxEndAt : Infinity;
});

const runRing = JAT.ring();
$("runDial").prepend(runRing.el);
const lockRing = JAT.ring("lock");
$("lockDial").prepend(lockRing.el);

function render() {
  const now = Date.now();
  const s = JAT.state(session, settings, history, now);
  for (const kind of ["free", "closed", "running", "locked"]) $(kind).hidden = s.kind !== kind;

  if (s.kind === "running") {
    const total = session.endAt - session.startedAt;
    const left = session.endAt - now;
    $("left").textContent = JAT.formatRemaining(left);
    $("runEnd").textContent = JAT.clock(session.endAt);
    // Lock end if the session runs its course (ending early shortens the lock too).
    $("runLock").textContent = t("thenLocked", JAT.clock(JAT.lockUntil(session)));
    runRing.set(left / total);
    runRing.el.classList.toggle("late", left < settings.nearEndMin * JAT.MIN);
  } else if (s.kind === "locked") {
    const until = JAT.lockUntil(session);
    $("lockLeft").textContent = JAT.formatRemaining(until - now);
    $("lockEnd").textContent = JAT.clock(until);
    $("endedAt").textContent = t("endedAt", JAT.clock(session.endAt));
    lockRing.set((until - now) / (until - session.endAt));
  } else if (s.kind === "closed") {
    $("closedDetail").textContent =
      s.reason === "hours" ? t("closedHours", JAT.clock(s.opensAt)) : t("closedBudget", JAT.formatDuration(settings.dailyMin));
  } else {
    picker.refresh();
  }

  // Settings can only loosen things while nothing is running, locked or closed.
  const frozen = s.kind !== "free";
  $("settingsFields").disabled = frozen;
  $("frozen").hidden = !frozen;

  renderStats(now);
}

function renderStats(now) {
  const days = JAT.dailyTotals(history, 7, now);
  const week = days.reduce((sum, d) => sum + d.minutes, 0);
  $("today").textContent = JAT.formatDuration(days[days.length - 1].minutes).replace(/^0 min$/, "0");
  $("week").textContent = JAT.formatDuration(week).replace(/^0 min$/, "0");

  const max = Math.max(30, ...days.map((d) => d.minutes));
  const weekday = new Intl.DateTimeFormat(browser.i18n.getUILanguage(), { weekday: "narrow" });
  const W = 280;
  const H = 74;
  const slot = W / days.length;
  const bars = days.map((d, i) => {
    const x = i * slot + slot * 0.2;
    const w = slot * 0.6;
    const bh = d.minutes ? Math.max(4, (d.minutes / max) * (H - 18)) : 4;
    const isToday = i === days.length - 1;
    return [
      JAT.svg("rect", {
        class: d.minutes ? `bar${isToday ? " today" : ""}` : "bar-empty",
        x, y: H - 14 - bh, width: w, height: bh, rx: Math.min(6, w / 2),
      }),
      JAT.svg("text", { x: x + w / 2, y: H - 2 }, weekday.format(d.day)),
    ];
  });
  $("chart").replaceChildren(JAT.svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }, ...bars.flat()));
}

// Ending early: the lock lasts as long as the time actually used.
$("stop").addEventListener("click", () => {
  browser.storage.local.set({ session: { ...session, endAt: Date.now() } });
});

// --- settings ---------------------------------------------------------------

function fillSettings() {
  for (const key of ["nearEndMin", "graceMin", "dailyMin", "hoursFrom", "hoursTo"]) JAT.setValue($(key), String(settings[key]));
  $("calm").checked = settings.calm;
}

function saveSetting(key, value) {
  settings = { ...settings, [key]: value };
  browser.storage.local.set({ settings });
}

for (const [key, max] of [["nearEndMin", 30], ["graceMin", 30], ["dailyMin", 1440]]) {
  $(key).addEventListener("input", () => {
    const n = Number($(key).value);
    if ($(key).value !== "" && Number.isInteger(n) && n >= 0 && n <= max) saveSetting(key, n);
  });
}
for (const key of ["hoursFrom", "hoursTo"]) {
  $(key).addEventListener("change", () => saveSetting(key, $(key).value || ""));
}
$("calm").addEventListener("change", () => saveSetting("calm", $("calm").checked));

// --- storage ----------------------------------------------------------------

const loop = JAT.wakeLoop(render, () => (session ? [session.endAt, JAT.lockUntil(session)] : []));

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if ("session" in changes) session = changes.session.newValue || null;
  if ("history" in changes) history = changes.history.newValue || {};
  if ("settings" in changes) {
    settings = JAT.withDefaults(changes.settings.newValue);
    fillSettings();
  }
  loop.now();
});

browser.storage.local.get(["session", "settings", "history"]).then((stored) => {
  session = stored.session || null;
  settings = JAT.withDefaults(stored.settings);
  history = stored.history || {};
  fillSettings();
  loop.now();
});
