// Sound. Rain and thunder are the city's own recordings; combat impacts,
// spells, and the ambient drone are layered in Web Audio with zero audio files.

let ctx = null, master = null, noiseBuf = null, rainEl = null, thunderEl = null, echo = null;
let muted = false, mood = 0, step = 0, nextT = 0, timer = 0;
const last = {};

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
  const fb = ctx.createGain(); fb.gain.value = 0.38;
  echo.connect(fb).connect(echo); echo.connect(master);
  rainEl = new Audio("/rain.mp3"); rainEl.loop = true; rainEl.volume = 0.3; rainEl.play().catch(() => {});
  thunderEl = new Audio("/thunder.mp3"); thunderEl.volume = 0.45;
  nextT = ctx.currentTime + 0.5;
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

function pad(type, f, dur, vol, delay, out = master) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.45); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
}
const LOW = [36.71, 36.71, 38.89, 32.7], AIR = [293.66, 311.13, 349.23, 440, 466.16];
function music() {
  if (!ctx || muted) return;
  const gap = mood ? 5 : 7;
  if (nextT < ctx.currentTime - 0.5) nextT = ctx.currentTime + 0.05;
  while (nextT < ctx.currentTime + 0.3) {
    const d = nextT - ctx.currentTime, f = LOW[(Math.random() * LOW.length) | 0], len = gap * 2.2;
    pad("sine", f, len, 0.16, d); pad("sine", f * 2 + 0.35, len, 0.06, d); pad("triangle", f * 3 - 0.2, len, 0.012, d);
    if (Math.random() < 0.45) pad("sine", AIR[(Math.random() * AIR.length) | 0] * (Math.random() < 0.3 ? 2 : 1), gap * 1.4, 0.014, d + Math.random() * gap, echo);
    if (Math.random() < 0.15) { const at = d + Math.random() * gap; noise(1.8, 0.05, "lowpass", 180, 50, at); tone("sine", 62, 40, 1.6, 0.1, at); }
    if (mood) for (let k = 0; k < gap / 1.25; k++) tone("sine", 70, 38, 0.3, 0.2, d + k * 1.25);
    step++; nextT += gap;
  }
}
