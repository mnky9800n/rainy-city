// The puzzles. Each one takes over the screen with its own still view of the
// place it sits in, the way Myst does it. The views are the library's own
// renders from the library-stories walkthrough, with the cult's red laid over
// them until the puzzle comes right.

import { tr, getLang } from "./i18n.js";
import { sfx } from "./audio.js";

const W = 384, H = 216;
const imgs = {};
function image(src) {
  if (!imgs[src]) { const i = new Image(); i.src = src; imgs[src] = i; }
  return imgs[src];
}

const INK = "#f4e9c8", RED = "#ff3a2a", GRN = "#b8f04a", GOLD = "#e8c84a";

// A mark with n corners: a dot, a stroke, a triangle and so on. The cult
// replaced Lisa's numbers with these.
function glyph(g, cx, cy, r, n, col) {
  g.strokeStyle = g.fillStyle = col; g.lineWidth = 2;
  if (n === 1) { g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill(); return; }
  const pt = (i, m) => [cx + Math.cos(-Math.PI / 2 + i * 2 * Math.PI / m) * r, cy + Math.sin(-Math.PI / 2 + i * 2 * Math.PI / m) * r];
  const poly = (m, skip) => { g.beginPath(); for (let i = 0; i <= m; i++) { const p = pt(i * skip, m); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); };
  if (n === 2) { g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke(); }
  else if (n === 5) poly(5, 2);
  else if (n === 6) { for (const o of [0, 1]) { g.beginPath(); for (let i = 0; i <= 3; i++) { const p = pt(o + i * 2, 6); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); } }
  else poly(n, 1);
}

function moon(g, cx, cy, r, f) {
  g.fillStyle = "#141020"; g.beginPath(); g.arc(cx, cy, r + 1, 0, 7); g.fill();
  g.fillStyle = "#f0e8c0";
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.sqrt(r * r - dy * dy), x0 = w * (1 - 2 * f);
    if (f > 0) g.fillRect(Math.round(cx + x0), cy + dy, Math.max(0, Math.round(w - x0)), 1);
  }
}

const frame = (g, s, on, col = GRN) => { g.strokeStyle = on ? col : "rgba(0,0,0,0.6)"; g.lineWidth = on ? 2 : 1; g.strokeRect(s.x - 1.5, s.y - 1.5, s.w + 3, s.h + 3); };

