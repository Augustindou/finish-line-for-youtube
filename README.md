# Finish Line for YouTube

*[Français](README.fr.md)*

> This project is written by [Claude](https://claude.ai) (Anthropic's AI), with Claude Code,
> from Augustin's ideas and feedback.

A Firefox / Zen (desktop and Android) and Chrome extension: set an end time before you open YouTube. Only
videos that finish in time are shown, then YouTube takes a break for as long as you
watched.

Inspired by [ClockwiseTV](https://www.clockwisetv.com)'s "set an end time" feature, which
limits the videos shown so you stay within your allowed time, as presented by Hank Green
in [this video](https://youtu.be/oe2fTSL85jA).

The interface follows the browser's language: English, or French.

![Pick an end time before you start](store/screenshots/en/1-start.png)

## What it does

- **Start screen.** When you open YouTube, a screen asks "How much YouTube?". Set either
  a **duration** (small, on top) or an **end time** (big, in the middle). The two stay
  in sync. The same picker is in the toolbar popup.
- **During the session:**
  - Videos that would not finish before the end time are hidden, along with Shorts and
    live streams. The list is re-filtered at most once a minute.
  - Autoplay is cancelled.
  - **Calm mode** hides comments, suggestions and live chat next to the video.
  - A pill shows the time left.
- **End of the session:**
  - If a video ends with less than 3 min left, the session ends there.
  - If a video is playing at the end time and can finish within the 5 min grace period,
    it may finish, with a dismissable message.
  - Then a festive end screen: confetti, time spent, number of videos, and an idea for
    what to do next.
- **Lock.** YouTube then stays locked for as long as the session lasted, with no button
  to start again.
- **Opening hours and daily budget (optional).** For example "YouTube only from 18:00 to
  22:00" or "60 min a day at most". Outside them, YouTube takes a break. When either is
  set, "continue without a session" disappears.
- **History.** The popup shows time spent today and over 7 days, with a chart.
- **Badge.** It shows the time left in green, then the lock in red.
- **Settings.** Calm mode can change at any time. The other settings only change outside
  a session, a lock or a break.

Everything is stored locally in the browser; nothing is collected or sent anywhere (see
the [privacy policy](store/PRIVACY.md)).

## Install

### Zen / Firefox

- **To try it** (gone after a restart): open `about:debugging#/runtime/this-firefox`,
  click "Load Temporary Add-on…" and pick `manifest.json`. After a change, click
  "Reload", then reload the YouTube tabs.
- **Permanently**, before it is on addons.mozilla.org: sign it as "unlisted" (free, not
  published):
  ```bash
  npx web-ext sign --channel=unlisted --api-key=YOUR_JWT_ISSUER --api-secret=YOUR_JWT_SECRET
  ```
  Create the keys at https://addons.mozilla.org/developers/addon/api/key/ . Then in
  `about:addons`, click the gear, "Install Add-on From File…", and pick the signed `.xpi`.

### Firefox for Android

Works on `m.youtube.com`, the site Firefox for Android opens (YouTube Music is left
alone). Install it from addons.mozilla.org once it is published. To try a local copy
on a phone plugged in over USB, with USB debugging on:

```bash
npx web-ext run -t firefox-android --android-device=DEVICE_ID
```

The popup (session, history, settings) is in Firefox's menu → Extensions.

### Chrome / Chromium / Brave

1. Open `chrome://extensions` and turn on "Developer mode".
2. Click "Load unpacked" and pick this folder.

Chrome warns about two Firefox-only keys (`browser_specific_settings`,
`background.scripts`); they have no effect.

## Development

```bash
npx web-ext lint
npx web-ext build --overwrite-dest
```

- One Manifest V3 codebase. `common.js` sets `browser = chrome` on Chrome.
- The background has no timers: an alarm wakes it at each minute boundary and at
  deadlines.
- YouTube selectors are grouped at the top of `content.js` (`ITEM`, `BADGE`) and in
  `content.css` (Shorts, calm mode), for both www.youtube.com and m.youtube.com.
- Translations are in `_locales/en` (default) and `_locales/fr`.
- The Nunito font (SIL OFL, see `fonts/OFL.txt`) is bundled.
- `web-ext-config.mjs` keeps the READMEs and `store/` out of the package.

## Publishing

Everything the stores need is in [`store/`](store/):

- [`store/LISTING.md`](store/LISTING.md): name, summary and description in English and
  French, categories, permission justifications, and answers for the Chrome Web Store's
  "Privacy" tab;
- [`store/PRIVACY.md`](store/PRIVACY.md): the privacy policy;
- `store/screenshots/en|fr/`: 5 screenshots at 1280×800, plus the promo tile (440×280)
  and the marquee (1400×560);
- `store/tools/render.sh`: re-renders those images from the extension code.

**Firefox (addons.mozilla.org, free).** Developer Hub → "Submit a New Add-on" → "On this
site", then upload the zip from `web-ext-artifacts/`. For updates:

```bash
npx web-ext sign --channel=listed --api-key=YOUR_JWT_ISSUER --api-secret=YOUR_JWT_SECRET
```

**Chrome Web Store ($5 once).** Developer Dashboard → "New item", upload the same zip,
then fill in the listing, images and "Privacy" tab from `store/LISTING.md`.

## License

[MIT](LICENSE). Not affiliated with YouTube, Google or ClockwiseTV; only the idea of
picking an end time comes from ClockwiseTV.
