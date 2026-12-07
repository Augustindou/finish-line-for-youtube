#!/usr/bin/env bash
# Renders the store screenshots and promo images into store/ from the extension itself,
# on a made-up video site (no real YouTube content). Needs python3, node and Chromium.
set -euo pipefail
cd "$(dirname "$0")"
EXT=$(cd ../.. && pwd)
ln -sfn "$EXT" ext
# The popup, with the fake browser APIs loaded first and paths pointing at the extension.
sed -e 's|href="theme.css"|href="/ext/theme.css"|; s|href="popup.css"|href="/ext/popup.css"|' \
    -e 's|<script src="common.js"></script>|<script src="/popup-preset.js"></script><script src="/shim.js"></script><script src="/ext/common.js"></script>|' \
    -e 's|src="picker.js"|src="/ext/picker.js"|; s|src="popup.js"|src="/ext/popup.js"|' \
    "$EXT/popup.html" > popup.html
CHROME=$(command -v chromium || command -v chromium-browser || command -v google-chrome-stable || command -v google-chrome)
PROFILE=$(mktemp -d)
python3 -m http.server 8767 >/dev/null 2>&1 & SERVER=$!
"$CHROME" --headless=new --remote-debugging-port=9334 --user-data-dir="$PROFILE" --hide-scrollbars about:blank >/dev/null 2>&1 & BROWSER=$!
trap 'kill $SERVER $BROWSER 2>/dev/null; rm -rf "$PROFILE" ext popup.html' EXIT
# Wait until both the page server and Chromium answer.
for url in http://localhost:8767/shell.html http://localhost:9334/json/version; do
  for _ in $(seq 50); do curl -sf -o /dev/null "$url" && break; sleep 0.2; done
  curl -sf -o /dev/null "$url" || { echo "not reachable: $url" >&2; exit 1; }
done
node capture.mjs "$EXT/store"
