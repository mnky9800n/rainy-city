"use strict";
// Sound. Rain and thunder are the city's own recordings; everything else is
// made here in Web Audio so the page ships no extra files.

const A = { on: true, mix: {}, music: null };

// One profile per room. Values are 0-1 and scaled by LEVEL below.
const MIXES = {
  outside: { rain: 1, cut: 16000, fountain: 1, hum: 0, fluor: 0, crt: 0, thunder: 1, life: 0 },
  porch:   { rain: 0.8, cut: 7000, fountain: 0.3, hum: 0, fluor: 0, crt: 0, thunder: 0.9, life: 0, patter: 0.5 },
  lobby:   { rain: 0.25, cut: 1100, fountain: 0, hum: 0.8, fluor: 0, crt: 0, thunder: 0.5, life: 1, patter: 0.1 },
  desk:    { rain: 0.25, cut: 1100, fountain: 0, hum: 0.8, fluor: 0, crt: 1, thunder: 0.5, life: 1 },
  hall:    { rain: 0.6, cut: 2600, fountain: 0.08, hum: 0.4, fluor: 0.3, crt: 0, thunder: 0.8, life: 0.6, patter: 0.15 },
  stacks:  { rain: 0.15, cut: 800, fountain: 0, hum: 0.7, fluor: 0, crt: 0, thunder: 0.6, life: 1, patter: 0.7 },
  news:    { rain: 0.3, cut: 1400, fountain: 0, hum: 0.6, fluor: 0, crt: 0.4, thunder: 0.6, life: 0.7, patter: 0.7 },
  office:  { rain: 0.4, cut: 2200, fountain: 0.05, hum: 0.2, fluor: 0, crt: 0, thunder: 0.7, life: 0.3, patter: 0.15 },
  reading: { rain: 0.5, cut: 3200, fountain: 0, hum: 0.3, fluor: 0, crt: 0, thunder: 0.7, life: 0.5, patter: 0.8 },
  secret:  { rain: 0.45, cut: 1500, fountain: 0, hum: 0, fluor: 0, crt: 0, thunder: 0.5, life: 0, patter: 0.8 },
};
const LEVEL = { rain: 0.6, fountain: 0.22, hum: 0.35, fluor: 0.018, crt: 0.004, patter: 0.5 };

