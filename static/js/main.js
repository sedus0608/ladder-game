(() => {
  const $ = (id) => document.getElementById(id);
  const COLORS = ["#ff4d6d", "#00b4d8", "#7b2ff7", "#ff9f1c", "#2ec4b6", "#f15bb5",
                  "#3a86ff", "#8ac926", "#ef476f", "#06d6a0", "#9b5de5", "#fb5607"];
  const ANIMALS = ["🐶", "🐱", "🐰", "🦊", "🐼", "🐸", "🐵", "🐯", "🐨", "🐷", "🐧", "🐥"];
  const countInput = $("count");
  const MIN = +countInput.min, MAX = +countInput.max;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  let ladder = null;          // 서버에서 받은 사다리 데이터
  let done = new Set();       // 결과가 공개된 출발 번호
  let drawn = [];             // 화면에 그려진 경로 {start, progress}
  let intro = 1;              // 사다리 등장 애니메이션 진행도 (0~1)
  let busy = false;

  // 모든 버튼에 '뽁' 소리
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button:not(:disabled)")) { Sound.unlock(); Sound.pop(); }
  });

  function bump(el, cls = "bump") {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }

  /* ---------------- STEP 1, 2 : 입력 ---------------- */
  function buildInputs() {
    const n = Math.min(MAX, Math.max(MIN, parseInt(countInput.value, 10) || MIN));
    countInput.value = n;
    const box = $("inputs");
    const old = [...box.querySelectorAll(".name")].map(i => i.value);
    const prevCount = old.length;
    if (prevCount === n) return updatePrizeStatus(); // 인원 변화 없으면 다시 만들지 않음 (입력 중 포커스 유지)
    buildResultInputs(n);
    box.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const row = document.createElement("div");
      row.className = "input-row";
      row.style.setProperty("--i", i);
      if (i < prevCount) row.style.animation = "none"; // 기존 칸은 다시 튀지 않게
      row.innerHTML = `
        <span class="num">${ANIMALS[i % ANIMALS.length]}</span>
        <input type="text" class="name" maxlength="12" placeholder="참여자 ${i + 1}">`;
      row.querySelector(".name").value = old[i] ?? "";
      box.appendChild(row);
    }
    updatePrizeStatus();
  }

  /* ---------- 결과 정하기: 모드 전환 ---------- */
  let mode = "prize";
  document.querySelectorAll(".mode-tab").forEach(tab => {
    tab.onclick = () => {
      mode = tab.dataset.mode;
      document.querySelectorAll(".mode-tab").forEach(t => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", t === tab);
      });
      $("panel-prize").classList.toggle("hidden", mode !== "prize");
      $("panel-list").classList.toggle("hidden", mode !== "list");
      bump($(`panel-${mode}`), "mode-panel");
      showError("");
    };
  });

  /* ---------- 모드 2: 결과 모두 직접 쓰기 ---------- */
  function buildResultInputs(n) {
    const box = $("resultInputs");
    const old = [...box.querySelectorAll(".r-label")].map(i => i.value);
    box.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const row = document.createElement("div");
      row.className = "input-row";
      if (i < old.length) row.style.animation = "none";
      row.innerHTML = `
        <span class="num rnum">${i + 1}</span>
        <input type="text" class="r-label" maxlength="12" placeholder="결과 ${i + 1}">`;
      row.querySelector(".r-label").value = old[i] ?? "";
      row.querySelector(".r-label").addEventListener("input", updateListStatus);
      box.appendChild(row);
    }
    updateListStatus();
  }
  function updateListStatus() {
    const all = [...document.querySelectorAll(".r-label")];
    const filled = all.filter(i => i.value.trim()).length;
    $("listStatus").textContent = filled === all.length
      ? `✅ ${all.length}칸 모두 입력 완료!` : `${filled} / ${all.length}칸 입력됨 · 순서는 무작위로 섞여요`;
  }

  /* ---------- 모드 1: 당첨 항목 (이름 + 개수) ---------- */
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
    row.querySelector(".del").onclick = () => {
      row.classList.add("out");
      setTimeout(() => { row.remove(); updatePrizeStatus(); }, 230);
    };
    prizeBox.appendChild(row);
    updatePrizeStatus();
  }
  function setCount(row, d) {
    const el = row.querySelector(".p-count");
    const others = totalPrizes() - +el.textContent;
    const max = (+countInput.value) - others;
    el.textContent = Math.max(1, Math.min(max, +el.textContent + d));
    bump(el);
    updatePrizeStatus();
  }
  function totalPrizes() {
    return [...prizeBox.querySelectorAll(".prize-row:not(.out) .p-count")].reduce((s, e) => s + +e.textContent, 0);
  }
  function updatePrizeStatus() {
    const n = +countInput.value, t = totalPrizes();
    const st = $("prizeStatus");
    if (t > n) bump(st, "bad"); else st.classList.remove("bad");
    st.textContent = t > n ? `당첨이 ${t - n}개 많아요! (인원 ${n}명)`
      : t === n ? `당첨 ${t}개 = 인원 ${n}명 (나머지 칸 없음)`
      : `당첨 ${t}칸 외 나머지 ${n - t}칸에 들어갈 문구`;
    $("filler").disabled = t >= n;
  }
  $("fillerQuick").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    $("filler").value = b.textContent;
    bump($("filler"));
  });
  $("addPrize").onclick = () => { addPrize(); prizeBox.lastElementChild.querySelector(".p-label").focus(); };
  addPrize("당첨 🎁", 1);

  $("minus").onclick = () => { countInput.value = +countInput.value - 1; buildInputs(); bump(countInput); };
  $("plus").onclick = () => { countInput.value = +countInput.value + 1; buildInputs(); bump(countInput); };
  countInput.addEventListener("change", () => { buildInputs(); bump(countInput); });

  function showError(msg) {
    const el = $("error");
    el.textContent = msg;
    if (msg) { bump(el, "show"); Sound.buzz(); }
  }

  async function requestLadder() {
    showError("");
    const names = [...document.querySelectorAll(".name")].map((i, k) => i.value.trim() || `참여자${k + 1}`);
    if (new Set(names).size !== names.length) return showError("이름이 중복되었어요!");
    let payload;
    if (mode === "list") {
      const results = [...document.querySelectorAll(".r-label")].map(i => i.value.trim());
      const empty = results.findIndex(r => !r);
      if (empty >= 0) {
        document.querySelectorAll(".r-label")[empty].focus();
        return showError(`결과 ${empty + 1}번 칸이 비어 있어요!`);
      }
      payload = { names, mode: "list", results };
    } else {
      const prizes = [...prizeBox.querySelectorAll(".prize-row:not(.out)")]
        .map(r => ({ label: r.querySelector(".p-label").value.trim(), count: +r.querySelector(".p-count").textContent }));
      if (!prizes.length) return showError("당첨 항목을 1개 이상 추가해 주세요.");
      if (prizes.some(p => !p.label)) return showError("비어 있는 당첨 항목이 있어요. 적거나 ✕로 지워 주세요.");
      payload = { names, mode: "prize", prizes, filler: $("filler").value };
    }
    try {
      const res = await fetch("/api/ladder", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "오류가 발생했습니다.");
      ladder = data; done = new Set(); drawn = [];
      $("step1").classList.add("hidden");
      $("step2").classList.add("hidden");
      const s3 = $("step3");
      s3.classList.remove("hidden");
      bump(s3, "card"); // 카드 등장 애니메이션 다시 재생
      $("allBtn").disabled = false;
      renderLabels();
      s3.scrollIntoView({ behavior: "smooth", block: "start" });
      busy = true;
      await Promise.all([introLadder(), countdown()]);
      busy = false;
    } catch (e) {
      busy = false;
      showError(e.message);
    }
  }

  async function countdown() {
    const box = $("countdown");
    box.classList.remove("hidden");
    for (const [word, f] of [["READY?", 523], ["GO!", 1046]]) {
      box.innerHTML = `<span>${word}</span>`;
      Sound.beep(f, word === "GO!" ? 0.35 : 0.18);
      await sleep(word === "GO!" ? 700 : 750);
    }
    box.classList.add("hidden");
  }

  $("startBtn").onclick = () => requestLadder();
  $("remakeBtn").onclick = () => { if (!busy) requestLadder(); };
  $("resetBtn").onclick = () => {
    if (busy) return;
    $("step3").classList.add("hidden");
    ["step1", "step2"].forEach(id => { const el = $(id); el.classList.remove("hidden"); bump(el, "card"); });
  };
  $("soundOn").onchange = (e) => Sound.setEnabled(e.target.checked);

  /* ---------------- STEP 3 : 사다리 그리기 ---------------- */
  const canvas = $("ladder");
  const ctx = canvas.getContext("2d");
  const PAD_Y = 16;

  function geom() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const n = ladder.cols;
    const padX = Math.min(70, W / (n * 2));
    const colX = (c) => padX + c * (W - 2 * padX) / (n - 1);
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
      chip.innerHTML = `<i>${ANIMALS[i % ANIMALS.length]}</i> <span>${esc(name)}</span>`;
      chip.title = name;
      chip.style.setProperty("--c", COLORS[i % COLORS.length]);
      chip.style.setProperty("--i", i);
      chip.onclick = () => playOne(i);
      top.appendChild(chip);
    });
    ladder.results.forEach((_, i) => {
      const chip = document.createElement("div");
      chip.className = "chip";
      chip.style.setProperty("--i", i);
      chip.textContent = "?";
      bottom.appendChild(chip);
    });
    positionLabels();
  }

  function positionLabels() {
    if (!ladder) return;
    fitCanvas();
    const { W, colX } = geom();
    const gap = colX(1) - colX(0);           // 세로줄 간격에 맞춰 이름표 크기 조절
    [$("topLabels"), $("bottomLabels")].forEach(box =>
      [...box.children].forEach((chip, i) => {
        chip.style.left = `${(colX(i) / W) * 100}%`;
        chip.style.maxWidth = `${Math.max(30, Math.min(110, gap - 6))}px`;
        chip.classList.toggle("tight", gap < 72);
      }));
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
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      let remain = len, head = pts[0], dir = [0, 1];
      for (let i = 1; i < pts.length && remain > 0; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const seg = Math.hypot(x1 - x0, y1 - y0);
        if (!seg) continue;
        const t = Math.min(1, remain / seg);
        head = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
        dir = [(x1 - x0) / seg, (y1 - y0) / seg];
        ctx.lineTo(head[0], head[1]);
        remain -= seg;
      }
      return { head, dir };
    };
    ctx.strokeStyle = "#26164a"; ctx.lineWidth = 11; trace(); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 7;
    const r = trace(); ctx.stroke();
    return r;
  }

  function drawRunner(x, y, start, now, dir) {
    const hop = Math.abs(Math.sin(now / 90));        // 깡충깡충
    const squash = 1 - (1 - hop) * 0.25;
    ctx.save();
    ctx.fillStyle = "rgba(38,22,74,.25)";              // 그림자
    ctx.beginPath(); ctx.ellipse(x, y + 4, 12 - hop * 4, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y - 8 - hop * 14);
    if (dir[0] < 0) ctx.scale(-1, 1);                   // 왼쪽으로 갈 때 뒤집기
    ctx.scale(1 / squash, squash);
    // 캐릭터 배지 (색 테두리 + 흰 바탕)
    ctx.fillStyle = "#26164a";
    ctx.beginPath(); ctx.arc(0, 2, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS[start % COLORS.length];
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
    ctx.font = "22px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(ANIMALS[start % ANIMALS.length], 0, 1);
    ctx.restore();
  }

  function draw(now = performance.now()) {
    const { W, H, colX, rowY } = geom();
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    // 세로줄: 위에서 아래로 쭉 내려오며 등장
    const railP = Math.min(1, intro / 0.4);
    for (let c = 0; c < ladder.cols; c++) {
      ctx.strokeStyle = "#26164a"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(colX(c), 0); ctx.lineTo(colX(c), H * railP); ctx.stroke();
      ctx.strokeStyle = "#b9a7ff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(colX(c), 0); ctx.lineTo(colX(c), H * railP); ctx.stroke();
    }
    // 가로줄: 하나씩 '뿅' 하고 튀어나옴
    const rungP = Math.max(0, (intro - 0.35) / 0.65);
    const shown = rungP * ladder.rungs.length;
    ladder.rungs.forEach(([r, c], k) => {
      const t = Math.min(1, Math.max(0, shown - k) * 1.5);
      if (t <= 0) return;
      const s = t < 1 ? 1 + Math.sin(t * Math.PI) * 0.25 : 1;
      const x0 = colX(c), x1 = colX(c + 1), mx = (x0 + x1) / 2, half = (x1 - x0) / 2 * Math.min(1, t) * s;
      ctx.strokeStyle = "#26164a"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(mx - half, rowY(r)); ctx.lineTo(mx + half, rowY(r)); ctx.stroke();
      ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mx - half, rowY(r)); ctx.lineTo(mx + half, rowY(r)); ctx.stroke();
    });
    for (const d of drawn) {
      const pts = pathPoints(d.start);
      const { head, dir } = drawPartial(pts, polyLength(pts) * d.progress, COLORS[d.start % COLORS.length]);
      if (d.progress < 1) drawRunner(head[0], head[1], d.start, now, dir);
    }
  }

  function introLadder(duration = 1300) {
    return new Promise((resolve) => {
      intro = 0;
      let popped = 0;
      const t0 = performance.now();
      function frame(now) {
        intro = Math.min(1, (now - t0) / duration);
        const k = Math.floor(Math.max(0, (intro - 0.35) / 0.65) * 8);
        if (k > popped) { popped = k; Sound.tick(); }
        draw(now);
        if (intro < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // 여러 출발점을 동시에 애니메이션 (일정한 속도로 깡충깡충)
  function animate(starts, duration = 2800) {
    return new Promise((resolve) => {
      const items = starts.map(s => ({ start: s, progress: 0 }));
      drawn.push(...items);
      const turnCounts = starts.map(s => ladder.mapping[s].path.length);
      let lastTurn = 0;
      const t0 = performance.now();
      function frame(now) {
        const p = Math.min(1, (now - t0) / duration);
        const eased = p < 0.1 ? p * p * 5 : p > 0.9 ? 1 - (1 - p) * (1 - p) * 5 : p; // 부드러운 출발/도착
        items.forEach(it => (it.progress = eased));
        const turn = Math.floor(eased * turnCounts[0]);
        if (turn !== lastTurn) { lastTurn = turn; Sound.tick(); }
        draw(now);
        if (p < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  function reveal(start) {
    const m = ladder.mapping[start];
    done.add(start);
    const top = $("topLabels").children[start];
    top.classList.remove("running");
    top.classList.add("done");
    const chip = $("bottomLabels").children[m.end];
    chip.style.setProperty("--c", m.win === true ? "#ff4d6d" : m.win === false ? "#a79dbf" : COLORS[start % COLORS.length]);
    chip.textContent = m.result;
    chip.title = m.result;
    chip.classList.add("revealed");
  }

  async function playOne(start) {
    if (busy || !ladder || done.has(start)) return;
    busy = true;
    $("topLabels").children[start].classList.add("running");
    Sound.drumroll(2.6);
    await animate([start]);
    reveal(start);
    busy = false;
    const m = ladder.mapping[start];
    if (done.size === ladder.cols) return showAll();
    celebrate(`<p class="result-big${m.win === false ? " lose" : ""}">${ANIMALS[start % ANIMALS.length]} ${esc(m.name)} 님의 결과는<b>${esc(m.result)}</b></p>`,
              m.win === true ? "축하합니다!" : "결과 발표!", m.win === false ? "😜" : "🎉");
  }

  async function playAll() {
    if (busy || !ladder) return;
    const remain = ladder.mapping.map(m => m.start).filter(s => !done.has(s));
    if (!remain.length) return showAll();
    busy = true;
    $("allBtn").disabled = true;
    remain.forEach(s => $("topLabels").children[s].classList.add("running"));
    Sound.drumroll(3.2);
    await animate(remain, 3400);
    remain.forEach(reveal);
    busy = false;
    showAll();
  }
  $("allBtn").onclick = playAll;

  function showAll() {
    const sorted = [...ladder.mapping].sort((a, b) => (b.win === true) - (a.win === true) || a.start - b.start);
    const rows = sorted.map((m, i) =>
      `<li class="${m.win === true ? "win" : ""}" style="--i:${i}"><span>${m.win === true ? "🏅" : ANIMALS[m.start % ANIMALS.length]} ${esc(m.name)}</span><span>${esc(m.result)}</span></li>`).join("");
    celebrate(`<ul class="result-list">${rows}</ul>`, "🏆 최종 결과 🏆", "🥳");
  }

  /* ---------------- 팝업 + 팡파레 ---------------- */
  function celebrate(html, title, emoji = "🎉") {
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = html;
    document.querySelector("#modal .emoji").textContent = emoji;
    const modal = $("modal");
    modal.classList.remove("hidden");
    bump(modal.querySelector(".modal-box"), "modal-box");
    bump(document.querySelector(".wrap"), "shake-screen");
    Sound.fanfare();
    Confetti.celebrate();
    $("closeModal").focus();
  }
  const closeModal = () => $("modal").classList.add("hidden");
  $("closeModal").onclick = closeModal;
  $("modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  addEventListener("resize", () => { if (ladder && !$("step3").classList.contains("hidden")) { positionLabels(); draw(); } });

  buildInputs();
})();
