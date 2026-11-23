// Rendering. One low resolution canvas, one texture atlas painted at load, and
// one small shader that does the PlayStation tricks: vertices snapped to the
// pixel grid, lighting worked out per vertex, textures mapped without
// perspective correction, and the colour crushed to 15 bits with a dither.

import * as THREE from "../vendor/three.module.min.js";
export { THREE };

export const RW = 384, RH = 216;
const CELL = 32, ATLAS = 512, MAXL = 6;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- atlas

// [cellX, cellY, widthInCells, heightInCells]
export const T = {
  white: [0, 0], stone: [1, 0], wood: [2, 0], panel: [3, 0], booksA: [4, 0], booksB: [5, 0],
  booksEvil: [6, 0], carpet: [7, 0], wall: [8, 0], plaid: [9, 0], face: [10, 0], hair: [11, 0],
  knit: [12, 0], torso: [13, 0], cloth: [14, 0], demon: [15, 0],
  can: [0, 1], roof: [1, 1], flesh: [2, 1], eye: [3, 1], glow: [4, 1], hex: [5, 1],
  paper: [6, 1], flame: [7, 1], robe: [8, 1], tower: [9, 1], gold: [10, 1], bone: [11, 1],
  cover: [12, 1], star: [13, 1],
  window: [0, 14, 2, 2], sigil: [2, 14, 2, 2], meph: [4, 14, 2, 2],
};

