// A short burst of confetti on a canvas appended to `container`; removes itself.
// Skipped entirely when the user prefers reduced motion.

var JATConfetti = (container) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const W = (canvas.width = innerWidth * dpr);
  const H = (canvas.height = innerHeight * dpr);

  const colors = ["#ff6b4a", "#7c5cff", "#ffc93c", "#2ec4b6", "#ff8fb1", "#4cc9f0"];
  const rand = (a, b) => a + Math.random() * (b - a);
  // Two cannons from the bottom corners, plus a gentle rain from the top.
  const pieces = [];
  for (let i = 0; i < 260; i++) {
    const side = i % 3;
    const p = {
      color: colors[i % colors.length],
      w: rand(6, 12) * dpr,
      h: rand(8, 16) * dpr,
      round: Math.random() < 0.3,
      rot: rand(0, Math.PI * 2),
      vr: rand(-0.25, 0.25),
      wobble: rand(0, Math.PI * 2),
    };
    if (side === 2) {
      Object.assign(p, { x: rand(0, W), y: rand(-H * 0.6, 0), vx: rand(-1, 1) * dpr, vy: rand(1, 3) * dpr });
    } else {
      const left = side === 0;
      Object.assign(p, {
        x: left ? 0 : W,
        y: H,
        vx: (left ? 1 : -1) * rand(6, 15) * dpr,
        vy: -rand(14, 26) * dpr,
      });
    }
    pieces.push(p);
  }

  const start = performance.now();
  const DURATION = 4200;
  function frame(nowTs) {
    const elapsed = nowTs - start;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, Math.min(1, (DURATION - elapsed) / 800));
    for (const p of pieces) {
      p.vy += 0.35 * dpr; // gravity
      p.vx *= 0.985; // air
      p.vy = Math.min(p.vy, 5 * dpr);
      p.wobble += 0.12;
      p.x += p.vx + Math.sin(p.wobble) * 0.8 * dpr;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.wobble)));
      }
      ctx.restore();
    }
    if (elapsed < DURATION) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
};
