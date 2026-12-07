// Builds a made-up page for one scene, sets the storage preset, then loads the extension.
const P = new URLSearchParams(location.search);
const scene = P.get("scene");
const fr = (P.get("lang") || "en") === "fr";
const MIN = 60000;

const VIDEOS = [
  ["🍝", "#ffd6a5,#ffadad", "8:24", "Weeknight pasta in one pan", "Pâtes express en une casserole", "Kitchen Corner"],
  ["🌋", "#bde0fe,#a2d2ff", "1:12:30", "Volcanoes, the full documentary", "Les volcans, le documentaire", "Planet Notes"],
  ["🎸", "#caffbf,#9bf6ff", "14:05", "Learn this riff in 15 minutes", "Apprends ce riff en 15 minutes", "Six Strings"],
  ["🚲", "#fdffb6,#ffd6a5", "22:10", "Fixing a flat, the easy way", "Réparer une crevaison, facilement", "Bike Shed"],
  ["♟️", "#e4c1f9,#bde0fe", "45:00", "Every opening explained", "Toutes les ouvertures expliquées", "Board Brains"],
  ["🐈", "#ffc6ff,#ffadad", "3:58", "Cat vs. cardboard box", "Le chat contre le carton", "Purr TV"],
  ["🎮", "#a0c4ff,#caffbf", "2:03:00", "Full playthrough, no commentary", "Partie complète, sans commentaire", "Pixel Lane"],
  ["🪴", "#caffbf,#fdffb6", "11:47", "Repotting a monstera", "Rempoter un monstera", "Green Thumbs"],
  ["🛰️", "#bde0fe,#e4c1f9", "31:20", "How satellites stay up", "Comment les satellites tiennent", "Orbit Explained"],
  ["🥐", "#ffd6a5,#fdffb6", "6:15", "Croissants at home", "Des croissants à la maison", "Kitchen Corner"],
  ["🏔️", "#9bf6ff,#bde0fe", "19:02", "A quiet hike above the clouds", "Rando au-dessus des nuages", "Trail Days"],
  ["🎹", "#ffadad,#e4c1f9", "58:40", "Piano for studying, 1 hour", "Piano pour réviser, 1 heure", "Calm Keys"],
];

const h = (tag, attrs = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.append(...kids); return el; };
const topBar = h("div", { class: "top" }, h("div", { class: "brand" }), h("div", { class: "search" }, fr ? "Rechercher" : "Search"), h("div", { class: "me" }));

function grid() {
  return h("div", { class: "grid" }, ...VIDEOS.map(([emoji, g, dur, en, frt, chan]) => {
    const thumb = h("div", { class: "thumb", style: `background:linear-gradient(135deg,${g})` }, emoji, h("badge-shape", {}, dur));
    const [c1] = g.split(",");
    return h("ytd-rich-item-renderer", {}, thumb,
      h("div", { class: "meta" }, h("div", { class: "avatar", style: `background:${c1}` }),
        h("div", {}, h("div", { class: "title" }, fr ? frt : en), h("div", { class: "chan" }, chan))));
  }));
}

function watch() {
  history.replaceState(null, "", "/watch?v=demo&" + P.toString());
  const player = h("div", { id: "movie_player" }, "🎸", h("video", { id: "v" }), h("div", { class: "bar" }, h("i")));
  return h("ytd-watch-flexy", {},
    h("div", {}, player, h("div", { class: "wtitle" }, fr ? "Apprends ce riff en 15 minutes" : "Learn this riff in 15 minutes"), h("div", { id: "comments" }, "comments")),
    h("div", { id: "secondary" }, h("div", { id: "related" }, "related")));
}

document.body.append(topBar, scene === "watch" ? watch() : grid());

if (scene === "watch") {
  const v = document.getElementById("v");
  const fake = { duration: 900, currentTime: 900 - 150, ended: false, paused: false, playbackRate: 1 };
  for (const k of Object.keys(fake)) Object.defineProperty(v, k, { get: () => fake[k], set: (x) => (fake[k] = x) });
  v.play = async () => {}; v.pause = () => {};
}

// Storage as it would be in each scene. `now` is 20:35 on the fake clock.
const DAY = 24 * 60 * MIN;
function pastHistory(now) {
  const out = {};
  [38, 52, 25, 70, 45, 30].forEach((m, i) => { const s = now - (6 - i) * DAY - 3 * 60 * MIN; out[s] = { s, e: s + m * MIN, v: 3 }; });
  return out;
}
window.__presetFn = (now) => {
  const settings = { nearEndMin: 3, graceMin: 5, calm: true, hoursFrom: "", hoursTo: "", dailyMin: 0 };
  if (scene === "start") return { settings, lastDuration: 30 };
  if (scene === "results") return { settings, history: pastHistory(now), session: { startedAt: now - 5 * MIN, endAt: now + 25 * MIN, watched: ["a"] } };
  if (scene === "watch") return { settings, session: { startedAt: now - 31 * MIN, endAt: now - 1 * MIN, watched: ["a", "b"] } };
  if (scene === "end") return { settings, session: { startedAt: now - 35 * MIN - 5000, endAt: now - 5000, watched: ["a", "b", "c"] } };
  return { settings };
};

(async () => {
  for (const src of ["/shim.js", "/ext/common.js", "/ext/picker.js", "/ext/confetti.js", "/ext/content.js"]) {
    await new Promise((r) => { const s = document.createElement("script"); s.src = src; s.onload = r; document.body.append(s); });
  }
})();