function paintAtlas(g) {
  const paint = (cell, seed, fn) => {
    const w = (cell[2] || 1) * CELL, h = (cell[3] || 1) * CELL;
    g.save();
    g.translate(cell[0] * CELL, cell[1] * CELL);
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    fn(rng(seed), w, h);
    g.restore();
  };
  const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const rgb = (r, gg, b) => `rgb(${r | 0},${gg | 0},${b | 0})`;
  const speck = (r, w, h, base, amt) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = (r() - 0.5) * amt;
      px(x, y, rgb(base[0] + v, base[1] + v, base[2] + v));
    }
  };
  const books = (r, w, h, palette, eyes) => {
    px(0, 0, "#1c120c", w, h);
    for (let s = 0; s < 2; s++) {
      const base = s * 16 + 14;
      px(0, base, "#5a3a22", w, 2);
      for (let x = 0; x < w;) {
        const bw = 2 + (r() * 3 | 0), bh = 9 + (r() * 5 | 0);
        const c = palette[r() * palette.length | 0];
        px(x, base - bh, c, bw, bh);
        px(x, base - bh, "rgba(255,255,255,0.18)", 1, bh);
        if (r() < 0.4) px(x, base - bh + 2, "rgba(255,230,150,0.5)", bw, 1);
        if (eyes && r() < 0.18) { px(x, base - 6, "#ffe14a", bw, 1); px(x + (bw >> 1), base - 6, "#000"); }
        x += bw;
      }
    }
  };

  paint(T.white, 1, (r, w, h) => px(0, 0, "#fff", w, h));

  paint(T.stone, 2, (r, w, h) => {
    speck(r, w, h, [78, 78, 100], 24);
    for (let y = 0; y < h; y += 8) {
      px(0, y, "rgba(8,8,20,0.75)", w, 1);
      for (let x = (y & 8 ? 0 : 8); x < w; x += 16) px(x, y, "rgba(8,8,20,0.75)", 1, 8);
    }
  });
  paint(T.wood, 3, (r, w, h) => {
    speck(r, w, h, [112, 70, 40], 16);
    for (let y = 7; y < h; y += 8) px(0, y, "rgba(30,14,6,0.7)", w, 1);
    for (let i = 0; i < 14; i++) px(r() * w | 0, r() * h | 0, "rgba(40,20,8,0.45)", 3 + r() * 6 | 0, 1);
  });
  paint(T.panel, 4, (r, w, h) => {
    speck(r, w, h, [92, 56, 34], 12);
    for (let x = 7; x < w; x += 8) { px(x, 0, "rgba(24,10,4,0.75)", 1, h); px(x + 1, 0, "rgba(255,200,140,0.12)", 1, h); }
  });
  const calm = ["#3c5a8c", "#6b4a2e", "#8a6a3a", "#2e4a44", "#7a3a34", "#b09a6a", "#4a4a78", "#2c3e66"];
  paint(T.booksA, 5, (r, w, h) => books(r, w, h, calm, false));
  paint(T.booksB, 6, (r, w, h) => books(r, w, h, calm, false));
  paint(T.booksEvil, 7, (r, w, h) => books(r, w, h, ["#5a0a0e", "#16090a", "#8a1414", "#2a0608", "#3a3a3a", "#0a0a0a"], true));
  paint(T.carpet, 8, (r, w, h) => speck(r, w, h, [48, 56, 96], 30));
  paint(T.wall, 9, (r, w, h) => {
    speck(r, w, h, [62, 54, 96], 8);
    for (let x = 3; x < w; x += 8) px(x, 0, "rgba(20,14,50,0.45)", 2, h);
    for (let y = 4; y < h; y += 16) for (let x = 7; x < w; x += 16) { px(x, y, "rgba(190,170,255,0.3)", 2, 2); px(x + 8, y + 8, "rgba(190,170,255,0.3)", 2, 2); }
  });
  paint(T.plaid, 10, (r, w, h) => {
    speck(r, w, h, [66, 84, 176], 10);
    for (let i = 4; i < w; i += 16) { px(i, 0, "rgba(140,80,200,0.55)", 5, h); px(0, i, "rgba(140,80,200,0.55)", w, 5); }
    for (let i = 13; i < w; i += 16) { px(i, 0, "rgba(220,200,255,0.6)", 1, h); px(0, i, "rgba(220,200,255,0.6)", w, 1); }
    for (let i = 1; i < w; i += 16) { px(i, 0, "rgba(20,20,70,0.5)", 1, h); px(0, i, "rgba(20,20,70,0.5)", w, 1); }
  });
  // Stand-in face; the photo crop is painted over it once it has loaded.
  paint(T.face, 11, (r, w, h) => {
    px(0, 0, "#ecc8b4", w, h);
    px(0, 0, "#c878c0", w, 7); px(0, 7, "#c878c0", 5, 20); px(27, 7, "#c878c0", 5, 20);
    px(9, 15, "#2a1c30", 4, 3); px(19, 15, "#2a1c30", 4, 3);
    px(10, 16, "#7aa0d8", 2, 1); px(20, 16, "#7aa0d8", 2, 1);
    px(8, 20, "rgba(230,120,140,0.5)", 4, 2); px(20, 20, "rgba(230,120,140,0.5)", 4, 2);
    px(13, 25, "#b8485a", 6, 2);
  });
  paint(T.hair, 12, (r, w, h) => {
    speck(r, w, h, [196, 110, 188], 18);
    for (let x = 0; x < w; x += 3) for (let y = 0; y < h; y++) {
      if (((y >> 2) + x) & 1) px(x + (Math.sin(y * 0.6 + x) > 0 ? 1 : 0), y, "rgba(110,50,140,0.45)");
    }
    for (let i = 0; i < 20; i++) px(r() * w | 0, r() * h | 0, "rgba(255,200,240,0.5)", 1, 3);
  });
  paint(T.knit, 13, (r, w, h) => {
    speck(r, w, h, [120, 82, 190], 12);
    for (let x = 0; x < w; x += 4) px(x, 0, "rgba(50,24,100,0.5)", 1, h);
    for (let y = 0; y < h; y += 2) for (let x = 2; x < w; x += 4) px(x, y, "rgba(200,170,255,0.25)");
  });
  paint(T.torso, 14, (r, w, h) => {
    speck(r, w, h, [120, 82, 190], 12);
    for (let x = 0; x < w; x += 4) px(x, 0, "rgba(50,24,100,0.5)", 1, h);
    px(10, 0, "#ecebf6", 12, h); px(10, 0, "rgba(40,30,90,0.5)", 1, h); px(21, 0, "rgba(40,30,90,0.5)", 1, h);
    for (let y = 5; y < h; y += 7) px(15, y, "#9a9ac0", 2, 2);
    px(11, 0, "#d8d6ea", 10, 3);
  });
  paint(T.cloth, 15, (r, w, h) => {
    speck(r, w, h, [205, 205, 205], 16);
    for (let x = 0; x < w; x++) {
      const s = Math.sin(x * 0.8) * 0.5 + 0.5;
      px(x, 0, `rgba(0,0,0,${(0.42 * s).toFixed(2)})`, 1, h);
    }
  });
  paint(T.demon, 16, (r, w, h) => {
    speck(r, w, h, [168, 30, 24], 46);
    for (let i = 0; i < 9; i++) {
      let x = r() * w | 0, y = r() * h | 0;
      for (let k = 0; k < 9; k++) { px(x, y, "rgba(20,0,0,0.75)"); x += r() < 0.5 ? 1 : 0; y += r() < 0.6 ? 1 : -1; }
    }
  });
  paint(T.can, 17, (r, w, h) => {
    px(0, 0, "#f1f2f4", w, h);
    px(0, 0, "#9aa0aa", w, 3); px(0, h - 3, "#9aa0aa", w, 3);
    for (let k = 0; k < 3; k++) for (let y = 7; y < 25; y++) {
      const x = 9 + k * 6 + Math.round(Math.sin(y * 0.5 + k) * 1.2);
      px(x, y, y > 20 ? "#bfe6d2" : "#8fd8c0", 2, 1);
    }
  });
  paint(T.roof, 18, (r, w, h) => {
    speck(r, w, h, [52, 58, 76], 14);
    px(0, 0, "rgba(10,10,24,0.7)", w, 1); px(0, 0, "rgba(10,10,24,0.7)", 1, h);
    px(1, 1, "rgba(160,180,255,0.14)", w, 1);
  });
  paint(T.flesh, 19, (r, w, h) => {
    speck(r, w, h, [44, 96, 66], 44);
    for (let i = 0; i < 12; i++) { const x = r() * w | 0, y = r() * h | 0; px(x, y, "rgba(8,24,14,0.8)", 3, 3); px(x + 1, y + 1, "rgba(150,230,120,0.5)"); }
  });
  paint(T.eye, 20, (r, w, h) => {
    px(0, 0, "#12060a", w, h);
    const cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x - cx + 0.5) / 14, dy = (y - cy + 0.5) / 9, d = dx * dx + dy * dy;
      if (d < 1) px(x, y, d < 0.3 ? "#ffd21e" : d < 0.75 ? "#e8a81a" : "#7a2a0a");
    }
    px(cx - 1, cy - 8, "#060203", 3, 16);
    px(cx - 6, cy - 5, "rgba(255,255,255,0.8)", 2, 2);
  });
  paint(T.glow, 21, (r, w, h) => {
    px(0, 0, "#000", w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - w / 2 + 0.5, y - h / 2 + 0.5) / (w / 2);
      const v = Math.max(0, 1 - d); const c = v * v * 255 | 0;
      px(x, y, rgb(c, c, c));
    }
  });
  // Grey, so the same cell can be tinted red for the cult's seals and green
  // for Lisa's magic.
  paint(T.hex, 22, (r, w, h) => {
    px(0, 0, "#0a0a0a", w, h);
    for (let y = 0; y < h; y += 8) for (let x = (y & 8 ? 4 : 0); x < w; x += 8) {
      px(x, y, "#8a8a8a", 5, 1); px(x, y, "#8a8a8a", 1, 5);
      if (r() < 0.5) px(x + 2, y + 2, "#ffffff", 2, 2); else px(x + 2, y + 3, "#cccccc", 3, 1);
    }
  });
  paint(T.paper, 23, (r, w, h) => {
    speck(r, w, h, [236, 228, 200], 8);
    for (let y = 6; y < h - 3; y += 4) px(4, y, "rgba(60,60,110,0.6)", 18 + (r() * 7 | 0), 1);
  });
  paint(T.flame, 24, (r, w, h) => {
    px(0, 0, "#000", w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = y / h, half = 2 + 12 * Math.pow(t, 1.4) * (t < 0.85 ? 1 : (1 - t) / 0.15 * 0.6 + 0.4);
      const d = Math.abs(x - w / 2 + 0.5) / half;
      if (d < 1) { const v = (1 - d) * (0.4 + 0.6 * t); px(x, y, rgb(255 * Math.min(1, v * 1.6), 235 * v * v, 120 * v * v * v)); }
    }
  });
  paint(T.robe, 25, (r, w, h) => {
    speck(r, w, h, [205, 205, 205], 16);
    for (let x = 0; x < w; x++) px(x, 0, `rgba(0,0,0,${(0.4 * (Math.sin(x * 0.8) * 0.5 + 0.5)).toFixed(2)})`, 1, h);
    // An inverted star on the chest, so the robes read as the cult's.
    const pts = []; for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * Math.PI * 0.8; pts.push([16 + Math.cos(a) * 7, 12 + Math.sin(a) * 7]); }
    g.strokeStyle = "#000"; g.lineWidth = 1.3; g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke();
  });
  paint(T.tower, 26, (r, w, h) => {
    px(0, 0, "#0c0e1c", w, h);
    for (let y = 2; y < h; y += 4) for (let x = 2; x < w; x += 4) if (r() < 0.3) px(x, y, r() < 0.8 ? "#d8b85a" : "#8ab0e8", 2, 2);
  });
  paint(T.gold, 27, (r, w, h) => { speck(r, w, h, [236, 196, 70], 30); px(0, 0, "rgba(255,255,220,0.5)", w, 3); px(3, 6, "rgba(120,70,10,0.6)", w - 6, 1); px(3, h - 7, "rgba(120,70,10,0.6)", w - 6, 1); });
  paint(T.bone, 28, (r, w, h) => {
    speck(r, w, h, [214, 206, 180], 14);
    px(6, 11, "#0a0406", 7, 7); px(19, 11, "#0a0406", 7, 7); px(8, 13, "#ff2a1a", 3, 3); px(21, 13, "#ff2a1a", 3, 3);
    px(14, 20, "#0a0406", 4, 3); for (let x = 8; x < 24; x += 3) px(x, 26, "#0a0406", 1, 4);
  });
  paint(T.cover, 29, (r, w, h) => {
    speck(r, w, h, [70, 110, 60], 16);
    px(0, 0, "rgba(10,30,10,0.7)", 3, h); px(5, 4, "#e8e04a", w - 9, 1); px(5, h - 5, "#e8e04a", w - 9, 1);
    px(13, 11, "#e8e04a", 7, 9); px(15, 13, "#2a5a22", 3, 5);
  });
  paint(T.star, 30, (r, w, h) => { px(0, 0, "#fff", w, h); for (let i = 0; i < 16; i++) px(r() * w | 0, r() * h | 0, r() < 0.5 ? "#b8a8ff" : "#6a5acc", 1, 1); });

  paint(T.window, 40, (r, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0a0c22"); sky.addColorStop(0.6, "#1c1c48"); sky.addColorStop(1, "#3a2858");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let x = 2; x < w - 2;) {
      const bw = 4 + (r() * 7 | 0), bh = 10 + (r() * 26 | 0);
      px(x, h - bh, "#070812", bw, bh);
      for (let yy = h - bh + 2; yy < h - 2; yy += 3) for (let xx = x + 1; xx < x + bw - 1; xx += 2) if (r() < 0.3) px(xx, yy, "#d8b85a");
      x += bw + (r() * 2 | 0);
    }
    px(46, 8, "#c8c8d0", 1, 30); px(44, 20, "#c8c8d0", 5, 1); px(45, 6, "#ff2a1a", 3, 3);
    g.fillStyle = "#1a0f0a";
    g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    g.fillRect(w / 2 - 1, 0, 2, h); g.fillRect(0, h / 3 | 0, w, 1); g.fillRect(0, (h * 2 / 3) | 0, w, 1);
  });
  paint(T.sigil, 41, (r, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#fff"; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h / 2, 27, 0, 7); g.stroke();
    g.beginPath();
    for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 + i * Math.PI * 0.8; const x = w / 2 + Math.cos(a) * 26, y = h / 2 + Math.sin(a) * 26; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  });
  paint(T.meph, 42, (r, w, h) => {
    speck(r, w, h, [120, 14, 16], 30);
    px(0, 0, "rgba(0,0,0,0.5)", w, 10);
    for (let k = 0; k < 2; k++) {
      const ex = k ? 38 : 12;
      px(ex, 22, "#060203", 14, 8); px(ex + 2, 24, "#ffe14a", 10, 4); px(ex + 6, 23, "#060203", 2, 6);
      px(ex - 1 + k * 2, 18, "#060203", 14, 2);
    }
    px(29, 30, "#3a0406", 6, 10); px(28, 40, "#060203", 3, 2); px(33, 40, "#060203", 3, 2);
    px(14, 46, "#060203", 36, 8);
    for (let x = 15; x < 49; x += 4) { px(x, 46, "#f0e8c8", 3, 3); px(x + 2, 51, "#f0e8c8", 3, 3); }
    px(26, 56, "#060203", 12, 8);
  });
}