function audioStart() {
  if (A.ctx) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  A.ctx = ctx;
  A.master = ctx.createGain();
  A.master.connect(ctx.destination);

  const buf = (fill) => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    fill(b.getChannelData(0));
    return b;
  };
  A.white = buf((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  A.brown = buf((d) => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
  const loop = (b) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
  const bus = (name) => { const gn = ctx.createGain(); gn.gain.value = 0; gn.connect(A.master); A[name] = gn; return gn; };
  const filt = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };

  // Rain: the city's own loop, streamed rather than decoded (it's nine minutes).
  A.rainEl = new Audio("/rain.mp3");
  A.rainEl.loop = true;
  A.rainLP = filt("lowpass", 16000, 0.5);
  ctx.createMediaElementSource(A.rainEl).connect(A.rainLP).connect(bus("rain"));
  A.rainEl.play().catch(() => {});

  // Fountain: two bands of noise, the lower one breathing.
  const breathe = ctx.createGain(); breathe.gain.value = 0.8;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.23;
  const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 0.25;
  lfo.connect(lfoAmt).connect(breathe.gain); lfo.start();
  loop(A.white).connect(filt("bandpass", 900, 0.7)).connect(breathe).connect(bus("fountain"));
  const hiss = ctx.createGain(); hiss.gain.value = 0.35;
  loop(A.white).connect(filt("highpass", 3500)).connect(hiss).connect(A.fountain);

  // Building hum: ventilation rumble plus a little mains.
  loop(A.brown).connect(filt("lowpass", 160)).connect(bus("hum"));
  const mains = ctx.createOscillator(); mains.frequency.value = 60;
  const mg = ctx.createGain(); mg.gain.value = 0.08;
  mains.connect(mg).connect(A.hum); mains.start();

  // Fluorescent tubes: a 120 Hz buzz with the bottom cut off.
  const tube = ctx.createOscillator(); tube.type = "sawtooth"; tube.frequency.value = 120;
  tube.connect(filt("highpass", 1400)).connect(bus("fluor")); tube.start();

  // Computers: a CRT's flyback whine and a small fan.
  const whine = ctx.createOscillator(); whine.frequency.value = 15734;
  whine.connect(bus("crt")); whine.start();
  const fan = ctx.createGain(); fan.gain.value = 6;
  loop(A.brown).connect(filt("bandpass", 320, 1.2)).connect(fan).connect(A.crt);

  // Rain on glass overhead: thousands of separate drops, each a short dull
  // tap (a low decaying tone plus a puff of noise), over a soft wash. Built
  // once into a buffer and looped. Kept low: high, ringing drops sound like
  // glass chimes, not rain.
  A.drops = buf((d) => {
    const sr = ctx.sampleRate;
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
    for (let n = 0; n < 2600; n++) {
      const t0 = (Math.random() * d.length) | 0, f = 180 + Math.random() * 700, amp = 0.05 + Math.random() * 0.3;
      const decay = (0.003 + Math.random() * 0.012) * sr;
      for (let k = 0; k < decay * 5 && t0 + k < d.length; k++) {
        const env = Math.exp(-k / decay);
        d[t0 + k] += amp * env * (Math.sin((2 * Math.PI * f * k) / sr) + 0.5 * (Math.random() * 2 - 1) * env);
      }
    }
  });
  loop(A.drops).connect(filt("highpass", 120)).connect(filt("lowpass", 1800, 0.6)).connect(bus("patter"));

  fetch("/thunder.mp3").then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    .then((d) => (A.thunder = d)).catch(() => console.warn("thunder did not load"));

  scheduleThunder();
  scheduleLife();
  if (A.pendingMix) mixTo(A.pendingMix);
}

function mixTo(name) {
  A.pendingMix = name;
  const m = MIXES[name];
  A.mix = m;
  if (!A.ctx) return;
  const t = A.ctx.currentTime;
  for (const k of ["rain", "fountain", "hum", "fluor", "crt", "patter"]) A[k].gain.setTargetAtTime((m[k] || 0) * LEVEL[k], t, 0.5);
  A.rainLP.frequency.setTargetAtTime(m.cut, t, 0.5);
  if (A.music && A.music.room !== name) stopMusic();
}

function scheduleThunder() {
  setTimeout(() => {
    if (A.thunder && A.on && A.mix.thunder) {
      const s = A.ctx.createBufferSource(); s.buffer = A.thunder;
      const lp = A.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = Math.max(400, A.mix.cut * 1.5);
      const gn = A.ctx.createGain(); gn.gain.value = 0.55 * A.mix.thunder;
      s.connect(lp).connect(gn).connect(A.master); s.start();
    }
    scheduleThunder();
  }, 30000 + Math.random() * 50000);
}

// Other people in the building, somewhere out of sight.
function scheduleLife() {
  setTimeout(() => {
    if (A.on && A.mix.life) {
      const v = A.mix.life * 0.6;
      const pick = [() => sfx.page(v * 0.5), () => sfx.footsteps(v), () => sfx.creakChair(v), () => sfx.thud(v * 0.5), () => sfx.stamp(v)];
      pick[(Math.random() * pick.length) | 0]();
    }
    scheduleLife();
  }, 7000 + Math.random() * 14000);
}

function noise({ type = "bandpass", f = 2000, f2, q = 1, dur = 0.1, gain = 0.2, when = 0, attack = 0.004, out }) {
  if (!A.ctx) return;
  const ctx = A.ctx, t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = A.white;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const gn = ctx.createGain();
  gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(gain, t + attack);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(gn).connect(out || A.master);
  s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
}
function tone({ f = 440, f2, dur = 0.1, type = "sine", gain = 0.1, when = 0, lp, attack = 0.01, out }) {
  if (!A.ctx) return;
  const ctx = A.ctx, t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const gn = ctx.createGain();
  gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(gain, t + attack);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (lp) { const b = ctx.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = lp; b.Q.value = 4; node = o.connect(b); }
  node.connect(gn).connect(out || A.master);
  o.start(t); o.stop(t + dur + 0.05);
}

// Phone tones are pairs of sines, as on a real line.
const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
               7: [852, 1209], 8: [852, 1336], 9: [852, 1477], 0: [941, 1336], "*": [941, 1209], "#": [941, 1477] };

