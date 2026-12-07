// Fake WebExtension APIs + a fixed clock, for rendering store screenshots.
(() => {
  try { sessionStorage.clear(); } catch {} // the end screen throws confetti once per session
  const params = new URLSearchParams(location.search);
  const lang = params.get("lang") || "en";
  const xhr = new XMLHttpRequest();
  xhr.open("GET", `/ext/_locales/${lang}/messages.json`, false);
  xhr.send();
  const MSGS = JSON.parse(xhr.responseText);

  // Clock: today at 20:35, ticking normally from page load.
  const RealDate = Date;
  const base = new RealDate(); base.setHours(20, 35, 0, 0);
  const offset = base.getTime() - RealDate.now();
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset); }
    static now() { return RealDate.now() + offset; }
  }
  window.Date = FakeDate;

  const data = window.__presetFn ? window.__presetFn(FakeDate.now(), 60000) : {};
  const listeners = [];
  const local = {
    get: async (keys) => { const o = {}; [].concat(keys).forEach((k) => { if (k in data) o[k] = structuredClone(data[k]); }); return o; },
    set: async (obj) => { const ch = {}; for (const k in obj) { ch[k] = { newValue: structuredClone(obj[k]) }; data[k] = structuredClone(obj[k]); } listeners.forEach((l) => l(ch, "local")); },
    remove: async (k) => { delete data[k]; listeners.forEach((l) => l({ [k]: {} }, "local")); },
  };
  window.browser = {
    storage: { local, onChanged: { addListener: (l) => listeners.push(l) } },
    runtime: { getURL: (p) => "/ext/" + p, sendMessage: () => {} },
    i18n: { getMessage: (k, subs = []) => (MSGS[k]?.message || "").replace(/\$(\d)/g, (_, n) => [].concat(subs)[n - 1] ?? ""), getUILanguage: () => lang },
  };
})();