export let atlasTex, rainTex, atlasCanvas;

export function initTextures() {
  atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = atlasCanvas.height = ATLAS;
  const g = atlasCanvas.getContext("2d");
  paintAtlas(g);
  atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.magFilter = atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.generateMipmaps = false;
  shared.uMap.value = atlasTex;

  // Lisa's face comes from her picture in the library. If it fails to load
  // the painted stand-in stays.
  const img = new Image();
  img.onload = () => { g.filter = "brightness(1.45) saturate(1.15)"; g.drawImage(img, T.face[0] * CELL, T.face[1] * CELL, CELL, CELL); g.filter = "none"; atlasTex.needsUpdate = true; };
  img.src = "img/lisa_face.png";

  const rc = document.createElement("canvas");
  rc.width = rc.height = 64;
  const rg = rc.getContext("2d"), r = rng(77);
  rg.fillStyle = "#000"; rg.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 46; i++) {
    const x = r() * 64 | 0, y = r() * 64 | 0, len = 5 + r() * 12 | 0, v = 60 + r() * 110 | 0;
    rg.fillStyle = `rgb(${v * 0.7 | 0},${v * 0.85 | 0},${v})`;
    rg.fillRect(x, y, 1, len); if (y + len > 64) rg.fillRect(x, 0, 1, y + len - 64);
  }
  rainTex = new THREE.CanvasTexture(rc);
  rainTex.magFilter = rainTex.minFilter = THREE.NearestFilter;
  rainTex.generateMipmaps = false;
  rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping;
}