const sfx = {
  steps(wet) {
    for (const w of [0, 0.32]) {
      if (wet) { noise({ type: "lowpass", f: 1800, dur: 0.14, gain: 0.25, when: w }); noise({ type: "highpass", f: 3500, dur: 0.09, gain: 0.08, when: w + 0.02 }); }
      else { tone({ f: 95, f2: 55, dur: 0.09, gain: 0.25, when: w }); noise({ f: 1300, dur: 0.05, gain: 0.07, when: w }); }
    }
  },
  turn() { noise({ type: "lowpass", f: 700, dur: 0.12, gain: 0.08 }); },
  page(v = 0.5) {
    noise({ f: 2800, f2: 5200, q: 0.8, dur: 0.2, gain: 0.24 * v, attack: 0.03 });
    noise({ f: 3000, f2: 1600, q: 0.8, dur: 0.28, gain: 0.16 * v, when: 0.16, attack: 0.04 });
  },
  footsteps(v = 0.5) {
    for (let i = 0; i < 6; i++) { tone({ f: 75, f2: 50, dur: 0.1, gain: 0.07 * v, when: i * 0.55 }); noise({ type: "lowpass", f: 500, dur: 0.06, gain: 0.04 * v, when: i * 0.55 }); }
  },
  creakChair(v = 0.5) { tone({ type: "sawtooth", f: 150, f2: 210, dur: 0.45, gain: 0.05 * v, lp: 900 }); },
  stamp(v = 0.5) { for (const w of [0, 0.4]) { tone({ f: 140, f2: 60, dur: 0.12, gain: 0.12 * v, when: w }); noise({ type: "lowpass", f: 900, dur: 0.05, gain: 0.08 * v, when: w }); } },
  thud(v = 1) { tone({ f: 110, f2: 45, dur: 0.25, gain: 0.25 * v }); noise({ type: "lowpass", f: 500, dur: 0.1, gain: 0.15 * v }); },
  drawer() { noise({ type: "lowpass", f: 900, f2: 350, dur: 0.45, gain: 0.25, attack: 0.05 }); setTimeout(() => sfx.thud(0.6), 420); },
  slide() { noise({ f: 700, q: 1.5, dur: 0.3, gain: 0.25, attack: 0.04 }); },
  key() { noise({ type: "highpass", f: 2500, dur: 0.03, gain: 0.15 }); tone({ f: 1800, dur: 0.02, gain: 0.03 }); },
  beep() { tone({ type: "square", f: 880, dur: 0.12, gain: 0.07 }); tone({ type: "square", f: 660, dur: 0.15, gain: 0.07, when: 0.13 }); },
  ok() { tone({ f: 660, dur: 0.1, gain: 0.08 }); tone({ f: 990, dur: 0.18, gain: 0.08, when: 0.1 }); },
  crt() { noise({ type: "highpass", f: 6000, dur: 0.6, gain: 0.05, attack: 0.01 }); tone({ f: 60, dur: 0.4, gain: 0.12 }); },
  click() { noise({ type: "highpass", f: 4000, dur: 0.025, gain: 0.2 }); tone({ f: 3000, dur: 0.012, gain: 0.04 }); },
  unlock() { [0, 0.08, 0.16].forEach((w) => noise({ type: "highpass", f: 3000, dur: 0.04, gain: 0.25, when: w })); tone({ type: "triangle", f: 320, f2: 200, dur: 0.35, gain: 0.12, when: 0.25 }); },
  creak() {
    tone({ type: "sawtooth", f: 70, f2: 52, dur: 1.7, gain: 0.12, lp: 420 });
    tone({ type: "sawtooth", f: 125, f2: 96, dur: 1.5, gain: 0.06, lp: 700, when: 0.1 });
    setTimeout(() => sfx.thud(1), 1650);
  },
  door() { tone({ type: "sawtooth", f: 210, f2: 150, dur: 0.6, gain: 0.05, lp: 800 }); setTimeout(() => sfx.thud(0.5), 550); },
  splash() { noise({ f: 1200, f2: 600, q: 0.6, dur: 0.6, gain: 0.3, attack: 0.02 }); },
  coin() { tone({ type: "triangle", f: 2400, dur: 0.15, gain: 0.08 }); tone({ type: "triangle", f: 3100, dur: 0.2, gain: 0.05, when: 0.12 }); setTimeout(() => sfx.splash(), 350); },
  sip() { noise({ f: 500, f2: 900, q: 2, dur: 0.5, gain: 0.15, attack: 0.05 }); },
  copier() { noise({ type: "lowpass", f: 400, dur: 2.2, gain: 0.25, attack: 0.3 }); tone({ type: "sawtooth", f: 80, dur: 2.2, gain: 0.03, lp: 300 }); },
  spin() { for (let i = 0; i < 8; i++) noise({ type: "highpass", f: 2000, dur: 0.04, gain: 0.12 * (1 - i / 9), when: i * (0.08 + i * 0.015) }); },
  globe() { noise({ f: 600, f2: 300, q: 1, dur: 1.4, gain: 0.12, attack: 0.05 }); },
  typewriter() { noise({ type: "highpass", f: 1500, dur: 0.05, gain: 0.3 }); tone({ f: 120, f2: 60, dur: 0.06, gain: 0.15 }); },
  ding() { tone({ f: 2093, dur: 1.2, gain: 0.1 }); tone({ f: 4186, dur: 0.6, gain: 0.03 }); },
  keys() { for (let i = 0; i < 5; i++) tone({ type: "triangle", f: 2600 + Math.random() * 1600, dur: 0.12, gain: 0.05, when: i * 0.06 }); },
  dtmf(k) { const [a, b] = DTMF[k] || [941, 1336]; tone({ f: a, dur: 0.12, gain: 0.06 }); tone({ f: b, dur: 0.12, gain: 0.06 }); },
  dialtone(d = 1.2) { tone({ f: 350, dur: d, gain: 0.05, attack: 0.02 }); tone({ f: 440, dur: d, gain: 0.05, attack: 0.02 }); },
  ring(n = 2) { for (let i = 0; i < n; i++) { tone({ f: 440, dur: 1.4, gain: 0.04, when: i * 3 }); tone({ f: 480, dur: 1.4, gain: 0.04, when: i * 3 }); } },
  sit() { tone({ f: 913, dur: 0.3, gain: 0.05 }); tone({ f: 1428, dur: 0.3, gain: 0.05, when: 0.3 }); tone({ f: 1777, dur: 0.4, gain: 0.05, when: 0.6 }); },
  modem() {
    tone({ f: 2100, dur: 1.2, gain: 0.05 });
    for (let i = 0; i < 10; i++) tone({ type: "square", f: 900 + Math.random() * 1800, dur: 0.18, gain: 0.03, when: 1.2 + i * 0.15 });
    noise({ type: "bandpass", f: 1800, q: 0.5, dur: 1.6, gain: 0.08, when: 2.6 });
  },
  // Far-off singing: a cluster of detuned voices, low and filtered.
  choir() {
    [110, 110.7, 131, 164.8, 165.6].forEach((f, i) => tone({ type: "sawtooth", f, dur: 4.5, gain: 0.025, lp: 500 + i * 60, attack: 1.2, when: 0.4 }));
    noise({ type: "highpass", f: 3000, dur: 5, gain: 0.03, attack: 0.5 });
  },
  blip() { tone({ type: "square", f: 520 + Math.random() * 60, dur: 0.025, gain: 0.012 }); },
  chime() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, dur: 1.2, gain: 0.06, when: i * 0.18 })); },
  minor() { [440, 523, 659, 415].forEach((f, i) => tone({ type: "triangle", f: f / 2, dur: 1.6, gain: 0.07, when: i * 0.35 })); },
};

