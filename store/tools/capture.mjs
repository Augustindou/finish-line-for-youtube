// Usage: node capture.mjs <outDir>. Needs Chromium with --remote-debugging-port=9334.
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tab = await (await fetch("http://localhost:9334/json/new?about:blank", { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const cdp = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });

async function shot(url, w, h, wait, file) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.navigate", { url });
  await sleep(wait);
  // Never save an error page: the page must be ours and its fonts loaded.
  const ok = await cdp("Runtime.evaluate", { expression: `location.protocol === "http:" && !!document.querySelector("h1") && document.fonts.status === "loaded"`, returnByValue: true });
  if (ok.result?.result?.value !== true) throw new Error(`page not ready: ${url}`);
  const r = await cdp("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  writeFileSync(file, Buffer.from(r.result.data, "base64"));
  console.log(file);
}
const scenes = ["start", "results", "watch", "end", "popup"];
for (const lang of ["en", "fr"]) {
  mkdirSync(`${out}/screenshots/${lang}`, { recursive: true });
  for (const [i, s] of scenes.entries()) {
    await shot(`http://localhost:8767/shell.html?scene=${s}&lang=${lang}`, 1280, 800, s === "end" ? 900 : 2500, `${out}/screenshots/${lang}/${i + 1}-${s}.png`);
  }
  await shot(`http://localhost:8767/tile.html?w=440&h=280&lang=${lang}`, 440, 280, 1200, `${out}/promo-tile-440x280-${lang}.png`);
  await shot(`http://localhost:8767/tile.html?w=1400&h=560&lang=${lang}`, 1400, 560, 1200, `${out}/marquee-1400x560-${lang}.png`);
}
ws.close();