// ---------------------------------------------------------------- shader

const v3s = (n) => Array.from({ length: n }, () => new THREE.Vector3());

// Uniforms every material points at, so one write updates them all.
export const shared = {
  uMap: { value: null },
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(RW, RH) },
  uAmb: { value: new THREE.Color(0.3, 0.3, 0.4) },
  uFogCol: { value: new THREE.Color(0.02, 0.02, 0.06) },
  uFog: { value: new THREE.Vector2(14, 40) },
  uFlash: { value: 0 },
  uLPos: { value: v3s(MAXL) },
  uLCol: { value: v3s(MAXL) },
  uLRad: { value: new Array(MAXL).fill(1) },
};

const VERT = `
uniform vec2 uRes; uniform vec3 uAmb; uniform vec2 uFog; uniform float uFlash; uniform float uTime;
uniform vec3 uLPos[${MAXL}]; uniform vec3 uLCol[${MAXL}]; uniform float uLRad[${MAXL}];
uniform vec3 uTint; uniform vec2 uScroll; uniform vec3 uFall;
attribute vec4 col;
varying vec3 vCol; varying vec3 vUvw; varying float vFog;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
#ifdef FALL
  wp.y = mod(wp.y - uTime * uFall.x, uFall.y);
  wp.x += wp.y * uFall.z;
#endif
#ifdef UNLIT
  vCol = col.rgb * uTint;
#else
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vec3 l = uAmb + uFlash * vec3(0.5, 0.55, 0.8) + vec3(0.10, 0.10, 0.14) * max(n.y, 0.0) + vec3(0.08, 0.07, 0.10) * max(n.z, 0.0);
  for (int i = 0; i < ${MAXL}; i++) {
    vec3 d = uLPos[i] - wp.xyz;
    float dist = length(d);
    float a = max(0.0, 1.0 - dist / uLRad[i]);
    l += uLCol[i] * a * a * (0.3 + 0.7 * max(dot(n, d / max(dist, 0.001)), 0.0));
  }
  vCol = col.rgb * mix(l, vec3(1.0), col.a) * uTint;
#endif
  vec4 p = projectionMatrix * viewMatrix * wp;
  p.xy = floor(p.xy / p.w * uRes * 0.5 + 0.5) / (uRes * 0.5) * p.w;
  vUvw = vec3((uv + uScroll * uTime) * p.w, p.w);
  vFog = clamp((p.w - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  gl_Position = p;
}`;

