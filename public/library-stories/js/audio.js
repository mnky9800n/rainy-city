// Sound. Rain and thunder are the city's own recordings; combat impacts,
// spells, and the atmospheric rainy midnight library score (reverb piano/celesta
// motifs and warm dark string/organ swells) are synthesized in Web Audio.

let ctx = null, master = null, musicBus = null, reverb = null, noiseBuf = null, rainEl = null, thunderEl = null, echo = null;
let muted = false, mood = 0, step = 0, nextT = 0, timer = 0;
const last = {};

// Synthesizes a lush 2.8-second dark stone-hall reverb impulse response (no audio file needed).
function makeHallIR(ac, dur = 2.8, decay = 2.6) {
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (ac.sampleRate * 0.015)));
      // Gentle one-pole lowpass so the hall tail sounds like warm stone & wood shelves, not bright hiss
      lp = lp * 0.72 + (Math.random() * 2 - 1) * 0.28;
      out[i] = lp * env;
    }
  }
  return buf;
}

export function audioStart() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.72; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  echo = ctx.createDelay(1); echo.delayTime.value = 0.43;
  const fb = ctx.createGain(); fb.gain.value = 0.36;
  const echoLP = ctx.createBiquadFilter(); echoLP.type = "lowpass"; echoLP.frequency.value = 2400;
  echo.connect(echoLP).connect(fb).connect(echo); echoLP.connect(master);

  // Warm atmospheric music bus: gentle lowpass + synthesized stone-hall Convolver reverb
  musicBus = ctx.createGain(); musicBus.gain.value = 0.92;
  const dry = ctx.createGain(); dry.gain.value = 0.42;
  const wet = ctx.createGain(); wet.gain.value = 0.78;
  reverb = ctx.createConvolver();
  reverb.buffer = makeHallIR(ctx, 2.8, 2.7);
  const hallLP = ctx.createBiquadFilter(); hallLP.type = "lowpass"; hallLP.frequency.value = 1850;
  musicBus.connect(dry).connect(master);
  musicBus.connect(reverb).connect(hallLP).connect(wet).connect(master);

  rainEl = new Audio("/rain.mp3"); rainEl.loop = true; rainEl.volume = 0.34; rainEl.play().catch(() => {});
  thunderEl = new Audio("/thunder.mp3"); thunderEl.volume = 0.42;
  nextT = ctx.currentTime + 0.6;
  timer = setInterval(music, 250);
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.72;
  if (!m && ctx && nextT < ctx.currentTime) nextT = ctx.currentTime + 0.1;
  if (rainEl) { if (m) rainEl.pause(); else rainEl.play().catch(() => {}); }
  if (thunderEl && m) thunderEl.pause();
}
export const isMuted = () => muted;
export function setMood(m) { mood = m; }

const jit = (f, p = 0.06) => f * (1 + (Math.random() - 0.5) * 2 * p);

function tone(type, f0, f1, dur, vol, delay = 0, out = master) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, type, f0, f1, delay = 0, q = 1, out = master) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur + 0.02);
}
function impact(sub0, sub1, nf, q, dur, vol) {
  tone("sine", jit(sub0), sub1, dur, vol);
  noise(dur * 0.7, vol * 0.85, "bandpass", jit(nf, 0.1), nf * 0.45, 0, q);
  noise(dur * 0.5, vol * 0.25, "bandpass", nf, nf * 0.5, 0.01, q, echo);
}
const arp = (notes, gap, dur, vol, type = "triangle") => notes.forEach((f, i) => tone(type, f, f, dur, vol, i * gap, echo));