export const PUZZLES = {
  catalog: {
    title: "The Card Catalog",
    intro: "Three drawers, three dials. The numbers on them are gone and the cult's marks are there instead.",
    done: "The drawers roll open. The seal on the hall door lets go.",
    bg: "/library-walkthrough/img/lobby_w.png",
    init: () => ({ v: [4, 6, 2] }),
    spots: (s) => [0, 1, 2].map((i) => ({ x: 112 + i * 56, y: 78, w: 48, h: 62, act: () => { s.v[i] = s.v[i] % 6 + 1; } })),
    won: (s) => s.v[0] === 1 && s.v[1] === 3 && s.v[2] === 3,
    draw(g, s, t, sp, sel) {
      sp.forEach((q, i) => {
        g.fillStyle = "#6a4426"; g.fillRect(q.x, q.y, q.w, q.h);
        g.fillStyle = "#8a5a30"; g.fillRect(q.x + 2, q.y + 2, q.w - 4, q.h - 4);
        g.fillStyle = "#1a0d08"; g.fillRect(q.x + 7, q.y + 7, q.w - 14, q.h - 24);
        glyph(g, q.x + q.w / 2, q.y + 26, 13, s.v[i], s.win ? GRN : RED);
        g.fillStyle = GOLD; g.fillRect(q.x + q.w / 2 - 7, q.y + q.h - 12, 14, 5);
        frame(g, q, i === sel);
      });
    },
  },

  moons: {
    title: "The Oak Bookcase",
    intro: "Six leather books at eye level, each with a moon on its spine. They have been shuffled. Pick two to swap them.",
    done: "The bookcase swings out on its hinges. There is a lamp on in the room behind it.",
    bg: "/library-walkthrough/img/bookcase.png",
    init: () => ({ v: [3, 0, 5, 1, 4, 2], pick: -1 }),
    spots: (s) => s.v.map((_, i) => ({ x: 87 + i * 36, y: 58, w: 30, h: 96, act: () => {
      if (s.pick < 0) s.pick = i;
      else { const a = s.v[s.pick]; s.v[s.pick] = s.v[i]; s.v[i] = a; s.pick = -1; }
    } })),
    won: (s) => s.v.every((v, i) => v === i),
    draw(g, s, t, sp, sel) {
      const cols = ["#3a2418", "#4a1a16", "#2a2a3a", "#3a3020", "#40201a", "#262a30"];
      sp.forEach((q, i) => {
        const up = s.pick === i ? -8 : 0;
        g.fillStyle = cols[s.v[i]]; g.fillRect(q.x, q.y + up, q.w, q.h);
        g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(q.x, q.y + up, 3, q.h);
        g.fillStyle = GOLD; g.fillRect(q.x + 4, q.y + up + 8, q.w - 8, 1); g.fillRect(q.x + 4, q.y + up + q.h - 10, q.w - 8, 1);
        moon(g, q.x + q.w / 2, q.y + up + 40, 9, s.v[i] / 5);
        frame(g, { x: q.x, y: q.y + up, w: q.w, h: q.h }, i === sel || i === s.pick, i === s.pick ? GOLD : GRN);
      });
    },
  },

  candles: {
    title: "The Five Candles",
    intro: "Your reading candles, set on a star someone has scratched into the table. Touch one and it turns, and so do the two it is joined to. Make all five burn green.",
    done: "Five green flames. The arena door grinds open, and something heavy on the other side has noticed.",
    bg: "/library-walkthrough/img/secret_n.png",
    init: () => ({ v: [1, 0, 0, 1, 0] }),
    pos: (i) => [192 + Math.cos(-Math.PI / 2 + i * Math.PI * 0.4) * 66, 112 + Math.sin(-Math.PI / 2 + i * Math.PI * 0.4) * 66],
    spots(s) {
      return s.v.map((_, i) => { const p = this.pos(i); return { x: p[0] - 11, y: p[1] - 18, w: 22, h: 34, act: () => { for (const k of [i, (i + 2) % 5, (i + 3) % 5]) s.v[k] ^= 1; } }; });
    },
    won: (s) => s.v.every((v) => v === 1),
    draw(g, s, t, sp, sel) {
      g.strokeStyle = "rgba(200,30,20,0.8)"; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 5; i++) { const p = this.pos(i * 2 % 5); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
      g.stroke();
      sp.forEach((q, i) => {
        const on = s.v[i], fl = Math.sin(t * 9 + i * 2) * 1.5;
        g.fillStyle = "#e8e0c8"; g.fillRect(q.x + 7, q.y + 14, 8, 18);
        g.fillStyle = on ? GRN : RED; g.beginPath(); g.ellipse(q.x + 11, q.y + 8, 4, 7 + fl, 0, 0, 7); g.fill();
        g.fillStyle = on ? "#f8ffc0" : "#ffd0a0"; g.beginPath(); g.ellipse(q.x + 11, q.y + 10, 2, 3, 0, 0, 7); g.fill();
        frame(g, q, i === sel);
      });
    },
  },

  rings: {
    title: "The Vault Wheel",
    intro: "Three rings, one mark on each. Turning one drags its neighbour. Bring all three marks to the top.",
    done: "The wheel spins free and the vault door drops into the floor.",
    bg: "/library-walkthrough/img/office_w.png",
    init: () => ({ v: [2, 5, 3] }),
    spots: (s) => [
      { x: 262, y: 66, w: 92, h: 22, label: "OUTER RING", act: () => { s.v[0] = (s.v[0] + 1) % 6; } },
      { x: 262, y: 98, w: 92, h: 22, label: "MIDDLE RING", act: () => { s.v[1] = (s.v[1] + 1) % 6; s.v[0] = (s.v[0] + 1) % 6; } },
      { x: 262, y: 130, w: 92, h: 22, label: "INNER RING", act: () => { s.v[2] = (s.v[2] + 1) % 6; s.v[1] = (s.v[1] + 5) % 6; } },
    ],
    won: (s) => s.v.every((v) => v === 0),
    draw(g, s, t, sp, sel) {
      const cx = 150, cy = 110;
      g.fillStyle = "#5a5a60"; g.beginPath(); g.arc(cx, cy, 84, 0, 7); g.fill();
      [72, 52, 32].forEach((r, i) => {
        g.fillStyle = i & 1 ? "#3c3c44" : "#2c2c34"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
        g.strokeStyle = "#0c0c10"; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
        for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * Math.PI / 3; g.fillStyle = "#6a6a72"; g.fillRect(cx + Math.cos(a) * (r - 4) - 1, cy + Math.sin(a) * (r - 4) - 1, 2, 2); }
        const a = -Math.PI / 2 + s.v[i] * Math.PI / 3;
        glyph(g, cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10), 6, 5, s.v[i] === 0 ? GRN : RED);
      });
      g.fillStyle = "#16161a"; g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill();
      g.fillStyle = GOLD; g.fillRect(cx - 1, cy - 92, 3, 8);
      g.font = getLang() === "ru" ? "10px PixelRu, monospace" : "8px ChicagoFLF, monospace"; g.textAlign = "center"; g.textBaseline = "middle";
      sp.forEach((q, i) => {
        g.fillStyle = "#2a2a30"; g.fillRect(q.x, q.y, q.w, q.h);
        g.fillStyle = INK; g.fillText(tr(q.label), q.x + q.w / 2, q.y + q.h / 2 + 1, q.w - 4);
        frame(g, q, i === sel);
      });
    },
  },
};