const FRAG = `
uniform sampler2D uMap; uniform vec3 uFogCol; uniform vec3 uAdd;
varying vec3 vCol; varying vec3 vUvw; varying float vFog;
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
void main() {
  vec4 t = texture2D(uMap, vUvw.xy / vUvw.z);
#ifdef UNLIT
  gl_FragColor = vec4(t.rgb * vCol * (1.0 - vFog), 1.0);
#else
  if (t.a < 0.5) discard;
  vec3 c = mix(t.rgb * vCol + uAdd, uFogCol, vFog);
  c = floor(c * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0;
  gl_FragColor = vec4(c, 1.0);
#endif
}`;

// opts: unlit (additive glow), double, fall (rain volume), map, scroll
export function makeMat(o = {}) {
  const defines = {};
  if (o.unlit) defines.UNLIT = 1;
  if (o.fall) defines.FALL = 1;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uMap: o.map ? { value: o.map } : shared.uMap,
      uTint: { value: new THREE.Color(1, 1, 1) },
      uAdd: { value: new THREE.Color(0, 0, 0) },
      uScroll: { value: new THREE.Vector2(o.scroll ? o.scroll[0] : 0, o.scroll ? o.scroll[1] : 0) },
      uFall: { value: new THREE.Vector3(o.fall ? o.fall[0] : 0, o.fall ? o.fall[1] : 1, o.fall ? o.fall[2] : 0) },
    },
    vertexShader: VERT, fragmentShader: FRAG, defines,
    side: o.double || o.unlit ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (o.unlit) { m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; }
  return m;
}

