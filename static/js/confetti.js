// 색종이 + 폭죽 애니메이션
const Confetti = (() => {
  const canvas = document.getElementById("confetti");
  const ctx = canvas.getContext("2d");
  const colors = ["#ff5a5f", "#ffb400", "#00a699", "#3b82f6", "#a855f7", "#22c55e", "#ff7ab6"];
  let parts = [];
  let running = false;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener("resize", resize);
  resize();

  function rand(a, b) { return a + Math.random() * (b - a); }

  function confettiBurst(x, y, count, spread = Math.PI * 2, angle = -Math.PI / 2, power = 12) {
    for (let i = 0; i < count; i++) {
      const a = angle + rand(-spread / 2, spread / 2);
      const v = rand(power * 0.4, power);
      parts.push({
        type: "paper", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        w: rand(6, 12), h: rand(8, 16), rot: rand(0, Math.PI), vr: rand(-0.3, 0.3),
        color: colors[(Math.random() * colors.length) | 0], life: rand(160, 240),
      });
    }
  }

  function firework(x, y) {
    const color = colors[(Math.random() * colors.length) | 0];
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const v = rand(2, 6);
      parts.push({ type: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, life: rand(50, 80), max: 80 });
    }
  }

  function loop() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 40);
    for (const p of parts) {
      p.life--;
      if (p.type === "paper") {
        p.vy += 0.25; p.vx *= 0.99; p.vy *= 0.99;
        p.x += p.vx + Math.sin(p.life / 10); p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.life / 6));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else {
        p.vy += 0.05; p.vx *= 0.97; p.vy *= 0.97;
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    if (parts.length) requestAnimationFrame(loop);
    else running = false;
  }

  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

  return {
    celebrate() {
      const W = innerWidth, H = innerHeight;
      confettiBurst(0, H, 120, Math.PI / 3, -Math.PI / 3, 22);
      confettiBurst(W, H, 120, Math.PI / 3, -Math.PI * 2 / 3, 22);
      start();
      [300, 700, 1100, 1500, 2100].forEach((ms, i) =>
        setTimeout(() => {
          firework(rand(W * 0.15, W * 0.85), rand(H * 0.1, H * 0.4));
          if (i === 4) confettiBurst(W / 2, -20, 150, Math.PI, Math.PI / 2, 6);
          start();
        }, ms));
    },
  };
})();
