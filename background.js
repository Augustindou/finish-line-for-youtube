// Background (a service worker in Chrome, an event page in Firefox): it may be
// stopped at any time, so it keeps no timers. An alarm wakes it at the next minute
// or deadline to:
//   - show the time left (green) or the lock left (red) on the toolbar badge,
//   - record each session in `history`, for the stats and the daily budget,
//   - clear a session once its lock is over,
// and it closes a tab when the end screen asks for it.

if (typeof importScripts === "function") importScripts("common.js"); // Chrome service worker

const HISTORY_DAYS = 35;

function minutesText(ms) {
  const min = Math.ceil(ms / JAT.MIN);
  return min < 60 ? String(min) : `${Math.floor(min / 60)}h${JAT.pad(min % 60)}`;
}

async function update() {
  const { session, history = {} } = await browser.storage.local.get(["session", "history"]);
  const now = Date.now();
  const phase = JAT.phase(session, now);

  if (session) {
    // One history entry per session, kept in step as the end moves (ended early, grace).
    const entry = { s: session.startedAt ?? session.endAt, e: session.endAt, v: (session.watched || []).length };
    const old = history[entry.s];
    if (!old || old.e !== entry.e || old.v !== entry.v) {
      const cutoff = now - HISTORY_DAYS * 24 * 60 * JAT.MIN;
      const kept = Object.fromEntries(Object.entries(history).filter(([, h]) => h.e > cutoff));
      kept[entry.s] = entry;
      await browser.storage.local.set({ history: kept });
    }
  }

  if (phase === "none") {
    if (session) await browser.storage.local.remove("session");
    await browser.action.setBadgeText({ text: "" });
  } else if (phase === "running") {
    await browser.action.setBadgeBackgroundColor({ color: "#2ec4b6" });
    await browser.action.setBadgeText({ text: minutesText(session.endAt - now) });
  } else {
    await browser.action.setBadgeBackgroundColor({ color: "#ff6b4a" });
    await browser.action.setBadgeText({ text: minutesText(JAT.lockUntil(session) - now) });
  }

  // Next wake-up: the next minute, or the end of the session or lock if sooner.
  const deadlines = session ? [session.endAt, JAT.lockUntil(session)] : [];
  await browser.alarms.create("tick", { when: now + JAT.nextWake(deadlines, now) });
}

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "tick") update();
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "session" in changes) update();
});

browser.runtime.onStartup.addListener(update);
browser.runtime.onInstalled.addListener(update);

browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "closeTab" && sender.tab) browser.tabs.remove(sender.tab.id);
});

update();