let cur = null;

// Opens a puzzle on the given 2D canvas. onClose(true) once it is solved,
// onClose(false) if the player backs out.
export function openPuzzle(id, canvas, onClose) {
  const def = PUZZLES[id], g = canvas.getContext("2d");
  const st = def.init();
  cur = { def, st, sel: 0, canvas, onClose, raf: 0, t0: performance.now() };
  const img = image(def.bg);
  const draw = (now) => {
    if (!cur) return;
    const t = (now - cur.t0) / 1000, sp = def.spots(st);
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#120608"; g.fillRect(0, 0, W, H);
    if (img.complete && img.naturalWidth) { const ih = img.naturalWidth * H / W; g.drawImage(img, 0, (img.naturalHeight - ih) / 2, img.naturalWidth, ih, 0, 0, W, H); }
    const k = st.win ? Math.min(1, (t - st.win) / 1.2) : 0;
    g.fillStyle = `rgba(${90 - 70 * k | 0},${k * 60 | 0},${10 + k * 10 | 0},${0.5 - 0.25 * k + Math.sin(t * 2) * 0.05})`;
    g.fillRect(0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 230);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.85)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    def.draw(g, st, t, sp, st.win ? -1 : cur.sel);
    if (st.win && t - st.win > 1.5) { const c = cur; close(); c.onClose(true); return; }
    cur.raf = requestAnimationFrame(draw);
  };
  cur.raf = requestAnimationFrame(draw);
}

function close() { if (cur) cancelAnimationFrame(cur.raf); cur = null; }

function act(i) {
  const { def, st } = cur;
  if (st.win) return;
  const sp = def.spots(st);
  if (!sp[i]) return;
  cur.sel = i; sp[i].act(); sfx("click");
  if (def.won(st)) { st.win = (performance.now() - cur.t0) / 1000; sfx("unlock"); }
}

// x and y are in the puzzle's own 384 by 216 pixels.
export function puzzleClick(x, y) {
  if (!cur) return;
  const sp = cur.def.spots(cur.st);
  for (let i = 0; i < sp.length; i++) { const q = sp[i]; if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) { act(i); return; } }
}

export function puzzleKey(code) {
  if (!cur) return;
  const n = cur.def.spots(cur.st).length;
  if (code === "ArrowRight" || code === "KeyD" || code === "ArrowDown" || code === "KeyS") cur.sel = (cur.sel + 1) % n;
  else if (code === "ArrowLeft" || code === "KeyA" || code === "ArrowUp" || code === "KeyW") cur.sel = (cur.sel + n - 1) % n;
  else if (code === "Enter" || code === "Space" || code === "KeyX" || code === "KeyE" || code === "KeyJ") act(cur.sel);
  else if (code === "Escape") { const c = cur; if (!c.st.win) { close(); c.onClose(false); } }
}
