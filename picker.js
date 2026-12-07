// The session picker: a small duration on top, a big end time in the middle, and a
// start button. Used by the toolbar popup and by the start screen on YouTube.
//
// Duration and end time are two views of the same thing. Whichever one the user
// touched last is the "anchor": it stays put, and the other one follows the clock.
//   anchor = "duration" -> end time = now + duration (moves forward as time passes)
//   anchor = "end"      -> duration = end time - now (shrinks as time passes)
//
// getMax() returns the latest allowed end (opening hours, daily budget), or Infinity.
// Starting writes `session` (and `lastDuration`, so the picker reopens on it) to storage.
// Callers only show the picker when YouTube is free (no session, no lock, open).

var JATPicker = (root, getMax = () => Infinity) => {
  const { h, t } = JAT;
  const durInput = h("input", { class: "dur", type: "text", autocomplete: "off", spellcheck: "false", value: "30 min" });
  const endInput = h("input", { class: "end big", type: "time", required: "" });
  const startBtn = h("button", { class: "start primary" }, t("start"));
  const hint = h("div", { class: "hint" });
  const chips = [15, 30, 60, 90].map((min, i) =>
    h("button", { class: `chip chip-${i + 1}`, onclick: () => setDuration(min) }, JAT.formatDuration(min)),
  );
  root.replaceChildren(
    h("label", { class: "duration" }, h("span", {}, t("duration")), durInput),
    endInput,
    h("div", { class: "caption" }, t("endTime")),
    h("div", { class: "chips" }, ...chips),
    startBtn,
    hint,
  );

  const focused = () => root.getRootNode().activeElement;

  let anchor = "duration";
  let durationMin = 30;
  let endTarget = null; // ms timestamp, used when anchor === "end"

  const plannedEnd = () => (anchor === "end" && endTarget ? endTarget : Date.now() + (durationMin || 0) * JAT.MIN);

  function render() {
    const now = Date.now();
    if (anchor === "duration") {
      if (durationMin && focused() !== endInput) JAT.setValue(endInput, JAT.clock(now + durationMin * JAT.MIN));
    } else if (endTarget) {
      durationMin = Math.max(1, Math.ceil((endTarget - now) / JAT.MIN));
      if (focused() !== durInput) JAT.setValue(durInput, JAT.formatDuration(durationMin));
    }

    const max = getMax();
    const tooLate = durationMin && plannedEnd() > max + 30000;
    root.classList.toggle("too-late", !!tooLate);
    JAT.setText(hint, !isFinite(max) ? "" : tooLate ? t("tooLate", JAT.clock(max)) : t("maxHint", JAT.clock(max)));
    startBtn.disabled = !durationMin || tooLate;
  }

  function setDuration(min) {
    anchor = "duration";
    durationMin = min;
    durInput.value = JAT.formatDuration(min);
    durInput.classList.remove("invalid");
    endInput.value = JAT.clock(Date.now() + min * JAT.MIN); // even if the time field still has focus
    render();
  }

  function start() {
    render();
    if (startBtn.disabled) return;
    const startedAt = Date.now();
    browser.storage.local.set({
      session: { startedAt, endAt: plannedEnd(), watched: [] },
      lastDuration: durationMin,
    });
  }

  durInput.addEventListener("input", () => {
    const min = JAT.parseDuration(durInput.value);
    durInput.classList.toggle("invalid", min === null);
    anchor = "duration";
    durationMin = min;
    render();
  });
  durInput.addEventListener("blur", () => {
    if (durationMin) durInput.value = JAT.formatDuration(durationMin);
  });

  endInput.addEventListener("input", () => {
    const target = JAT.nextOccurrence(endInput.value);
    if (!target) return; // half-typed time: keep the previous values
    anchor = "end";
    endTarget = target;
    durInput.classList.remove("invalid");
    render();
  });

  for (const input of [durInput, endInput]) {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") start();
    });
  }
  startBtn.addEventListener("click", start);

  // Open on the last duration used, shortened if it no longer fits today's limits.
  browser.storage.local.get("lastDuration").then(({ lastDuration }) => {
    const fits = Math.floor((getMax() - Date.now()) / JAT.MIN);
    const min = Math.min(lastDuration || durationMin, fits);
    if (min >= 1) setDuration(min);
  });
  // The end time follows the clock, so it only needs redrawing when the minute changes.
  const loop = JAT.wakeLoop(render);

  return { focus: () => durInput.focus(), refresh: render, destroy: loop.stop };
};