// The two materials nearly everything shares.
export let LIT, GLOW;
export function initMaterials() { LIT = makeMat(); GLOW = makeMat({ unlit: true }); }

// ---------------------------------------------------------------- geometry

export const WHITE = [1, 1, 1];

function uvRect(cell, out) {
  const w = (cell[2] || 1) * CELL, h = (cell[3] || 1) * CELL, x = cell[0] * CELL, y = cell[1] * CELL;
  out[0] = (x + 0.5) / ATLAS; out[1] = (x + w - 0.5) / ATLAS;
  out[2] = 1 - (y + h - 0.5) / ATLAS; out[3] = 1 - (y + 0.5) / ATLAS;
  return out;
}
const UVR = [0, 0, 0, 0];

// Collects quads and boxes into one BufferGeometry.
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }

  // a bottom-left, b bottom-right, c top-right, d top-left, seen from the front.
  // uv, when given, is [u0, u1, v0, v1] and replaces the atlas cell.
  quad(a, b, c, d, cell = T.white, col = WHITE, emi = 0, uv = null) {
    const base = this.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const r = uv || uvRect(cell, UVR);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    this.u.push(r[0], r[2], r[1], r[2], r[1], r[3], r[0], r[3]);
    for (let k = 0; k < 4; k++) { this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2], emi); }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  // o: cell, front/top/side cells, col, emi, taper (top scaled about the
  // centre), skip (letters from "fbrltd" for faces to leave out)
  box(x0, y0, z0, x1, y1, z1, o = {}) {
    const cell = o.cell || T.white, col = o.col || WHITE, emi = o.emi || 0, skip = o.skip || "";
    const t = o.taper === undefined ? 1 : o.taper;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const X0 = cx + (x0 - cx) * t, X1 = cx + (x1 - cx) * t, Z0 = cz + (z0 - cz) * t, Z1 = cz + (z1 - cz) * t;
    const side = o.side || cell;
    if (!skip.includes("f")) this.quad([x0, y0, z1], [x1, y0, z1], [X1, y1, Z1], [X0, y1, Z1], o.front || cell, col, emi);
    if (!skip.includes("b")) this.quad([x1, y0, z0], [x0, y0, z0], [X0, y1, Z0], [X1, y1, Z0], o.back || side, col, emi);
    if (!skip.includes("r")) this.quad([x1, y0, z1], [x1, y0, z0], [X1, y1, Z0], [X1, y1, Z1], side, col, emi);
    if (!skip.includes("l")) this.quad([x0, y0, z0], [x0, y0, z1], [X0, y1, Z1], [X0, y1, Z0], side, col, emi);
    if (!skip.includes("t") && t > 0) this.quad([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0], o.top || side, col, emi);
    if (!skip.includes("d")) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], o.top || side, col, emi);
    return this;
  }

  // A flat card facing the camera, centred on x and standing on y.
  card(x, y, z, w, h, cell, col = WHITE, emi = 1) {
    return this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], cell, col, emi);
  }

  get empty() { return this.i.length === 0; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute("col", new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

export function mesh(mat, fn, parent, x = 0, y = 0, z = 0) {
  const g = new Geo(); fn(g);
  const m = new THREE.Mesh(g.build(), mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

// ---------------------------------------------------------------- particles

// A fixed pool of glowing squares in one mesh. Nothing is allocated after
// start; a dead particle is a zero-size quad.
export class Particles {
  constructor(n = 220) {
    this.n = n; this.next = 0;
    this.d = new Float32Array(n * 8); // x y vx vy life maxLife size grav
    this.z = new Float32Array(n);
    const g = new Geo();
    for (let i = 0; i < n; i++) g.quad([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], T.glow, WHITE, 1);
    this.geo = g.build();
    this.pos = this.geo.attributes.position; this.col = this.geo.attributes.col;
    this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    this.rgb = new Float32Array(n * 3);
    this.mesh = new THREE.Mesh(this.geo, GLOW);
    this.mesh.frustumCulled = false;
    this.live = 0;
  }
  spawn(x, y, z, vx, vy, life, size, r, g, b, grav = 0) {
    const i = this.next; this.next = (i + 1) % this.n;
    const d = this.d, o = i * 8;
    d[o] = x; d[o + 1] = y; d[o + 2] = vx; d[o + 3] = vy; d[o + 4] = life; d[o + 5] = life; d[o + 6] = size; d[o + 7] = grav;
    this.z[i] = z; this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b;
  }
  burst(x, y, n, speed, life, size, r, g, b, grav = 0) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.7);
      this.spawn(x, y, 0.3, Math.cos(a) * s, Math.sin(a) * s, life * (0.5 + Math.random() * 0.5), size, r, g, b, grav);
    }
  }
  clear() { for (let i = 0; i < this.n; i++) this.d[i * 8 + 4] = 0; }
  update(dt) {
    const d = this.d, P = this.pos.array, C = this.col.array;
    let live = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 8, p = i * 12, c = i * 16;
      let s = 0, k = 0;
      if (d[o + 4] > 0) {
        d[o + 4] -= dt; d[o + 3] -= d[o + 7] * dt; d[o] += d[o + 2] * dt; d[o + 1] += d[o + 3] * dt;
        k = Math.max(0, d[o + 4] / d[o + 5]); s = d[o + 6] * (0.4 + 0.6 * k); live++;
      }
      const x = d[o], y = d[o + 1], z = this.z[i];
      P[p] = x - s; P[p + 1] = y - s; P[p + 2] = z; P[p + 3] = x + s; P[p + 4] = y - s; P[p + 5] = z;
      P[p + 6] = x + s; P[p + 7] = y + s; P[p + 8] = z; P[p + 9] = x - s; P[p + 10] = y + s; P[p + 11] = z;
      const r = this.rgb[i * 3] * k, g = this.rgb[i * 3 + 1] * k, b = this.rgb[i * 3 + 2] * k;
      for (let v = 0; v < 4; v++) { C[c + v * 4] = r; C[c + v * 4 + 1] = g; C[c + v * 4 + 2] = b; }
    }
    // Skip the upload when nothing moved this frame and nothing moved last frame.
    if (live || this.live) { this.pos.needsUpdate = true; this.col.needsUpdate = true; }
    this.live = live;
  }
}

