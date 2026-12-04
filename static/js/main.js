(() => {
  const $ = (id) => document.getElementById(id);
  const COLORS = ["#ff5a5f", "#00a699", "#3b82f6", "#a855f7", "#f59e0b", "#22c55e",
                  "#ec4899", "#0ea5e9", "#ef4444", "#14b8a6", "#8b5cf6", "#84cc16"];
  const countInput = $("count");
  const MIN = +countInput.min, MAX = +countInput.max;

  let ladder = null;          // 서버에서 받은 사다리 데이터
  let done = new Set();       // 결과가 공개된 출발 번호
  let drawn = [];             // 화면에 그려진 경로 {start, progress}
  let busy = false;

  /* ---------------- STEP 1, 2 : 입력 ---------------- */
  function buildInputs() {
    let n = Math.min(MAX, Math.max(MIN, parseInt(countInput.value, 10) || MIN));
    countInput.value = n;
    const box = $("inputs");
    const old = [...box.querySelectorAll(".name")].map(i => i.value);
    box.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const row = document.createElement("div");
      row.className = "input-row";
      row.innerHTML = `
        <span class="num">${i + 1}</span>
        <input type="text" class="name" maxlength="12" placeholder="참여자 ${i + 1}">`;
      row.querySelector(".name").value = old[i] ?? "";
      box.appendChild(row);
    }
    updatePrizeStatus();
  }

  /* ---------- 결과 항목 (이름 + 개수) ---------- */
  const prizeBox = $("prizes");
  function addPrize(label = "", count = 1) {
    const row = document.createElement("div");
    row.className = "prize-row";
    row.innerHTML = `
      <input type="text" class="p-label" maxlength="12" placeholder="예: 커피 쏘기">
      <button class="round sm p-minus" aria-label="개수 줄이기">−</button>
      <span class="p-count">${count}</span><span class="unit">개</span>
      <button class="round sm p-plus" aria-label="개수 늘리기">+</button>
      <button class="del" aria-label="항목 삭제">✕</button>`;
    row.querySelector(".p-label").value = label;
    row.querySelector(".p-minus").onclick = () => setCount(row, -1);
    row.querySelector(".p-plus").onclick = () => setCount(row, +1);
    row.querySelector(".del").onclick = () => { row.remove(); updatePrizeStatus(); };
    prizeBox.appendChild(row);
    updatePrizeStatus();
  }
  function setCount(row, d) {
    const el = row.querySelector(".p-count");
    const others = totalPrizes() - +el.textContent;
    const max = (+countInput.value) - others;
    el.textContent = Math.max(1, Math.min(max, +el.textContent + d));
    updatePrizeStatus();
  }
  function totalPrizes() {
    return [...prizeBox.querySelectorAll(".p-count")].reduce((s, e) => s + +e.textContent, 0);
  }
  function updatePrizeStatus() {
    const n = +countInput.value, t = totalPrizes();
    const st = $("prizeStatus");
    st.classList.toggle("bad", t > n);
    st.textContent = t > n ? `결과가 ${t - n}개 많아요! (인원 ${n}명)`
      : t === n ? `결과 ${t}개 = 인원 ${n}명 (남는 칸 없음)`
      : `→ 나머지 ${n - t}칸에 들어갑니다`;
  }
  $("addPrize").onclick = () => { addPrize(); prizeBox.lastElementChild.querySelector(".p-label").focus(); };
  addPrize("당첨 🎁", 1);

  $("minus").onclick = () => { countInput.value = +countInput.value - 1; buildInputs(); };
  $("plus").onclick = () => { countInput.value = +countInput.value + 1; buildInputs(); };
  countInput.addEventListener("change", buildInputs);

  async function requestLadder() {
    $("error").textContent = "";
    const names = [...document.querySelectorAll(".name")].map((i, k) => i.value.trim() || `참여자${k + 1}`);
    if (new Set(names).size !== names.length) { $("error").textContent = "이름이 중복되었습니다."; return; }
    const prizes = [...prizeBox.querySelectorAll(".prize-row")]
      .map(r => ({ label: r.querySelector(".p-label").value.trim(), count: +r.querySelector(".p-count").textContent }));
    if (prizes.some(p => !p.label)) { $("error").textContent = "비어 있는 결과 항목이 있어요. 적거나 ✕로 지워 주세요."; return; }
    try {
      const res = await fetch("/api/ladder", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names, prizes, filler: $("filler").value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "오류가 발생했습니다.");
      ladder = data; done = new Set(); drawn = [];
      $("step1").classList.add("hidden");
      $("step2").classList.add("hidden");
      $("step3").classList.remove("hidden");
      $("allBtn").disabled = false;
      renderLabels();
      draw();
    } catch (e) {
      $("error").textContent = e.message;
    }
  }

  $("startBtn").onclick = () => { Sound.unlock(); requestLadder(); };
  $("remakeBtn").onclick = () => { if (!busy) requestLadder(); };
  $("resetBtn").onclick = () => {
    if (busy) return;
    $("step3").classList.add("hidden");
    $("step1").classList.remove("hidden");
    $("step2").classList.remove("hidden");
  };
  $("soundOn").onchange = (e) => Sound.setEnabled(e.target.checked);

  /* ---------------- STEP 3 : 사다리 그리기 ---------------- */
  const canvas = $("ladder");
  const ctx = canvas.getContext("2d");
  const PAD_Y = 14;

  function geom() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const n = ladder.cols;
    const padX = Math.min(70, W / (n * 2));
    const colX = (c) => (n === 1 ? W / 2 : padX + c * (W - 2 * padX) / (n - 1));
    const rowH = (H - 2 * PAD_Y) / ladder.rows;
    const rowY = (r) => (r < 0 ? 0 : r >= ladder.rows ? H : PAD_Y + (r + 0.5) * rowH);
    return { W, H, colX, rowY };
  }

  function fitCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderLabels() {
    const top = $("topLabels"), bottom = $("bottomLabels");
    top.innerHTML = ""; bottom.innerHTML = "";
    ladder.names.forEach((name, i) => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.textContent = name;
      chip.title = name;
      chip.style.setProperty("--c", COLORS[i % COLORS.length]);
      chip.onclick = () => playOne(i);
      top.appendChild(chip);
    });
    ladder.results.forEach(() => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.textContent = "?";
      bottom.appendChild(chip);
    });
    positionLabels();
  }

  function positionLabels() {
    if (!ladder) return;
    fitCanvas();
    const { W, colX } = geom();
    [$("topLabels"), $("bottomLabels")].forEach(box =>
      [...box.children].forEach((chip, i) => (chip.style.left = `${(colX(i) / W) * 100}%`)));
  }

  function pathPoints(start) {
    const { colX, rowY } = geom();
    return ladder.mapping[start].path.map(([r, c]) => [colX(c), rowY(r)]);
  }

  function polyLength(pts) {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return L;
  }

  function drawPartial(pts, len, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    let remain = len, head = pts[0];
    for (let i = 1; i < pts.length && remain > 0; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const seg = Math.hypot(x1 - x0, y1 - y0);
      const t = Math.min(1, remain / seg);
      head = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
      ctx.lineTo(head[0], head[1]);
      remain -= seg;
    }
    ctx.stroke();
    return head;
  }

  function draw() {
    const { W, H, colX, rowY } = geom();
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#3a2f55";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let c = 0; c < ladder.cols; c++) {
      ctx.beginPath(); ctx.moveTo(colX(c), 0); ctx.lineTo(colX(c), H); ctx.stroke();
    }
    for (const [r, c] of ladder.rungs) {
      ctx.beginPath(); ctx.moveTo(colX(c), rowY(r)); ctx.lineTo(colX(c + 1), rowY(r)); ctx.stroke();
    }
    for (const d of drawn) {
      const pts = pathPoints(d.start);
      const color = COLORS[d.start % COLORS.length];
      const head = drawPartial(pts, polyLength(pts) * d.progress, color);
      if (d.progress < 1) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(head[0], head[1], 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(head[0], head[1], 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // 여러 출발점을 동시에 애니메이션
  function animate(starts, duration = 2600) {
    return new Promise((resolve) => {
      const items = starts.map(s => ({ start: s, progress: 0 }));
      drawn.push(...items);
      const pts = starts.map(pathPoints);
      const turnCounts = pts.map(p => p.length);
      const lastTurn = starts.map(() => 0);
      const t0 = performance.now();
      function frame(now) {
        const p = Math.min(1, (now - t0) / duration);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        items.forEach((it, k) => {
          it.progress = eased;
          const turn = Math.floor(eased * turnCounts[k]);
          if (turn !== lastTurn[k]) { lastTurn[k] = turn; if (k === 0) Sound.tick(); }
        });
        draw();
        if (p < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  function reveal(start) {
    const m = ladder.mapping[start];
    done.add(start);
    $("topLabels").children[start].classList.add("done");
    const chip = $("bottomLabels").children[m.end];
    chip.style.setProperty("--c", m.win ? "#ff5a5f" : "#9b93ad");
    chip.textContent = m.result;
    chip.title = m.result;
    chip.classList.add("revealed");
  }

  async function playOne(start) {
    if (busy || !ladder || done.has(start)) return;
    busy = true;
    Sound.drumroll(2.4);
    await animate([start]);
    reveal(start);
    busy = false;
    const m = ladder.mapping[start];
    if (done.size === ladder.cols) showAll();
    else celebrate(`<p class="result-big${m.win ? "" : " lose"}">${esc(m.name)} 님의 결과는<b>${esc(m.result)}</b></p>`,
                   m.win ? "축하합니다!" : "결과 발표!");
  }

  async function playAll() {
    if (busy || !ladder) return;
    const remain = ladder.mapping.map(m => m.start).filter(s => !done.has(s));
    if (!remain.length) { showAll(); return; }
    busy = true;
    $("allBtn").disabled = true;
    Sound.drumroll(3.0);
    await animate(remain, 3200);
    remain.forEach(reveal);
    busy = false;
    showAll();
  }
  $("allBtn").onclick = playAll;

  function showAll() {
    const sorted = [...ladder.mapping].sort((a, b) => b.win - a.win || a.start - b.start);
    const rows = sorted
      .map(m => `<li class="${m.win ? "win" : ""}"><span>${m.win ? "🏅 " : ""}${esc(m.name)}</span><span>${esc(m.result)}</span></li>`).join("");
    celebrate(`<ul class="result-list">${rows}</ul>`, "🏆 최종 결과 🏆");
  }

  /* ---------------- 팝업 + 팡파레 ---------------- */
  function celebrate(html, title) {
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = html;
    $("modal").classList.remove("hidden");
    Sound.fanfare();
    Confetti.celebrate();
    $("closeModal").focus();
  }
  $("closeModal").onclick = () => $("modal").classList.add("hidden");
  $("modal").addEventListener("click", (e) => { if (e.target.id === "modal") $("modal").classList.add("hidden"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("modal").classList.add("hidden"); });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  addEventListener("resize", () => { if (ladder && !$("step3").classList.contains("hidden")) { positionLabels(); draw(); } });

  buildInputs();
})();
