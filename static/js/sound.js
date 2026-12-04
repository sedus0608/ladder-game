// Web Audio API 로 효과음을 직접 합성합니다 (외부 음원 파일 불필요).
const Sound = (() => {
  let ctx = null;
  let enabled = true;

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // 금관악기 느낌의 음 하나
  function brass(freq, start, dur, vol = 0.18) {
    const c = ac();
    const t = c.currentTime + start;
    const osc = c.createOscillator();
    const osc2 = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc2.type = "square";
    osc.frequency.value = freq;
    osc2.frequency.value = freq * 1.003;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(800, t);
    filter.frequency.linearRampToValueAtTime(3200, t + 0.06);
    filter.frequency.linearRampToValueAtTime(1800, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.03);
    gain.gain.setValueAtTime(vol * 0.85, t + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter); osc2.connect(filter);
    filter.connect(gain).connect(c.destination);
    osc.start(t); osc2.start(t);
    osc.stop(t + dur + 0.05); osc2.stop(t + dur + 0.05);
  }

  function noise(start, dur, vol = 0.25) {
    const c = ac();
    const t = c.currentTime + start;
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource();
    const g = c.createGain();
    const f = c.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 1800;
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    setEnabled(v) { enabled = v; },
    unlock() { try { ac(); } catch (e) {} },

    // 사다리 이동 중 '톡' 소리
    tick() {
      if (!enabled) return;
      const c = ac();
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(900 + Math.random() * 300, t);
      o.frequency.exponentialRampToValueAtTime(400, t + 0.06);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + 0.1);
    },

    // 버튼 '뽁'
    pop() {
      if (!enabled) return;
      const c = ac(), t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(300, t);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.07);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + 0.12);
    },

    // 카운트다운 '삑'
    beep(freq = 660, dur = 0.2) {
      if (!enabled) return;
      const c = ac(), t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "square";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },

    // 오류 '부-부'
    buzz() {
      if (!enabled) return;
      const c = ac(), t = c.currentTime;
      [0, 0.16].forEach(s => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sawtooth";
        o.frequency.value = 140;
        g.gain.setValueAtTime(0.1, t + s);
        g.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.13);
        o.connect(g).connect(c.destination);
        o.start(t + s); o.stop(t + s + 0.15);
      });
    },

    // 드럼롤
    drumroll(seconds = 1.2) {
      if (!enabled) return;
      for (let s = 0; s < seconds; s += 0.045) noise(s, 0.05, 0.08 + 0.12 * (s / seconds));
    },

    // 팡파레!
    fanfare() {
      if (!enabled) return;
      const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, G4 = 392.0, A5 = 880.0;
      const notes = [
        [G4, 0.00, 0.12], [G4, 0.13, 0.12], [G4, 0.26, 0.12],
        [C5, 0.40, 0.45],
        [G4, 0.88, 0.18], [C5, 1.08, 0.18], [E5, 1.28, 0.18],
        [G5, 1.48, 0.30], [E5, 1.80, 0.14], [G5, 1.96, 0.14],
        [C6, 2.12, 0.95],
      ];
      notes.forEach(([f, s, d]) => { brass(f, s, d); brass(f / 2, s, d, 0.08); });
      // 마지막 화음
      [C5, E5, G5].forEach(f => brass(f, 2.12, 0.95, 0.07));
      brass(A5, 0.4, 0.45, 0.04);
      // 심벌
      noise(0.40, 0.6, 0.18);
      noise(2.12, 1.2, 0.22);
    },
  };
})();