const S = {
  jump: () => { tone("triangle", jit(240), 460, 0.11, 0.1); noise(0.05, 0.06, "highpass", 1200, 1800); },
  jump2: () => { tone("triangle", jit(360), 720, 0.13, 0.1); tone("sine", 840, 1320, 0.11, 0.06, 0, echo); },
  dash: () => { noise(0.16, 0.18, "bandpass", 2200, 480, 0, 1.4); tone("sine", 240, 110, 0.12, 0.08); },
  swing: () => { noise(0.1, 0.16, "bandpass", jit(1100), 2600, 0, 1.8); tone("triangle", jit(180), 95, 0.08, 0.07); },
  swing1: () => { noise(0.09, 0.17, "bandpass", jit(1150), 2500, 0, 1.8); tone("triangle", jit(190), 100, 0.07, 0.07); },
  swing2: () => { noise(0.1, 0.19, "bandpass", jit(1400), 3000, 0, 1.6); tone("triangle", jit(230), 120, 0.08, 0.08); },
  swing3: () => { noise(0.16, 0.24, "bandpass", jit(750), 2100, 0, 1.2); tone("sine", jit(170), 52, 0.16, 0.18); },
  swingAir: () => { noise(0.12, 0.2, "bandpass", jit(1600), 3400, 0, 2); tone("triangle", 300, 140, 0.09, 0.08); },
  hit: () => { impact(160, 58, 1850, 1.5, 0.11, 0.22); noise(0.04, 0.14, "highpass", 2800, 1900); },
  hitHeavy: () => { impact(135, 38, 1200, 1.1, 0.2, 0.34); noise(0.09, 0.2, "bandpass", 2600, 900, 0.01, 1.2); },
  shatter: () => {
    noise(0.24, 0.26, "highpass", 3400, 1600, 0, 1, echo);
    [1320, 1760, 2093, 2637].forEach((f, i) => tone("sine", jit(f, 0.08), f * 0.85, 0.22, 0.07, i * 0.025, echo));
    impact(120, 42, 1600, 1.2, 0.18, 0.24);
  },
  perfect: () => { tone("sine", 659, 659, 0.28, 0.14, 0, echo); tone("sine", 988, 988, 0.35, 0.12, 0.05, echo); noise(0.08, 0.1, "highpass", 3200, 4800); },
  kill: () => { impact(190, 36, 950, 0.9, 0.34, 0.26); tone("sawtooth", 210, 44, 0.32, 0.11); },
  hurt: () => { tone("sawtooth", 290, 95, 0.24, 0.2); impact(110, 48, 800, 1.2, 0.18, 0.22); },
  die: () => { tone("sawtooth", 240, 42, 0.9, 0.22); noise(0.7, 0.16, "lowpass", 600, 90); },
  missile: () => { tone("sawtooth", jit(840), 260, 0.18, 0.08); tone("sine", jit(1350), 620, 0.2, 0.09, 0, echo); },
  ray: () => { tone("sawtooth", 420, 110, 0.36, 0.13); tone("sine", 880, 220, 0.38, 0.11, 0, echo); noise(0.28, 0.2, "bandpass", 1500, 420, 0, 1.5); },
  storm: () => {
    noise(0.18, 0.25, "bandpass", 2800, 700, 0, 1.4, echo);
    tone("sawtooth", 920, 180, 0.16, 0.1); tone("sawtooth", 1240, 260, 0.18, 0.08, 0.05, echo);
    impact(110, 36, 1400, 1, 0.22, 0.24);
  },
  frost: () => {
    noise(0.45, 0.16, "highpass", 2600, 5200, 0, 1.2, echo);
    arp([880, 1175, 1568, 1760], 0.04, 0.32, 0.07, "sine");
  },
  fizz: () => noise(0.08, 0.08, "highpass", 4000, 4000),
  cloak: () => { tone("sine", 200, 78, 0.6, 0.22, 0, echo); noise(0.5, 0.11, "lowpass", 650, 110); },
  land: () => { noise(0.06, 0.11, "lowpass", 420, 180); tone("sine", 95, 45, 0.07, 0.09); },
  warn: () => { tone("triangle", 580, 620, 0.06, 0.06); tone("triangle", 820, 860, 0.07, 0.06, 0.07); },
  bolt: () => { tone("sawtooth", jit(480), 190, 0.2, 0.08); noise(0.1, 0.09, "bandpass", 1200, 500); },
  lash: () => noise(0.15, 0.22, "bandpass", 420, 1650, 0, 1.4),
  slam: () => { impact(125, 28, 520, 0.8, 0.48, 0.44); },
  fire: () => noise(0.48, 0.24, "bandpass", 720, 280),
  unlock: () => arp([523, 659, 784, 1046], 0.09, 0.26, 0.11),
  drink: () => { noise(0.07, 0.14, "highpass", 3600, 5200); tone("sine", 420, 920, 0.24, 0.13, 0.04); tone("sine", 640, 1260, 0.24, 0.09, 0.14); },
  coin: () => { tone("triangle", 988, 988, 0.07, 0.09); tone("triangle", 1319, 1319, 0.22, 0.09, 0.06, echo); },
  item: () => arp([392, 523, 659, 784, 1046, 1319], 0.11, 0.5, 0.11),
  check: () => { tone("sine", 587, 880, 0.3, 0.11, 0, echo); },
  save: () => { noise(0.04, 0.12, "bandpass", 1800, 1100); tone("triangle", 523, 784, 0.22, 0.1, 0.04, echo); },
  door: () => { noise(0.4, 0.2, "lowpass", 300, 100); tone("sine", 90, 55, 0.4, 0.2); },
  rewind: () => { tone("sawtooth", 200, 1600, 0.5, 0.09, 0, echo); tone("sine", 1600, 200, 0.5, 0.1); },
  click: () => tone("triangle", 520, 390, 0.045, 0.08),
  bossdie: () => { noise(3, 0.3, "lowpass", 2000, 60); tone("sawtooth", 200, 30, 3, 0.24); },
  thunder: () => { if (thunderEl) { thunderEl.currentTime = 0; thunderEl.play().catch(() => {}); } },
};