// ---------------------------------------------------------------- cloth

// Hair, skirt and cloak. Each point is pulled toward where it would hang if
// the body were still, so it trails behind a jump or a turn and then settles.
// rest(c, r, out) gives that still position in the anchor's own space.
const _v = new THREE.Vector3(), _a = new THREE.Vector3();
export class Cloth {
  constructor({ cols, rows, ring, anchor, rest, cell, col, stiff, len, mat }) {
    Object.assign(this, { cols, rows, ring, anchor, rest, stiff, len });
    const n = cols * rows;
    this.pos = new Float32Array(n * 3); this.prev = new Float32Array(n * 3); this.tgt = new Float32Array(n * 3);
    const vc = ring ? cols + 1 : cols;
    const r = uvRect(cell, [0, 0, 0, 0]);
    const p = [], u = [], c = [], idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < vc; i++) {
      p.push(0, 0, 0);
      u.push(r[0] + (r[1] - r[0]) * (i / (vc - 1)), r[3] - (r[3] - r[2]) * (j / (rows - 1)));
      c.push(col[0], col[1], col[2], 0);
    }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < vc - 1; i++) {
      const a = j * vc + i, b = a + 1, d = a + vc, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(p.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
    g.setAttribute("col", new THREE.Float32BufferAttribute(c, 4));
    g.setIndex(idx);
    this.vc = vc;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.fresh = true;
  }
  targets() {
    const m = this.anchor.matrixWorld, t = this.tgt;
    for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
      this.rest(i, j, _v); _v.applyMatrix4(m);
      const o = (j * this.cols + i) * 3; t[o] = _v.x; t[o + 1] = _v.y; t[o + 2] = _v.z;
    }
  }
  reset() { this.fresh = true; }
  update(dt, wind = 0) {
    this.targets();
    const { pos, prev, tgt, cols, rows } = this;
    if (this.fresh) { pos.set(tgt); prev.set(tgt); this.fresh = false; }
    const k = Math.min(1, this.stiff * dt * 60), damp = 0.9, g = 9 * dt * dt, maxLen = this.len * 1.2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const o = (j * cols + i) * 3;
      if (j === 0) { for (let a = 0; a < 3; a++) { prev[o + a] = pos[o + a] = tgt[o + a]; } continue; }
      const up = o - cols * 3, loose = j / (rows - 1);
      for (let a = 0; a < 3; a++) {
        const cur = pos[o + a];
        let nx = cur + (cur - prev[o + a]) * damp;
        if (a === 1) nx -= g; else if (a === 0) nx += wind * dt * loose;
        nx += (tgt[o + a] - nx) * k * (1.25 - 0.5 * loose);
        prev[o + a] = cur; pos[o + a] = nx;
      }
      // Never stretch away from the point above.
      const dx = pos[o] - pos[up], dy = pos[o + 1] - pos[up + 1], dz = pos[o + 2] - pos[up + 2];
      const d = Math.hypot(dx, dy, dz);
      if (d > maxLen) { const s = maxLen / d; pos[o] = pos[up] + dx * s; pos[o + 1] = pos[up + 1] + dy * s; pos[o + 2] = pos[up + 2] + dz * s; }
      // A teleport (respawn, rewind) would otherwise leave a streak across the room.
      if (Math.abs(pos[o] - tgt[o]) + Math.abs(pos[o + 1] - tgt[o + 1]) > 1.5) { for (let a = 0; a < 3; a++) prev[o + a] = pos[o + a] = tgt[o + a]; }
    }
    const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal;
    _a.setFromMatrixPosition(this.anchor.matrixWorld);
    for (let j = 0; j < rows; j++) for (let i = 0; i < this.vc; i++) {
      const o = (j * cols + (i % cols)) * 3, q = (j * this.vc + i) * 3;
      P.array[q] = pos[o]; P.array[q + 1] = pos[o + 1]; P.array[q + 2] = pos[o + 2];
      const nx = pos[o] - _a.x, nz = pos[o + 2] - _a.z, l = Math.hypot(nx, nz) || 1;
      N.array[q] = nx / l * 0.9; N.array[q + 1] = 0.3; N.array[q + 2] = nz / l * 0.9;
    }
    P.needsUpdate = true; N.needsUpdate = true;
  }
}

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // The shader writes display colours directly, so the clear colour must not be converted either.
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.setPixelRatio(1);
  r.setSize(RW, RH, false);
  return r;
}
