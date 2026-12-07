// Runs on youtube.com. What the page shows follows JAT.state():
//
//   free     a start screen asks for the end time (skippable for this tab, unless
//            opening hours or a daily budget are set)
//   closed   outside opening hours or over the daily budget: a "taking a break" screen
//   running  videos that would not finish before the end time are hidden (plus Shorts
//            and live streams), autoplay is cancelled, calm mode hides comments and
//            suggestions, and a pill shows the time left. A video that ends with
//            less than `nearEndMin` left ends the session.
//   locked   if a video is playing and can finish within `graceMin`, it may finish
//            (with a dismissable toast). Then a fun end screen (confetti once) and a
//            lock for as long as the session lasted.

(() => {
  const { h, t, setText } = JAT;
  let session = null;
  let endAt = null;
  let settings = JAT.withDefaults();
  let history = {};

  // Anything that is one video in a list: home grid, search, sidebar, playlists, end screen.
  const ITEM = [
    "ytd-rich-item-renderer",
    "ytd-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-grid-video-renderer",
    "ytd-playlist-video-renderer",
    "ytd-playlist-panel-video-renderer",
    "yt-lockup-view-model",
    ".ytp-videowall-still",
    ".ytp-modern-videowall-still",
    // m.youtube.com (Firefox for Android)
    "ytm-video-with-context-renderer",
    "ytm-compact-video-renderer",
    "ytm-rich-item-renderer",
    "ytm-playlist-video-renderer",
    "ytm-playlist-panel-video-renderer",
  ].join(",");

  // Where YouTube writes the "12:34" badge, across its old and new layouts.
  const BADGE = [
    "ytd-thumbnail-overlay-time-status-renderer",
    "ytm-thumbnail-overlay-time-status-renderer",
    "yt-thumbnail-badge-view-model",
    "badge-shape",
    ".yt-badge-shape__text",
    ".badge-shape-wiz__text",
    ".ytp-videowall-still-info-duration",
  ].join(",");

  const LIVE = /^(live|en direct|direct)$/i;

  // The rounded font, for the pill, the toast and the screens. Declared on the page
  // itself because @font-face inside a shadow root is ignored by Chrome.
  try {
    const font = new FontFace("Nunito", `url("${browser.runtime.getURL("fonts/nunito.woff2")}")`, { weight: "200 1000" });
    document.fonts.add(font);
    font.load().catch(() => {});
  } catch {}

  // --- the video being watched ----------------------------------------------

  const mainVideo = () => document.querySelector("#movie_player video");
  const isAd = () => !!document.querySelector("#movie_player.ad-showing");
  const watchedId = () => (location.pathname === "/watch" ? new URLSearchParams(location.search).get("v") : null);
  // Wall-clock ms until the current video ends, or null if there is no real video playing.
  function videoLeftMs() {
    const v = mainVideo();
    if (!watchedId() || !v || v.ended || !isFinite(v.duration) || isAd()) return null;
    return ((v.duration - v.currentTime) * 1000) / (v.playbackRate || 1);
  }

  // Count each video opened during the session (for the end screen and the stats).
  function recordWatched() {
    const id = watchedId();
    const watched = session.watched || [];
    if (!id || watched.includes(id)) return;
    session = { ...session, watched: [...watched, id] };
    browser.storage.local.set({ session });
  }

  // --- filtering ------------------------------------------------------------

  // Seconds, Infinity for things that never end (Shorts feed, live), or null if not loaded yet.
  function itemDuration(item) {
    if (item.querySelector('a[href^="/shorts/"]')) return Infinity;
    for (const el of item.querySelectorAll(BADGE)) {
      const text = el.textContent.trim();
      const secs = JAT.parseClockDuration(text);
      if (secs !== null) return secs;
      if (LIVE.test(text) || el.getAttribute("overlay-style") === "LIVE") return Infinity;
    }
    return null;
  }

  function filterItems(limitMs) {
    for (const item of document.querySelectorAll(ITEM)) {
      const secs = itemDuration(item);
      const tooLong = secs !== null && secs * 1000 > limitMs;
      if (tooLong !== item.hasAttribute("data-jat-hidden")) item.toggleAttribute("data-jat-hidden", tooLong);
    }
  }

  function unhideAll() {
    for (const el of document.querySelectorAll("[data-jat-hidden]")) el.removeAttribute("data-jat-hidden");
  }

  // The time limit used for filtering only moves once a minute, so results don't
  // keep disappearing under the cursor. Thumbnails loaded in between are judged
  // against the same limit.
  let filterMinute = null;
  let filterLimit = 0;
  function minuteLimit(left) {
    const minute = Math.floor(Date.now() / JAT.MIN);
    if (minute !== filterMinute) {
      filterMinute = minute;
      filterLimit = left;
    }
    return filterLimit;
  }

  // --- pill (time left) and toast (grace period) ------------------------------

  let pill = null;
  function showPill(left) {
    if (!pill) pill = h("div", { id: "jat-pill" });
    if (!pill.isConnected) document.documentElement.appendChild(pill);

    let text = t("pillEnds", JAT.clock(endAt), JAT.formatRemaining(left));
    const videoLeft = videoLeftMs();
    if (videoLeft !== null) {
      const over = videoLeft - left;
      if (over > settings.graceMin * JAT.MIN) text += ` · ${t("pillOver", JAT.formatRemaining(over))}`;
      else if (over > 30000) text += ` · ${t("pillGrace")}`;
      else if (left < settings.nearEndMin * JAT.MIN) text += ` · ${t("pillLast")}`;
    }
    setText(pill, text);
    pill.classList.toggle("late", left < settings.nearEndMin * JAT.MIN);
  }
  const hidePill = () => pill && pill.remove();

  let toast = null;
  let toastDismissed = false;
  function showToast(until) {
    if (toastDismissed) return;
    if (!toast) {
      toast = h("div", { id: "jat-toast" },
        h("div", {},
          h("strong", {}, t("toastTitle")),
          ` ${t("toastBody")}`,
          h("div", { class: "jat-toast-sub" }),
        ),
        h("button", { "aria-label": t("close"), onclick: () => { toastDismissed = true; hideToast(); } }, "×"),
      );
    }
    setText(toast.querySelector(".jat-toast-sub"), t("toastUntil", JAT.clock(until)));
    if (!toast.isConnected) document.documentElement.appendChild(toast);
  }
  const hideToast = () => toast && toast.remove();

  // --- full-page screens ------------------------------------------------------
  // Drawn in a shadow root so YouTube's styles and ours don't leak into each other.

  let host = null;
  let shadow = null;
  let shownKey = null; // which screen is built, e.g. "ended:<startedAt>"
  let shownKind = null;
  let picker = null;
  let lockRing = null;

  function pauseVideos() {
    for (const v of document.querySelectorAll("video")) v.pause();
  }

  // Skipping the start screen lasts for this tab only, and only when no hours or
  // daily budget are set.
  const skipped = () => {
    try { return JAT.canSkip(settings) && sessionStorage.getItem("jat-skip") === "1"; } catch { return false; }
  };
  const skip = () => {
    try { sessionStorage.setItem("jat-skip", "1"); } catch {}
    tick();
  };
  const closeTab = () => browser.runtime.sendMessage({ type: "closeTab" });

  function buildScreen(kind, st) {
    if (picker) picker.destroy();
    picker = null;
    lockRing = null;
    const card = h("div", { class: "card pop" });
    const screen = h("div", { class: "screen" }, card);

    if (kind === "start") {
      const pickerRoot = h("div", { class: "picker" });
      card.append(
        h("div", { class: "emoji" }, "⏳"),
        h("div", { class: "title" }, t("startTitle")),
        h("div", { class: "detail" }, t("startDetail")),
        pickerRoot,
        h("div", { class: "caption" }, t("lockNote")),
      );
      if (JAT.canSkip(settings)) card.append(h("button", { class: "link skip", onclick: skip }, t("skip")));
      picker = JATPicker(pickerRoot, () => {
        const now = JAT.state(session, settings, history);
        return now.kind === "free" ? now.maxEndAt : Infinity;
      });
    } else if (kind === "closed") {
      card.append(
        h("div", { class: "emoji" }, "🌙"),
        h("div", { class: "title" }, t("closedTitle")),
        h("div", { class: "detail" },
          st.reason === "hours" ? t("closedHours", JAT.clock(st.opensAt)) : t("closedBudget", JAT.formatDuration(settings.dailyMin))),
        h("div", { class: "actions" }, h("button", { class: "primary", onclick: closeTab }, t("closeTab"))),
      );
    } else if (kind === "ended") {
      const used = Math.max(1, Math.round((endAt - (session.startedAt ?? endAt)) / JAT.MIN));
      const videos = (session.watched || []).length;
      const idea = 1 + (Math.floor((session.startedAt || 0) / JAT.MIN) % 8);
      lockRing = JAT.ring("lock");
      card.append(
        h("div", { class: "emoji" }, "🎉"),
        h("div", { class: "title" }, t("endTitle")),
        h("div", { class: "stats" },
          h("span", { class: "stat" }, t("endMinutes", JAT.formatDuration(used))),
          ...(videos ? [h("span", { class: "stat" }, videos === 1 ? t("endVideo1") : t("endVideos", videos))] : []),
        ),
        h("div", { class: "idea" }, h("small", {}, t("ideaIntro")), t(`idea${idea}`)),
        h("div", { class: "lockline" }, lockRing.el, h("span", { class: "backat" })),
        h("div", { class: "actions" }, h("button", { class: "primary", onclick: closeTab }, t("closeTab"))),
      );
      // Confetti once per session, and only right after it ended.
      const key = `jat-confetti-${session.startedAt}`;
      let seen = false;
      try { seen = sessionStorage.getItem(key) === "1"; sessionStorage.setItem(key, "1"); } catch {}
      if (!seen && Date.now() - endAt < 10 * JAT.MIN) setTimeout(() => JATConfetti(screen), 150);
    } else {
      card.append(
        h("div", { class: "emoji" }, "🙅"),
        h("div", { class: "title" }, t("shortsTitle")),
        h("div", { class: "detail" }, t("shortsDetail")),
        h("div", { class: "actions" }, h("a", { class: "primary", href: "/" }, t("home"))),
      );
    }
    shadow.replaceChildren(shadow.querySelector("link"), screen);
    if (picker) setTimeout(() => picker.focus(), 0);
  }

  function showScreen(kind, st = {}) {
    if (!host) {
      host = document.createElement("div");
      host.id = "jat-screen";
      shadow = host.attachShadow({ mode: "open" });
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = browser.runtime.getURL("theme.css");
      shadow.appendChild(css);
      // Keep keystrokes in our fields from reaching YouTube's shortcuts (digits seek, k pauses...).
      for (const type of ["keydown", "keyup", "keypress"]) {
        host.addEventListener(type, (e) => e.stopPropagation());
      }
    }
    const key = `${kind}:${kind === "ended" ? session.startedAt : ""}:${st.reason || ""}`;
    if (shownKey !== key) {
      shownKey = key;
      shownKind = kind;
      buildScreen(kind, st);
    }
    if (kind === "start") picker.refresh(); // limits may have changed (settings, history)
    if (kind === "ended") {
      const until = JAT.lockUntil(session);
      lockRing.set((until - Date.now()) / Math.max(1, until - endAt));
      setText(shadow.querySelector(".backat"), t("backAt", JAT.clock(until)));
    }
    if (!host.isConnected) document.documentElement.appendChild(host);
    pauseVideos();
  }

  function hideScreen() {
    if (host) host.remove();
    if (picker) picker.destroy();
    picker = null;
    shownKey = null;
    shownKind = null;
  }

  // --- grace period ---------------------------------------------------------
  // Decided once, when the end time is reached: null = not decided yet,
  // false = no grace, { id, until } = this video may finish, until `until` at the latest.

  let grace = null;

  function graceActive() {
    if (grace === null) {
      const videoLeft = videoLeftMs();
      const until = endAt + settings.graceMin * JAT.MIN;
      grace = videoLeft !== null && Date.now() + videoLeft <= until ? { id: watchedId(), until } : false;
    }
    if (grace && (watchedId() !== grace.id || mainVideo()?.ended || Date.now() >= grace.until)) {
      grace = false;
      endNow(); // the session really ended now: the lock counts from here
    }
    return !!grace;
  }

  // --- main loop ------------------------------------------------------------

  let loaded = false;

  function cancelAutoplay() {
    const cancel = document.querySelector(".ytp-autonav-endscreen-upnext-cancel-button");
    if (cancel && cancel.offsetParent) cancel.click();
  }

  // End the session at the current time (keeps startedAt, so the lock matches what was used).
  function endNow() {
    session = { ...session, endAt: Date.now() };
    endAt = session.endAt;
    browser.storage.local.set({ session });
  }

  // No per-second loop: tick() runs on events (storage, DOM changes, video ended)
  // and on a timer set for the next minute boundary or the next deadline.
  let wakeTimer = null;
  function scheduleWake(st) {
    clearTimeout(wakeTimer);
    if (st.kind === "free" && skipped()) return;
    const deadlines = session ? [endAt, JAT.lockUntil(session), grace ? grace.until : null] : [];
    if (st.opensAt) deadlines.push(st.opensAt);
    wakeTimer = setTimeout(tick, JAT.nextWake(deadlines));
  }

  function tick() {
    if (!loaded) return;
    const st = JAT.state(session, settings, history);
    try {
      update(st);
    } finally {
      scheduleWake(st);
    }
  }

  function setActive(active) {
    const html = document.documentElement;
    html.classList.toggle("jat-active", active);
    html.classList.toggle("jat-calm", active && settings.calm);
  }

  function update(st) {
    if (st.kind === "free" || st.kind === "closed") {
      setActive(false);
      hidePill();
      hideToast();
      unhideAll();
      if (st.kind === "closed") showScreen("closed", st);
      else if (skipped()) hideScreen();
      else showScreen("start");
      return;
    }

    const left = endAt - Date.now();

    if (st.kind === "locked") {
      hidePill();
      if (graceActive()) {
        // Finishing the current video: nothing else to pick from.
        setActive(true);
        filterItems(0);
        hideScreen();
        showToast(grace.until);
        cancelAutoplay();
      } else {
        setActive(false);
        hideToast();
        showScreen("ended");
      }
      return;
    }

    setActive(true);
    hideToast();
    recordWatched();
    filterItems(minuteLimit(left));
    showPill(left);
    cancelAutoplay();

    if (location.pathname.startsWith("/shorts/")) showScreen("shorts");
    else hideScreen();
  }

  // A video finished close to the end time: nothing else fits, end the session now.
  document.addEventListener(
    "ended",
    (e) => {
      if (!session || !e.target.closest || !e.target.closest("#movie_player") || isAd()) return;
      const left = endAt - Date.now();
      if (left > 0 && left < settings.nearEndMin * JAT.MIN) endNow();
      else tick();
    },
    true, // media events don't bubble
  );

  let pending = false;
  function scheduleTick() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      tick();
    }, 150);
  }

  function setSession(next) {
    const isNew = !next || !session || next.startedAt !== session.startedAt;
    session = next || null;
    endAt = session ? session.endAt : null;
    filterMinute = null;
    if (isNew) {
      // A moved endAt (ended early, or after the grace period) keeps the grace decision.
      grace = null;
      toastDismissed = false;
    }
  }

  browser.storage.local.get(["session", "settings", "history"]).then((stored) => {
    setSession(stored.session);
    settings = JAT.withDefaults(stored.settings);
    history = stored.history || {};
    loaded = true;
    tick();
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if ("settings" in changes) settings = JAT.withDefaults(changes.settings.newValue);
    if ("history" in changes) history = changes.history.newValue || {};
    if ("session" in changes) setSession(changes.session.newValue);
    tick();
  });

  // YouTube is a single-page app that keeps loading thumbnails as you scroll.
  // Only new elements matter (thumbnails, end screens); the player's ticking clock
  // only swaps text nodes and is ignored.
  new MutationObserver((mutations) => {
    if (!session && skipped()) return;
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n.nodeType === Node.ELEMENT_NODE) return scheduleTick();
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  // While a screen covers the page, nothing plays underneath (space / k included).
  document.addEventListener(
    "play",
    (e) => {
      if (shownKind && e.target instanceof HTMLMediaElement) e.target.pause();
    },
    true,
  );
})();