// ---------------------------------------------------------------------------
// Music: the radio on Lisa's desk and her record player. Both stop when you
// leave the office.

function stopMusic() {
  if (!A.music) return;
  clearInterval(A.music.timer);
  A.music.out.gain.setTargetAtTime(0, A.ctx.currentTime, 0.2);
  A.music = null;
}

function startMusic(kind) {
  if (!A.ctx) return;
  stopMusic();
  const ctx = A.ctx;
  const out = ctx.createGain(); out.gain.value = 0.9;
  // A small speaker: no deep bass, no shine.
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = kind === "radio" ? 180 : 90;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = kind === "radio" ? 3200 : 5000;
  out.connect(hp).connect(lp).connect(A.master);
  // Crackle under both.
  const cr = ctx.createBufferSource(); cr.buffer = A.white; cr.loop = true;
  const crf = ctx.createBiquadFilter(); crf.type = "highpass"; crf.frequency.value = 5000;
  const crg = ctx.createGain(); crg.gain.value = kind === "radio" ? 0.03 : 0.015;
  cr.connect(crf).connect(crg).connect(out); cr.start();

  const bpm = kind === "radio" ? 84 : 66;
  const step = 60 / bpm / 2; // eighth notes
  let n = 0, next = ctx.currentTime + 0.1;
  // Trip hop for the radio: lazy kick and snare, a walking bass in A minor.
  const BASS = [55, 55, 65.4, 49, 43.7, 43.7, 49, 49];
  // Slow chords for the record: Am7, Fmaj7, Cmaj7, G.
  const CHORDS = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [130.8, 196, 246.9, 329.6], [196, 246.9, 293.7, 392]];
  const tick = () => {
    while (next < ctx.currentTime + 0.2) {
      const w = next - ctx.currentTime, s = n % 16;
      if (kind === "radio") {
        if (s === 0 || s === 5 || s === 10) tone({ f: 120, f2: 45, dur: 0.25, gain: 0.5, when: w, out });
        if (s === 4 || s === 12) noise({ f: 1800, q: 0.7, dur: 0.18, gain: 0.25, when: w, out });
        if (s % 2 === 0) noise({ type: "highpass", f: 7000, dur: 0.04, gain: 0.05, when: w + 0.02, out });
        if (s % 4 === 0) tone({ type: "triangle", f: BASS[(n / 4 | 0) % 8], dur: step * 3.5, gain: 0.25, when: w, out });
        if (s === 0 && (n / 16 | 0) % 2 === 1) [440, 523, 659].forEach((f) => tone({ f, dur: 2.4, gain: 0.03, when: w, attack: 0.3, out }));
      } else if (s % 8 === 0) {
        CHORDS[(n / 8 | 0) % 4].forEach((f, i) => { tone({ f, dur: 3.6, gain: 0.05, when: w + i * 0.05, attack: 0.02, out }); tone({ type: "triangle", f: f * 2, dur: 1.2, gain: 0.012, when: w + i * 0.05, out }); });
      }
      n++; next += step;
    }
  };
  A.music = { kind, room: A.pendingMix, out, timer: setInterval(tick, 50) };
  tick();
}

function setSound(on) {
  A.on = on;
  if (A.ctx) A.master.gain.setTargetAtTime(on ? 1 : 0, A.ctx.currentTime, 0.1);
}
