# Store images

`./render.sh` re-renders every image in `store/` (screenshots in English and French,
promo tile, marquee) from the current extension code. It needs python3, node 22+ and
Chromium or Chrome.

- `scene.html` / `scene.js`: a made-up video site with the real content script loaded
  (scenes: start, results, watch, end).
- `popup-preset.js` + the extension's `popup.html`: the toolbar popup during a session.
- `shell.html`: frames a scene with a headline, at 1280×800. Headlines live in it.
- `tile.html`: the promo tile and marquee.
- `shim.js`: fake extension APIs (storage, i18n from `_locales`) and a clock fixed at 20:35.
