window.__presetFn = (now, MIN) => {
  const DAY = 24 * 60 * MIN, history = {};
  [38, 52, 25, 70, 45, 30].forEach((m, i) => { const s = now - (6 - i) * DAY - 3 * 60 * MIN; history[s] = { s, e: s + m * MIN, v: 3 }; });
  const startedAt = now - 12 * MIN;
  const earlier = now - 4 * 60 * MIN;
  history[earlier] = { s: earlier, e: earlier + 20 * MIN, v: 2 };
  history[startedAt] = { s: startedAt, e: now + 18 * MIN, v: 1 };
  return {
    settings: { nearEndMin: 3, graceMin: 5, calm: true, hoursFrom: "18:00", hoursTo: "22:30", dailyMin: 60 },
    history,
    session: { startedAt, endAt: now + 18 * MIN, watched: ["a"] },
  };
};