export function sfx(name) {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  if (now - (last[name] || 0) < 0.035) return;
  last[name] = now;
  if (S[name]) S[name]();
}

// Atmospheric rainy midnight gothic library score (Silent Hill / RE save-room vibe).
// Zero constant low hum: velvety filtered string/organ swells in D minor / D Dorian
// plus sparse echoing upright-piano / celesta phrases that leave room for the rain.
function warmVoice(f, dur, vol, delay, cut = 720, detune = 4) {
  const t = ctx.currentTime + delay;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass"; filt.frequency.setValueAtTime(cut * 0.55, t);
  filt.frequency.linearRampToValueAtTime(cut, t + dur * 0.42);
  filt.frequency.linearRampToValueAtTime(cut * 0.45, t + dur);
  filt.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(2.6, dur * 0.38));
  g.gain.setValueAtTime(vol * 0.85, t + dur * 0.65);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  filt.connect(g).connect(musicBus);
  for (const dt of [-detune, detune]) {
    const o = ctx.createOscillator();
    o.type = "triangle"; o.frequency.value = f; o.detune.value = dt;
    o.connect(filt); o.start(t); o.stop(t + dur + 0.08);
  }
}

// Soft upright-piano / celesta bell note sent into the stone-hall reverb + gentle delay.
function pianoNote(f, dur, vol, delay, bright = 1700) {
  const t = ctx.currentTime + delay;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.setValueAtTime(bright, t);
  filt.frequency.exponentialRampToValueAtTime(Math.max(260, bright * 0.28), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.018);
  g.gain.exponentialRampToValueAtTime(vol * 0.32, t + Math.min(0.65, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  filt.connect(g).connect(musicBus);
  if (echo) g.connect(echo);

  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
  o1.type = "triangle"; o1.frequency.value = f;
  o2.type = "sine"; o2.frequency.value = f * 2; g2.gain.value = 0.22;
  o1.connect(filt); o2.connect(g2).connect(filt);
  o1.start(t); o2.start(t); o1.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
}

// Melancholic D minor / D Dorian chord progressions (mid-register warmth, zero sub-bass hum!)
const CHORDS_CALM = [
  [146.83, 220.00, 261.63, 329.63], // Dm9 (D3 A3 C4 E4)
  [116.54, 174.61, 220.00, 293.66], // Bbmaj7 (Bb2 F3 A3 D4)
  [130.81, 196.00, 246.94, 293.66], // C6/9 / G/C airy lift (C3 G3 B3 D4)
  [110.00, 164.81, 220.00, 261.63], // Am7 (A2 E3 A3 C4)
  [146.83, 174.61, 220.00, 329.63], // Dm9 warm
  [123.47, 174.61, 220.00, 293.66], // Bm7b5 / Dorian color
  [116.54, 174.61, 233.08, 293.66], // Bb (Bb2 F3 Bb3 D4)
  [110.00, 164.81, 207.65, 293.66], // A7sus / eerie gothic resolve
];
const MOTIFS_CALM = [
  [[587.33, 0.0], [523.25, 1.35], [440.00, 2.75], [349.23, 4.4]],
  [[659.25, 0.4], [587.33, 1.9], [440.00, 3.6]],
  [[440.00, 0.2], [523.25, 1.4], [587.33, 2.8], [659.25, 4.5], [523.25, 6.0]],
  [[349.23, 0.5], [440.00, 2.1], [392.00, 3.9], [329.63, 5.4]],
  [[698.46, 0.6], [659.25, 2.2], [587.33, 4.1]],
  [], // intentional breathing space so the rain carries the room
];
const CHORDS_BOSS = [
  [146.83, 220.00, 261.63, 311.13], // Dm(b9) tension
  [155.56, 233.08, 293.66, 349.23], // Ebmaj7 dark Phrygian
  [130.81, 196.00, 233.08, 311.13], // Cm7
  [110.00, 164.81, 220.00, 277.18], // A7 ominous
];
const MOTIFS_BOSS = [
  [[587.33, 0.0], [622.25, 0.9], [587.33, 1.8], [440.00, 2.9]],
  [[466.16, 0.3], [440.00, 1.2], [349.23, 2.4], [329.63, 3.5]],
];

function music() {
  if (!ctx || muted || !musicBus) return;
  const bar = mood ? 4.8 : 7.8;
  if (nextT < ctx.currentTime - 0.5) nextT = ctx.currentTime + 0.08;
  while (nextT < ctx.currentTime + 0.35) {
    const d = Math.max(0.02, nextT - ctx.currentTime);
    const chords = mood ? CHORDS_BOSS : CHORDS_CALM;
    const chord = chords[step % chords.length];
    const len = bar * 1.38;

    // Velvety string/organ swell (gentle mid-warmth, never a muddy low-frequency hum)
    chord.forEach((f, idx) => {
      const vol = (idx === 0 ? 0.032 : 0.022) * (mood ? 1.15 : 1.0);
      warmVoice(f, len, vol, d + idx * 0.14, mood ? 900 : 680, idx === 0 ? 2.5 : 5.5);
    });

    // Sparse haunting echoing piano / celesta motif
    const motifs = mood ? MOTIFS_BOSS : MOTIFS_CALM;
    const motif = motifs[(step + ((Math.random() * 2) | 0)) % motifs.length];
    for (const [nf, off] of motif) {
      if (off < bar - 0.5) {
        pianoNote(nf, mood ? 2.4 : 3.6, mood ? 0.038 : 0.034, d + off, mood ? 1950 : 1550);
      }
    }

    // Occasional distant echoing wind-draft / high library chime
    if (!mood && Math.random() < 0.28) {
      const at = d + 1.5 + Math.random() * (bar - 2.5);
      noise(2.4, 0.018, "bandpass", 520, 260, at, 1.6, musicBus);
    }
    if (mood) {
      // Subtle muffled dark timpani pulse during boss tension
      for (let k = 0; k < 4; k++) {
        const pt = d + k * (bar / 4);
        tone("sine", 92, 54, 0.22, k === 0 ? 0.085 : 0.048, pt, musicBus);
      }
    }
    step++; nextT += bar;
  }
}
