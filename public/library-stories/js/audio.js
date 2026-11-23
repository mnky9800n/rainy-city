// Sound. Rain and thunder are the city's own recordings; every effect and the
// music are made here in Web Audio, so the game ships no sound files.

let ctx = null, master = null, noiseBuf = null, rainEl = null, thunderEl = null, echo = null;
let muted = false, mood = 0, step = 0, nextT = 0, timer = 0;
const last = {};

export function audioStart() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  echo = ctx.createDelay(1); echo.delayTime.value = 0.43;
  const fb = ctx.createGain(); fb.gain.value = 0.4;
  echo.connect(fb).connect(echo); echo.connect(master);
  rainEl = new Audio("/rain.mp3"); rainEl.loop = true; rainEl.volume = 0.3; rainEl.play().catch(() => {});
  thunderEl = new Audio("/thunder.mp3"); thunderEl.volume = 0.45;
  nextT = ctx.currentTime + 0.5;
  timer = setInterval(music, 250);
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.7;
  if (rainEl) { if (m) rainEl.pause(); else rainEl.play().catch(() => {}); }
  if (thunderEl && m) thunderEl.pause();
}
export const isMuted = () => muted;
export function setMood(m) { mood = m; }

function tone(type, f0, f1, dur, vol, delay = 0, out = master) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, type, f0, f1, delay = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
}
const arp = (notes, gap, dur, vol, type = "triangle") => notes.forEach((f, i) => tone(type, f, f, dur, vol, i * gap));

const S = {
  jump: () => tone("square", 300, 520, 0.12, 0.09),
  jump2: () => { tone("square", 420, 760, 0.14, 0.09); tone("sine", 900, 1400, 0.1, 0.06); },
  dash: () => noise(0.14, 0.16, "bandpass", 1800, 500),
  swing: () => noise(0.1, 0.18, "bandpass", 900, 2600),
  hit: () => { tone("square", 220, 90, 0.08, 0.16); noise(0.06, 0.18, "highpass", 2000, 2000); },
  kill: () => { tone("sawtooth", 300, 40, 0.35, 0.16); noise(0.3, 0.18, "lowpass", 1200, 200); },
  hurt: () => tone("sawtooth", 400, 120, 0.25, 0.2),
  die: () => tone("sawtooth", 300, 50, 0.9, 0.25),
  missile: () => { tone("sawtooth", 900, 300, 0.18, 0.09); tone("sine", 1400, 700, 0.2, 0.09); },
  fizz: () => noise(0.08, 0.08, "highpass", 4000, 4000),
  cloak: () => { tone("sine", 200, 80, 0.6, 0.25); noise(0.5, 0.1, "lowpass", 600, 100); },
  land: () => noise(0.06, 0.1, "lowpass", 400, 200),
  warn: () => { tone("square", 660, 660, 0.06, 0.05); tone("square", 880, 880, 0.06, 0.05, 0.07); },
  bolt: () => tone("sawtooth", 500, 200, 0.2, 0.08),
  lash: () => noise(0.15, 0.22, "bandpass", 400, 1500),
  slam: () => { tone("sine", 120, 30, 0.5, 0.45); noise(0.4, 0.28, "lowpass", 500, 80); },
  fire: () => noise(0.5, 0.25, "bandpass", 700, 300),
  unlock: () => arp([523, 659, 784, 1046], 0.09, 0.25, 0.12),
  drink: () => { tone("sine", 400, 900, 0.25, 0.14); tone("sine", 600, 1200, 0.25, 0.1, 0.12); },
  coin: () => { tone("square", 988, 988, 0.06, 0.07); tone("square", 1319, 1319, 0.2, 0.07, 0.06); },
  item: () => arp([392, 523, 659, 784, 1046, 1319], 0.11, 0.5, 0.12),
  check: () => tone("sine", 660, 880, 0.3, 0.12),
  door: () => { noise(0.4, 0.2, "lowpass", 300, 100); tone("sine", 90, 60, 0.4, 0.2); },
  rewind: () => { tone("sawtooth", 200, 1600, 0.5, 0.1); tone("sine", 1600, 200, 0.5, 0.1); },
  click: () => tone("square", 500, 400, 0.05, 0.08),
  bossdie: () => { noise(3, 0.3, "lowpass", 2000, 60); tone("sawtooth", 200, 30, 3, 0.25); },
  thunder: () => { if (thunderEl) { thunderEl.currentTime = 0; thunderEl.play().catch(() => {}); } },
};

export function sfx(name) {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  if (now - (last[name] || 0) < 0.04) return;
  last[name] = now;
  S[name]();
}

// No tune. A low drone that swells and fades under the rain, a colder note
// drifting in over it now and then, and once in a long while something far
// off in the building. mood 1 is the roof, where a slow pulse joins it.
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
  while (nextT < ctx.currentTime + 0.3) {
    const d = nextT - ctx.currentTime, f = LOW[(Math.random() * LOW.length) | 0], len = gap * 2.2;
    // two sines a hair apart, so the drone beats slowly against itself
    pad("sine", f, len, 0.16, d); pad("sine", f * 2 + 0.35, len, 0.06, d); pad("triangle", f * 3 - 0.2, len, 0.012, d);
    if (Math.random() < 0.45) pad("sine", AIR[(Math.random() * AIR.length) | 0] * (Math.random() < 0.3 ? 2 : 1), gap * 1.4, 0.014, d + Math.random() * gap, echo);
    if (Math.random() < 0.15) { const at = d + Math.random() * gap; noise(1.8, 0.05, "lowpass", 180, 50, at); tone("sine", 62, 40, 1.6, 0.1, at); }
    if (mood) for (let k = 0; k < gap / 1.25; k++) tone("sine", 70, 38, 0.3, 0.2, d + k * 1.25);
    step++; nextT += gap;
  }
}
