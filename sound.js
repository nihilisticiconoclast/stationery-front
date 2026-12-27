/* sound.js: every noise is made on the spot from hiss and hums, so there are no audio files to load. */
(function (root) {
  'use strict';
  let ctx = null, out = null, hiss = null, on = true, drums = false, beat = 0, nextAt = 0, heat = 0, motor = null, turning = 0;
  const last = {};

  function wake() {                               // browsers only allow sound after a tap
    try {
      if (!ctx) {
        ctx = new (root.AudioContext || root.webkitAudioContext)();
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
        out = ctx.createGain(); out.gain.value = on ? 1.5 : 0; out.connect(comp); comp.connect(ctx.destination);
        hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume();
    } catch (e) { ctx = null; }
  }

  function noise(t, dur, type, f, q, vol, to) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.8, dur + 0.02);
  }
  function tone(t, f, to, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  const R = (a, b) => a + (b - a) * Math.random();

  // name: [shortest gap in ms between two of these, the sound itself]
  const sfx = {
    shot: [48, t => { noise(t, 0.045, 'bandpass', R(1300, 1900), 1.1, 0.10); tone(t, R(200, 240), 80, 0.045, 'triangle', 0.05); }],
    hit: [55, t => noise(t, 0.025, 'highpass', R(3200, 5200), 0.8, 0.035)],
    clang: [60, t => tone(t, R(1500, 1900), 900, 0.05, 'square', 0.014)],
    thud: [50, t => { noise(t, 0.05, 'lowpass', R(420, 620), 1, 0.13); }],
    note: [60, t => noise(t, 0.03, 'highpass', 2600, 0.6, 0.03)],
    tick: [40, (t, e) => tone(t, 520 + Math.min(20, Math.max(0, e.val)) * 34, 0, 0.07, 'triangle', 0.09)],
    pop: [32, t => { tone(t, R(1900, 2900), R(2600, 3600), 0.075, 'sine', 0.055); noise(t, 0.03, 'bandpass', 2400, 2, 0.05); }],
    manDown: [60, t => { tone(t, R(420, 520), 170, 0.13, 'square', 0.045); noise(t, 0.09, 'bandpass', 900, 1.4, 0.12); }],
    chip: [60, t => { tone(t, R(1250, 1500), 620, 0.09, 'triangle', 0.08); noise(t, 0.04, 'highpass', 3000, 0.8, 0.07); }],
    promote: [70, t => { tone(t, 784, 0, 0.09, 'triangle', 0.08); tone(t + 0.06, 1175, 0, 0.13, 'triangle', 0.08); }],
    bossEmpty: [200, t => { for (let i = 0; i < 7; i++) noise(t + i * 0.12, 0.03, 'highpass', 2400, 1, 0.2); }],
    open: [60, t => { noise(t, 0.24, 'lowpass', 1800, 0.7, 0.34, 240); [523, 659, 784, 1047].forEach((f, i) => tone(t + 0.05 + i * 0.055, f, 0, 0.17, 'triangle', 0.13)); }],
    crush: [90, t => noise(t, 0.25, 'lowpass', 700, 0.9, 0.4, 120)],
    gate: [60, (t, e) => { noise(t, 0.22, 'bandpass', 900, 0.8, 0.2, e.n < 0 ? 300 : 3200); (e.n < 0 ? [330, 262, 196] : [659, 880]).forEach((f, i) => tone(t + i * 0.07, f, 0, 0.16, 'triangle', 0.13)); }],
    rocket: [120, t => noise(t, 0.42, 'bandpass', 500, 0.9, 0.15, 2400)],
    boom: [50, t => { noise(t, 0.38, 'lowpass', 900, 0.8, 0.42, 90); tone(t, 120, 38, 0.32, 'sine', 0.34); }],
    rub: [60, t => noise(t, 0.09, 'bandpass', 640, 3, 0.16, 420)],
    bossIn: [500, t => [0, 0.22, 0.44].forEach(d => { tone(t + d, 98, 92, 0.2, 'sawtooth', 0.12); tone(t + d, 147, 138, 0.2, 'sawtooth', 0.07); })],
    bossLand: [200, t => { tone(t, 90, 30, 0.4, 'sine', 0.5); noise(t, 0.2, 'lowpass', 500, 0.8, 0.35, 80); }],
    aim: [200, t => [0, 0.16, 0.32].forEach(d => tone(t + d, 880, 0, 0.09, 'square', 0.05))],
    staple: [100, t => { noise(t, 0.05, 'highpass', 1500, 0.8, 0.4); tone(t, 160, 60, 0.12, 'square', 0.18); noise(t + 0.06, 0.07, 'bandpass', 2600, 2, 0.24); }],
    bossDie: [500, t => { noise(t, 0.9, 'lowpass', 1400, 0.7, 0.55, 60); tone(t, 140, 28, 0.9, 'sine', 0.5); [392, 523, 659, 784, 1047].forEach((f, i) => tone(t + 0.35 + i * 0.09, f, 0, 0.32, 'triangle', 0.14)); }],
    over: [500, t => { for (let i = 0; i < 14; i++) noise(t + i * (0.05 + i * 0.006), 0.07, 'bandpass', 1500 - i * 50, 0.9, 0.17); [330, 294, 262, 196].forEach((f, i) => tone(t + 0.35 + i * 0.2, f, 0, 0.36, 'triangle', 0.14)); }],
    coin: [70, t => { [1568, 2093, 2637].forEach((f, i) => { tone(t + i * 0.055, f, 0, 0.22, 'sine', 0.075); tone(t + i * 0.055, f * 2.76, 0, 0.07, 'sine', 0.03); }); }],
    ping: [45, t => tone(t, R(300, 380), R(760, 980), 0.09, 'triangle', 0.07)],
    glue: [400, t => { noise(t, 0.5, 'lowpass', 300, 2, 0.5, 1500); tone(t, 70, 180, 0.35, 'sine', 0.35); [392, 494, 587, 784].forEach((f, i) => tone(t + 0.3 + i * 0.08, f, 0, 0.3, 'triangle', 0.13)); }],
    perk: [300, t => [587, 740, 880, 1175].forEach((f, i) => tone(t + i * 0.075, f, 0, 0.24, 'triangle', 0.13))],
    chunk: [60, t => { noise(t, 0.06, 'lowpass', 900, 1, 0.5, 200); tone(t, 150, 62, 0.10, 'square', 0.16); noise(t + 0.10, 0.05, 'bandpass', 2300, 1.6, 0.22); tone(t + 0.10, 420, 260, 0.05, 'triangle', 0.10); [784, 1175].forEach((f, i) => tone(t + 0.2 + i * 0.07, f, 0, 0.18, 'triangle', 0.09)); }],
    nope: [120, t => { tone(t, 190, 150, 0.09, 'square', 0.06); tone(t + 0.11, 170, 130, 0.11, 'square', 0.06); }],
    shredIn: [500, t => { noise(t, 1.2, 'lowpass', 160, 1.5, 0.5, 900); tone(t, 40, 110, 1.1, 'sawtooth', 0.16); [0.1, 0.5, 0.9].forEach(d => { tone(t + d, 104, 98, 0.32, 'sawtooth', 0.12); tone(t + d, 156, 147, 0.32, 'sawtooth', 0.08); }); }],
    gape: [120, t => { noise(t, 0.16, 'bandpass', 700, 1.2, 0.22, 1700); tone(t, 330, 494, 0.12, 'square', 0.045); tone(t + 0.13, 494, 0, 0.10, 'square', 0.045); }],
    chew: [60, t => { noise(t, 0.04, 'bandpass', R(1700, 2600), 2, 0.08); tone(t, R(700, 900), 420, 0.04, 'square', 0.018); }],
    shred: [120, t => { noise(t, 0.55, 'bandpass', 2600, 0.7, 0.42, 700); noise(t, 0.30, 'lowpass', 500, 1, 0.35, 90); }],
    shredJam: [400, t => { for (let i = 0; i < 6; i++) { noise(t + i * 0.07, 0.05, 'bandpass', 900 - i * 90, 2, 0.28); tone(t + i * 0.07, 210 - i * 22, 90, 0.06, 'square', 0.10); } tone(t + 0.4, 120, 34, 0.5, 'sine', 0.32); [523, 659, 784].forEach((f, i) => tone(t + 0.6 + i * 0.08, f, 0, 0.2, 'triangle', 0.12)); }],
    won: [500, t => { noise(t, 1.1, 'lowpass', 1600, 0.7, 0.55, 70); tone(t, 150, 26, 1.0, 'sine', 0.5); for (let i = 0; i < 9; i++) noise(t + 0.15 + i * 0.12, 0.06, 'bandpass', R(500, 1500), 2, 0.25); }],
    fanfare: [500, t => [[0, 523, 0.16], [0.17, 523, 0.10], [0.28, 523, 0.10], [0.39, 659, 0.30], [0.70, 523, 0.14], [0.85, 659, 0.14], [1.00, 784, 0.9]].forEach(([d, f, l]) => { for (const [k, v] of [[1, 0.13], [0.75, 0.08], [0.5, 0.07]]) { tone(t + d, f * k, 0, l, 'sawtooth', v * 0.55); tone(t + d, f * k, 0, l, 'triangle', v); } })],
    crash: [500, t => { noise(t, 0.7, 'lowpass', 900, 0.7, 0.42, 60); tone(t, 90, 24, 0.6, 'sine', 0.42); for (let i = 0; i < 6; i++) tone(t + 0.1 + i * R(0.05, 0.09), R(700, 1900), 0, 0.12, 'triangle', 0.035); }],
    stamp: [200, t => { noise(t, 0.08, 'lowpass', 700, 1, 0.6, 120); tone(t, 130, 48, 0.16, 'sine', 0.5); }],
    ui: [40, t => { noise(t, 0.03, 'highpass', 2200, 0.8, 0.14); tone(t, 700, 500, 0.05, 'triangle', 0.08); }],
  };

  function play(e) {
    if (!ctx || !on || ctx.state !== 'running') return;
    const s = sfx[e.k]; if (!s) return;
    const now = performance.now(); if (now - (last[e.k] || 0) < s[0]) return; last[e.k] = now;
    s[1](ctx.currentTime + 0.001, e);
  }

  // a side drum that keeps the march going and gets busier when things get hairy
  const bars = ['X..x..x.X.xx..x.', 'X..x..x.X..x.xxx', 'X.xx..x.X.xx..x.', 'X..x..x.XxXxX.x.'];
  function tickDrums() {
    if (!ctx || !on || !drums || ctx.state !== 'running') return;
    const step = 60 / 116 / 4; if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.03;
    while (nextAt < ctx.currentTime + 0.12) {
      const c = bars[(beat >> 4) % bars.length][beat & 15], v = 0.5 + 0.5 * heat;
      if (c === 'X') noise(nextAt, 0.10, 'bandpass', 1900, 0.7, 0.10 * v); else if (c === 'x') noise(nextAt, 0.05, 'bandpass', 2300, 0.8, 0.045 * v); else if (heat > 0.6 && Math.random() < 0.6) noise(nextAt, 0.03, 'bandpass', 2600, 0.8, 0.022);
      if ((beat & 7) === 0) tone(nextAt, 92, 46, 0.14, 'sine', 0.17 * v);
      beat++; nextAt += step * (1 + (beat & 1 ? 0.06 : -0.06));
    }
  }

  // the shredder's motor: a hum and some rattle that never quite stop while it's running
  function hum(v) {
    v = Math.round(v * 20) / 20; if (!ctx || v === turning) return; turning = v;
    if (!motor) {
      const g = ctx.createGain(), lp = ctx.createBiquadFilter(), n = ctx.createBufferSource(), nb = ctx.createBiquadFilter(), ng = ctx.createGain(), am = ctx.createOscillator(), ag = ctx.createGain();
      g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(g); g.connect(out);
      for (const f of [55, 55.7, 110.4]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
      n.buffer = hiss; n.loop = true; nb.type = 'bandpass'; nb.frequency.value = 1150; nb.Q.value = 1.2; ng.gain.value = 0.16; am.frequency.value = 27; ag.gain.value = 0.12; am.connect(ag); ag.connect(ng.gain); n.connect(nb); nb.connect(ng); ng.connect(g); n.start(); am.start();
      motor = g;
    }
    motor.gain.setTargetAtTime(v * 0.014, ctx.currentTime, 0.12);
  }

  root.Sound = {
    wake, play, tickDrums, hum,
    march(v) { drums = v; beat = 0; }, heat(v) { heat = v; },
    get on() { return on; }, set on(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 1.5 : 0, ctx.currentTime, 0.02); },
    sleep() { if (ctx && ctx.state === 'running') ctx.suspend(); },
  };
})(self);
