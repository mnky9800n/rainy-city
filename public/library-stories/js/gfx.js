// Rendering. One low resolution canvas, one texture atlas painted at load, and
// one small shader that does the PlayStation tricks: vertices snapped to the
// pixel grid, lighting worked out per vertex, textures mapped without
// perspective correction, and the colour crushed to 15 bits with a dither.

import { tr } from "./i18n.js";
import * as THREE from "../vendor/three.module.min.js";
export { THREE };

export const RW = 1280, RH = 720;
const CELL = 64, ATLAS = 1024, MAXL = 6;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- atlas

// [cellX, cellY, widthInCells, heightInCells]. The photographs are baked into
// img/atlas.webp by tools/library-stories/bake_atlas.py and must sit where this
// table says. white, glow, hex, flame, sigil and the signs are painted here.
export const T = {
  white: [0, 0], stone: [1, 0], wood: [2, 0], panel: [3, 0], booksA: [4, 0], booksB: [5, 0],
  booksEvil: [6, 0], carpet: [7, 0], wall: [8, 0], plaid: [9, 0], face: [10, 0], hair: [11, 0],
  knit: [12, 0], torso: [13, 0], cloth: [14, 0], demon: [15, 0],
  can: [8, 11, 1, 2], roof: [1, 1], flesh: [2, 1], eye: [3, 1], glow: [4, 1], hex: [5, 1],
  paper: [6, 1], flame: [7, 1], robe: [8, 1], tower: [9, 1], gold: [10, 1], bone: [11, 1],
  cover: [12, 1], star: [13, 1], brick: [14, 1], concrete: [15, 1],
  shelf: [0, 2, 4, 4], shelfEvil: [4, 2, 4, 4], window: [8, 2, 2, 3], sigil: [10, 2, 2, 2], skyline: [12, 2, 4, 2],
  parquet: [10, 4, 2, 2], tiles: [12, 4, 2, 2], ceiling: [14, 4, 2, 2], globe: [8, 5], poster: [9, 5],
  cultist: [0, 6, 2, 4], acolyte: [2, 6, 2, 4], brute: [4, 6, 3, 4], meph: [7, 6, 2, 4], mephFace: [9, 6, 2, 2],
  imp: [11, 6, 2, 2], wing: [13, 6, 2, 2], eyeBig: [9, 8, 2, 2], skirt: [11, 8, 2, 2], hairLong: [13, 8, 1, 2],
  catalog: [14, 8, 2, 2], altar: [0, 10, 2, 2], brickBig: [2, 10, 2, 2], stoneBig: [4, 10, 2, 2], roofBig: [6, 10, 2, 2],
  sock: [8, 10], shoe: [9, 10], book: [10, 10], crt: [12, 10, 2, 2],
};

// Neon signs, four cells wide. Painted white so the level can tint them.
export const SIGNS = ["QUIET PLEASE", "RETURNS", "REFERENCE", "OCCULT 133", "HAIL", "NO EXIT", "PERIODICALS", "SILENCE"];
SIGNS.forEach((s, i) => { T["sign" + i] = [(i & 1) * 4, 12 + (i >> 1), 4, 1]; });

// A piece of a cell: fractions of its width and height, measured from the top left.
export const part = (c, x0, y0, x1, y1) => {
  const w = c[2] || 1, h = c[3] || 1;
  return [c[0] + x0 * w, c[1] + y0 * h, (x1 - x0) * w, (y1 - y0) * h];
};
// The one-cell square of a big piece that tile (x, y) of the level should show.
export const tileOf = (c, x, y) => [c[0] + (x % c[2] + c[2]) % c[2], c[1] + c[3] - 1 - (y % c[3] + c[3]) % c[3]];

function paintAtlas(g) {
  const paint = (cell, fn) => {
    const w = (cell[2] || 1) * CELL, h = (cell[3] || 1) * CELL;
    g.save();
    g.translate(cell[0] * CELL, cell[1] * CELL);
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    fn(w, h);
    g.restore();
  };
  const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  paint(T.white, (w, h) => px(0, 0, "#fff", w, h));
  paint(T.glow, (w, h) => {
    const d = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    d.addColorStop(0, "#fff"); d.addColorStop(0.35, "#777"); d.addColorStop(1, "#000");
    px(0, 0, "#000", w, h); g.fillStyle = d; g.fillRect(0, 0, w, h);
  });
  // Grey, so the same cell can be tinted red for the cult's seals and green
  // for Lisa's magic.
  paint(T.hex, (w, h) => {
    px(0, 0, "#0a0a0a", w, h);
    const r = rng(22);
    for (let y = 0; y < h; y += 16) for (let x = (y & 16 ? 8 : 0); x < w; x += 16) {
      px(x, y, "#8a8a8a", 10, 2); px(x, y, "#8a8a8a", 2, 10);
      if (r() < 0.5) px(x + 4, y + 4, "#ffffff", 4, 4); else px(x + 4, y + 6, "#cccccc", 6, 2);
    }
  });
  paint(T.flame, (w, h) => {
    px(0, 0, "#000", w, h);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const t = y / h, half = 4 + 24 * Math.pow(t, 1.4) * (t < 0.85 ? 1 : (1 - t) / 0.15 * 0.6 + 0.4);
      const d = Math.abs(x - w / 2 + 1) / half;
      if (d < 1) { const v = (1 - d) * (0.4 + 0.6 * t); px(x, y, `rgb(${255 * Math.min(1, v * 1.6) | 0},${235 * v * v | 0},${120 * v * v * v | 0})`, 2, 2); }
    }
  });
  paint(T.sigil, (w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#fff"; g.lineWidth = 5;
    g.beginPath(); g.arc(w / 2, h / 2, 55, 0, 7); g.stroke();
    g.beginPath();
    for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 + i * Math.PI * 0.8; const x = w / 2 + Math.cos(a) * 53, y = h / 2 + Math.sin(a) * 53; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  });
  SIGNS.forEach((s, i) => paint(T["sign" + i], (w, h) => {
    px(0, 0, "#000", w, h);
    g.font = "bold 40px Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#fff"; g.fillText(tr(s), w / 2, h / 2 + 2, w - 12);
  }));
}

export let atlasTex, rainTex, atlasCanvas;
// Paints the made-up cells again. The signs are words, so a change of language needs it.
export function repaint() { if (atlasCanvas) { paintAtlas(atlasCanvas.getContext("2d")); atlasTex.needsUpdate = true; } }

// Resolves once the photographs are in. If they fail to load the game still
// runs, on flat grey.
export function initTextures() {
  atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = atlasCanvas.height = ATLAS;
  const g = atlasCanvas.getContext("2d");
  g.fillStyle = "#777"; g.fillRect(0, 0, ATLAS, ATLAS);
  paintAtlas(g);
  atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.magFilter = atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.generateMipmaps = false;
  shared.uMap.value = atlasTex;

  const loaded = new Promise((done) => {
    const img = new Image();
    img.onload = () => { g.drawImage(img, 0, 0); paintAtlas(g); atlasTex.needsUpdate = true; done(); };
    img.onerror = done;
    img.src = "img/atlas.webp";
  });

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
  return loaded;
}

// ---------------------------------------------------------------- shader

const v3s = (n) => Array.from({ length: n }, () => new THREE.Vector3());

// Uniforms every material points at, so one write updates them all.
export const shared = {
  uMap: { value: null },
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(480, 270) },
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
uniform vec3 uTint; uniform vec2 uScroll; uniform vec3 uFall; uniform vec3 uRim; uniform float uFogScale;
attribute vec4 col;
varying vec3 vCol; varying vec3 vUvw; varying float vFog;
#ifdef PS2
varying vec3 vNorm; varying vec3 vWPos; varying vec3 vView; varying vec2 vUv; varying float vEmi;
#endif
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
#ifdef FALL
  wp.y = mod(wp.y - uTime * uFall.x, uFall.y);
  wp.x += wp.y * uFall.z;
#endif
#ifdef PS2
  vNorm = normalize(mat3(modelMatrix) * normal);
  vWPos = wp.xyz;
  vView = cameraPosition - wp.xyz;
  vUv = uv + uScroll * uTime;
  vCol = col.rgb * uTint;
  vEmi = col.a;
  vUvw = vec3(0.0);
  vec4 p = projectionMatrix * viewMatrix * wp;
  vFog = clamp((p.w - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0) * uFogScale;
  gl_Position = p;
#else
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
  if (uRim.r + uRim.g + uRim.b > 0.001) {
    vec3 vd = normalize(cameraPosition - wp.xyz);
    float rim = pow(max(0.0001, clamp(1.0 - abs(dot(n, vd)), 0.0, 1.0)), 1.85);
    l = max(l, vec3(0.46, 0.40, 0.44)) + uRim * rim;
  }
  vCol = col.rgb * mix(l, vec3(1.0), col.a) * uTint;
#endif
  vec4 p = projectionMatrix * viewMatrix * wp;
  p.xy = floor(p.xy / p.w * uRes * 0.5 + 0.5) / (uRes * 0.5) * p.w;
  vUvw = vec3((uv + uScroll * uTime) * p.w, p.w);
  vFog = clamp((p.w - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0) * uFogScale;
  gl_Position = p;
#endif
}`;

const FRAG = `
uniform sampler2D uMap; uniform vec3 uFogCol; uniform vec3 uAdd;
varying vec3 vCol; varying vec3 vUvw; varying float vFog;
#ifdef PS2
uniform vec3 uAmb; uniform float uFlash; uniform vec3 uRim; uniform vec2 uSpec;
uniform vec3 uLPos[${MAXL}]; uniform vec3 uLCol[${MAXL}]; uniform float uLRad[${MAXL}];
varying vec3 vNorm; varying vec3 vWPos; varying vec3 vView; varying vec2 vUv; varying float vEmi;
#endif
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
void main() {
#ifdef PS2
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.5) discard;
  vec3 n = normalize(vNorm);
  if (!gl_FrontFacing) n = -n;
  vec3 vd = normalize(vView);
  float ndv = max(dot(n, vd), 0.0);
  // Balanced Tekken 5 studio lighting with warm skin subsurface wrap and filmic highlight rolloff
  vec3 keyDir = normalize(vec3(0.42, 0.68, 0.60));
  float keyRaw = dot(n, keyDir);
  float keyWrap = max(0.0, (keyRaw + 0.30) / 1.30);
  float sss = pow(max(0.0001, 1.0 - abs(keyRaw)), 2.4) * 0.16;
  vec3 l = uAmb * 0.55 + uFlash * vec3(0.32, 0.38, 0.56)
    + vec3(0.18, 0.16, 0.21) * (0.45 + 0.55 * n.y)
    + vec3(0.38, 0.33, 0.34) * keyWrap
    + vec3(0.24, 0.10, 0.08) * sss
    + vec3(0.06, 0.05, 0.08) * ndv;
  vec3 keyH = normalize(keyDir + vd);
  float specBroad = pow(max(0.0001, dot(n, keyH)), max(8.0, uSpec.y * 0.38)) * uSpec.x * 0.32;
  float specSharp = pow(max(0.0001, dot(n, keyH)), uSpec.y) * uSpec.x * 0.65;
  vec3 sp = vec3(0.38, 0.34, 0.42) * (specBroad + specSharp);
  for (int i = 0; i < ${MAXL}; i++) {
    vec3 d = uLPos[i] - vWPos;
    float dist = length(d);
    float a = max(0.0, 1.0 - dist / uLRad[i]);
    if (a > 0.001) {
      vec3 ld = d / max(dist, 0.001);
      float ndl = max(0.0, (dot(n, ld) + 0.24) / 1.24);
      l += uLCol[i] * a * a * (0.18 + 0.48 * ndl);
      vec3 h = normalize(ld + vd);
      sp += uLCol[i] * a * a * pow(max(0.0001, dot(n, h)), uSpec.y) * uSpec.x * 0.45;
    }
  }
  float rim = pow(max(0.0001, clamp(1.0 - ndv, 0.0, 1.0)), 2.6);
  l = max(l, vec3(0.42, 0.37, 0.40)) + uRim * rim * 0.55;
  vec3 lit = mix(l, vec3(1.0), vEmi);
  vec3 raw = t.rgb * vCol * lit + sp + uAdd;
  // Soft filmic shoulder keeps fair skin tones, freckles, and facial shading rich without blowing out to white
  vec3 tone = raw / (raw + vec3(0.55)) * 1.48;
  vec3 c = mix(tone, uFogCol, vFog);
  gl_FragColor = vec4(c, 1.0);
#else
  vec4 t = texture2D(uMap, vUvw.xy / vUvw.z);
#ifdef DARK
  float a = t.r * vCol.r * (1.0 - vFog);
  if (a < 0.02) discard;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
#elif defined(UNLIT)
  gl_FragColor = vec4(t.rgb * vCol * (1.0 - vFog), 1.0);
#else
  if (t.a < 0.5) discard;
  vec3 c = mix(t.rgb * vCol + uAdd, uFogCol, vFog);
  c = floor(c * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0;
  gl_FragColor = vec4(c, 1.0);
#endif
#endif
}`;

// opts: unlit (additive glow), dark (soft alpha drop shadow), double, fall (rain volume), map, scroll, ps2 (smooth PS2 per-pixel shading)
export function makeMat(o = {}) {
  const defines = {};
  if (o.unlit || o.dark) defines.UNLIT = 1;
  if (o.dark) defines.DARK = 1;
  if (o.fall) defines.FALL = 1;
  if (o.ps2) defines.PS2 = 1;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uMap: o.map ? { value: o.map } : shared.uMap,
      uTint: { value: new THREE.Color(1, 1, 1) },
      uAdd: { value: new THREE.Color(0, 0, 0) },
      uRim: { value: o.rim ? new THREE.Color(o.rim[0], o.rim[1], o.rim[2]) : new THREE.Color(0, 0, 0) },
      uSpec: { value: new THREE.Vector2(o.spec ? o.spec[0] : 0.24, o.spec ? o.spec[1] : 22.0) },
      uScroll: { value: new THREE.Vector2(o.scroll ? o.scroll[0] : 0, o.scroll ? o.scroll[1] : 0) },
      uFall: { value: new THREE.Vector3(o.fall ? o.fall[0] : 0, o.fall ? o.fall[1] : 1, o.fall ? o.fall[2] : 0) },
      uFogScale: { value: o.fogScale !== undefined ? o.fogScale : 1.0 },
    },
    vertexShader: VERT, fragmentShader: FRAG, defines,
    side: o.double || o.unlit || o.dark ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (o.dark) { m.transparent = true; m.blending = THREE.NormalBlending; m.depthWrite = false; }
  else if (o.unlit) { m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; }
  return m;
}

// The three materials nearly everything shares.
export let LIT, GLOW, SHADOW;
export function initMaterials() { LIT = makeMat(); GLOW = makeMat({ unlit: true }); SHADOW = makeMat({ dark: true }); }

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

  // Smooth-shaded quad with explicit per-vertex normals [na, nb, nc, nd].
  quadSmooth(a, b, c, d, na, nb, nc, nd, cell = T.white, col = WHITE, emi = 0, uv = null) {
    const base = this.p.length / 3;
    const r = uv || uvRect(cell, UVR);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    this.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2], nd[0], nd[1], nd[2]);
    this.u.push(r[0], r[2], r[1], r[2], r[1], r[3], r[0], r[3]);
    for (let k = 0; k < 4; k++) this.c.push(col[0], col[1], col[2], emi);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  // Quad with per-corner RGB colors [c0, c1, c2, c3] for baked ambient occlusion.
  // Flips the split diagonal when needed to avoid corner interpolation artifacts.
  quadAO(a, b, c, d, cell = T.white, cols = [WHITE, WHITE, WHITE, WHITE], emi = 0, uv = null) {
    const base = this.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const r = uv || uvRect(cell, UVR);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    this.u.push(r[0], r[2], r[1], r[2], r[1], r[3], r[0], r[3]);
    for (let k = 0; k < 4; k++) {
      const ck = cols[k];
      this.n.push(nx, ny, nz);
      this.c.push(ck[0], ck[1], ck[2], emi);
    }
    const lum = (k) => cols[k][0] + cols[k][1] + cols[k][2];
    if (lum(0) + lum(2) < lum(1) + lum(3)) this.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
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

  // A tapered tube with a front-view photograph projected straight through it,
  // which is how the people here get their bodies. o: y0 y1, r0 r1 as [rx, rz]
  // at the bottom and top, c0 c1 as [x, z] centres, n sides, cell for the front,
  // back for the faces turned away, v0 v1 as the slice of the cell from bottom
  // to top, col, backCol, emi, cap ("t", "b" or both).
  tube(o) {
    const n = o.n || 6, r0 = o.r0, r1 = o.r1 || r0, c0 = o.c0 || [0, 0], c1 = o.c1 || c0;
    const col = o.col || WHITE, emi = o.emi || 0, v0 = o.v0 || 0, v1 = o.v1 === undefined ? 1 : o.v1;
    const fr = uvRect(o.cell || T.white, [0, 0, 0, 0]), br = o.back ? uvRect(o.back, [0, 0, 0, 0]) : fr;
    const ring = (a, r, c, y) => [c[0] + Math.sin(a) * r[0], y, c[1] + Math.cos(a) * r[1]];
    for (let k = 0; k < n; k++) {
      const a0 = (k - 0.5) * 6.2832 / n - Math.PI, a1 = a0 + 6.2832 / n;
      const away = Math.cos((a0 + a1) / 2) < 0.01 && o.back, r = away ? br : fr;
      const u0 = r[0] + (r[1] - r[0]) * (0.5 + 0.5 * Math.sin(a0)), u1 = r[0] + (r[1] - r[0]) * (0.5 + 0.5 * Math.sin(a1));
      this.quad(ring(a0, r0, c0, o.y0), ring(a1, r0, c0, o.y0), ring(a1, r1, c1, o.y1), ring(a0, r1, c1, o.y1),
        null, away ? o.backCol || col : col, emi, [u0, u1, r[2] + (r[3] - r[2]) * v0, r[2] + (r[3] - r[2]) * v1]);
    }
    const cap = o.cap || "";
    const lid = (r, c, y, up) => {
      const p = [[-0.7, 0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([x, z]) => [c[0] + x * r[0], y, c[1] + z * r[1]]);
      if (!up) p.reverse();
      this.quad(p[0], p[1], p[2], p[3], o.back || o.cell, o.backCol || col, emi);
    };
    if (cap.includes("t")) lid(r1, c1, o.y1, true);
    if (cap.includes("b")) lid(r0, c0, o.y0, false);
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

// A fixed pool of glowing squares in one mesh, each turned to face the camera.
// Nothing is allocated after start; a dead particle is a zero-size quad.
export class Particles {
  constructor(n = 240) {
    this.n = n; this.next = 0;
    this.d = new Float32Array(n * 10); // x y z vx vy vz life maxLife size grav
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
  spawn(x, y, z, vx, vy, vz, life, size, r, g, b, grav = 0) {
    const i = this.next; this.next = (i + 1) % this.n;
    const d = this.d, o = i * 10;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = life; d[o + 7] = life; d[o + 8] = size; d[o + 9] = grav;
    this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b;
  }
  burst(x, y, z, n, speed, life, size, r, g, b, grav = 0) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, h = Math.sqrt(1 - u * u), s = speed * (0.3 + Math.random() * 0.7);
      this.spawn(x, y, z, Math.cos(a) * h * s, u * s, Math.sin(a) * h * s, life * (0.5 + Math.random() * 0.5), size, r, g, b, grav);
    }
  }
  clear() { for (let i = 0; i < this.n; i++) this.d[i * 10 + 6] = 0; }
  update(dt, cam) {
    const d = this.d, P = this.pos.array, C = this.col.array, m = cam.matrixWorld.elements;
    const rx = m[0], ry = m[1], rz = m[2], ux = m[4], uy = m[5], uz = m[6];
    let live = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 10, p = i * 12, c = i * 16;
      let s = 0, k = 0;
      if (d[o + 6] > 0) {
        d[o + 6] -= dt; d[o + 4] -= d[o + 9] * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
        k = Math.max(0, d[o + 6] / d[o + 7]); s = d[o + 8] * (0.4 + 0.6 * k); live++;
      }
      const x = d[o], y = d[o + 1], z = d[o + 2];
      for (let v = 0; v < 4; v++) {
        const a = v === 0 || v === 3 ? -s : s, b = v < 2 ? -s : s;
        P[p + v * 3] = x + rx * a + ux * b; P[p + v * 3 + 1] = y + ry * a + uy * b; P[p + v * 3 + 2] = z + rz * a + uz * b;
      }
      const r = this.rgb[i * 3] * k, g = this.rgb[i * 3 + 1] * k, bl = this.rgb[i * 3 + 2] * k;
      for (let v = 0; v < 4; v++) { C[c + v * 4] = r; C[c + v * 4 + 1] = g; C[c + v * 4 + 2] = bl; }
    }
    // Skip the upload when nothing moved this frame and nothing moved last frame.
    if (live || this.live) { this.pos.needsUpdate = true; this.col.needsUpdate = true; }
    this.live = live;
  }
}

// Tumbling paper pages torn loose by heavy book swings and hits.
export class PageParticles {
  constructor(n = 48) {
    this.n = n; this.next = 0; this.live = 0;
    // x y z vx vy vz life maxLife yaw pitch wy wp
    this.d = new Float32Array(n * 12);
    const g = new Geo();
    for (let i = 0; i < n; i++) g.quad([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], T.paper, [0.95, 0.9, 0.78], 0.35);
    this.geo = g.build();
    this.pos = this.geo.attributes.position;
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.mat = makeMat({ double: true });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
  }
  burst(x, y, z, count, speed = 4.5) {
    for (let k = 0; k < count; k++) {
      const i = this.next; this.next = (i + 1) % this.n;
      const o = i * 12, d = this.d, a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.7);
      d[o] = x + (Math.random() - 0.5) * 0.4; d[o + 1] = y + (Math.random() - 0.5) * 0.4; d[o + 2] = z + (Math.random() - 0.5) * 0.4;
      d[o + 3] = Math.cos(a) * s; d[o + 4] = 1.6 + Math.random() * 3.2; d[o + 5] = Math.sin(a) * s;
      d[o + 6] = d[o + 7] = 0.7 + Math.random() * 0.55;
      d[o + 8] = Math.random() * 6.283; d[o + 9] = Math.random() * 6.283;
      d[o + 10] = (Math.random() - 0.5) * 14; d[o + 11] = (Math.random() - 0.5) * 12;
    }
  }
  clear() { for (let i = 0; i < this.n; i++) this.d[i * 12 + 6] = 0; }
  update(dt) {
    const d = this.d, P = this.pos.array;
    let live = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 12, p = i * 12;
      let w = 0, h = 0;
      if (d[o + 6] > 0) {
        d[o + 6] -= dt;
        d[o + 3] *= Math.pow(0.18, dt); d[o + 5] *= Math.pow(0.18, dt);
        d[o + 4] = Math.max(-1.6, d[o + 4] - 5.5 * dt);
        const fl = Math.sin(d[o + 6] * 12 + i) * 0.9;
        d[o] += (d[o + 3] + fl) * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += (d[o + 5] - fl * 0.7) * dt;
        d[o + 8] += d[o + 10] * dt; d[o + 9] += d[o + 11] * dt;
        const k = Math.max(0, Math.min(1, d[o + 6] / 0.25));
        w = 0.13 * k; h = 0.17 * k; live++;
      }
      const x = d[o], y = d[o + 1], z = d[o + 2];
      const cy = Math.cos(d[o + 8]), sy = Math.sin(d[o + 8]), cp = Math.cos(d[o + 9]), sp = Math.sin(d[o + 9]);
      const rx = cy * w, rz = sy * w;
      const ux = -sy * sp * h, uy = cp * h, uz = cy * sp * h;
      P[p] = x - rx - ux; P[p + 1] = y - uy; P[p + 2] = z - rz - uz;
      P[p + 3] = x + rx - ux; P[p + 4] = y - uy; P[p + 5] = z + rz - uz;
      P[p + 6] = x + rx + ux; P[p + 7] = y + uy; P[p + 8] = z + rz + uz;
      P[p + 9] = x - rx + ux; P[p + 10] = y + uy; P[p + 11] = z - rz + uz;
    }
    if (live || this.live) this.pos.needsUpdate = true;
    this.live = live;
  }
}

// Reusable 3D visual effects for Purple Ray, Chain Lightning, Hoarfrost, and target lock.
export class SpellFX {
  constructor(scene) {
    // 1. Purple Ray beam (crossed glowing quads scaled along +Z)
    this.beamMat = makeMat({ unlit: true });
    const bg = new Geo();
    bg.quad([-0.24, 0, 0], [0.24, 0, 0], [0.24, 0, 1], [-0.24, 0, 1], T.glow, [0.85, 0.35, 1], 1);
    bg.quad([0, -0.24, 0], [0, 0.24, 0], [0, 0.24, 1], [0, -0.24, 1], T.glow, [0.95, 0.7, 1], 1);
    this.beamMesh = new THREE.Mesh(bg.build(), this.beamMat);
    this.beamMesh.visible = false; this.beamMesh.frustumCulled = false;
    this.beamLife = 0; this.beamMax = 0.35; this.beamLen = 1;
    scene.add(this.beamMesh);

    // 2. Chain Lightning jagged ribbon (up to 64 segments, re-jittered each frame)
    this.maxSeg = 64;
    const lg = new Geo();
    for (let i = 0; i < this.maxSeg; i++) lg.quad([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], T.white, [1, 0.96, 0.55], 1);
    this.boltGeo = lg.build();
    this.boltPos = this.boltGeo.attributes.position;
    this.boltPos.setUsage(THREE.DynamicDrawUsage);
    this.boltMat = makeMat({ unlit: true });
    this.boltMesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    this.boltMesh.visible = false; this.boltMesh.frustumCulled = false;
    this.boltLife = 0; this.boltPts = [];
    scene.add(this.boltMesh);

    // 3. Hoarfrost expanding floor ring
    this.ringMat = makeMat({ unlit: true });
    const rg = new Geo(), N = 16;
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
      const r0 = 0.78, r1 = 1.0;
      rg.quad([Math.sin(a0) * r0, 0, Math.cos(a0) * r0], [Math.sin(a1) * r0, 0, Math.cos(a1) * r0],
        [Math.sin(a1) * r1, 0, Math.cos(a1) * r1], [Math.sin(a0) * r1, 0, Math.cos(a0) * r1], T.white, [0.55, 1, 0.92], 1);
    }
    this.ringMesh = new THREE.Mesh(rg.build(), this.ringMat);
    this.ringMesh.visible = false; this.ringMesh.frustumCulled = false;
    this.ringLife = 0; this.ringMax = 0.42; this.ringRad = 11;
    scene.add(this.ringMesh);

    // 4. Soft target lock floor ring
    this.lockMat = makeMat({ unlit: true });
    const kg = new Geo(), KN = 12;
    for (let i = 0; i < KN; i++) {
      const a0 = i / KN * Math.PI * 2, a1 = (i + 0.65) / KN * Math.PI * 2;
      kg.quad([Math.sin(a0) * 0.78, 0, Math.cos(a0) * 0.78], [Math.sin(a1) * 0.78, 0, Math.cos(a1) * 0.78],
        [Math.sin(a1) * 1.0, 0, Math.cos(a1) * 1.0], [Math.sin(a0) * 1.0, 0, Math.cos(a0) * 1.0], T.white, [0.85, 0.45, 1], 1);
    }
    this.lockMesh = new THREE.Mesh(kg.build(), this.lockMat);
    this.lockMesh.visible = false; this.lockMesh.frustumCulled = false;
    scene.add(this.lockMesh);
  }
  beam(x0, y0, z0, x1, y1, z1) {
    this.beamLen = Math.max(0.5, Math.hypot(x1 - x0, y1 - y0, z1 - z0));
    this.beamMesh.position.set(x0, y0, z0);
    this.beamMesh.lookAt(x1, y1, z1);
    this.beamLife = this.beamMax;
    this.beamMesh.visible = true;
  }
  bolts(pts) {
    this.boltPts = pts;
    this.boltLife = 0.34;
    this.boltMesh.visible = pts.length >= 2;
  }
  ring(x, y, z, rad = 11) {
    this.ringMesh.position.set(x, y, z);
    this.ringRad = rad;
    this.ringLife = this.ringMax;
    this.ringMesh.visible = true;
  }
  setLock(e, gy, t) {
    if (!e) { this.lockMesh.visible = false; return; }
    this.lockMesh.visible = true;
    this.lockMesh.position.set(e.x, gy + 0.05, e.z);
    const s = Math.max(0.65, e.w * 0.85) * (1 + Math.sin(t * 7) * 0.06);
    this.lockMesh.scale.set(s, 1, s);
    this.lockMesh.rotation.y = t * 2.2;
    this.lockMat.uniforms.uTint.value.setRGB(e.frz > 0 ? 0.5 : 0.9, e.frz > 0 ? 1 : 0.4, 1);
  }
  clear() {
    this.beamLife = 0; this.boltLife = 0; this.ringLife = 0; this.boltPts = [];
    this.beamMesh.visible = this.boltMesh.visible = this.ringMesh.visible = this.lockMesh.visible = false;
  }
  update(dt, cam) {
    if (this.beamLife > 0) {
      this.beamLife = Math.max(0, this.beamLife - dt);
      const k = this.beamLife / this.beamMax;
      this.beamMesh.scale.set(0.25 + k * 1.4, 0.25 + k * 1.4, this.beamLen);
      this.beamMat.uniforms.uTint.value.setScalar(k * 1.3);
      if (this.beamLife <= 0) this.beamMesh.visible = false;
    }
    if (this.ringLife > 0) {
      this.ringLife = Math.max(0, this.ringLife - dt);
      const p = 1 - this.ringLife / this.ringMax;
      const r = 0.8 + p * (this.ringRad - 0.8);
      this.ringMesh.scale.set(r, 1, r);
      this.ringMat.uniforms.uTint.value.setScalar((1 - p) * 1.1);
      if (this.ringLife <= 0) this.ringMesh.visible = false;
    }
    if (this.boltLife > 0) {
      this.boltLife = Math.max(0, this.boltLife - dt);
      const k = this.boltLife / 0.34, P = this.boltPos.array;
      const m = cam.matrixWorld.elements, rx = m[0], ry = m[1], rz = m[2], ux = m[4], uy = m[5], uz = m[6];
      const w = 0.12 * (0.4 + k * 0.9);
      let seg = 0;
      for (let h = 0; h < this.boltPts.length - 1 && seg < this.maxSeg; h++) {
        const a = this.boltPts[h], b = this.boltPts[h + 1], subs = 7;
        let px = a[0], py = a[1], pz = a[2];
        for (let s = 1; s <= subs && seg < this.maxSeg; s++) {
          const f = s / subs, j = s < subs ? 0.45 : 0;
          const nx = a[0] + (b[0] - a[0]) * f + (Math.random() - 0.5) * j;
          const ny = a[1] + (b[1] - a[1]) * f + (Math.random() - 0.5) * j;
          const nz = a[2] + (b[2] - a[2]) * f + (Math.random() - 0.5) * j;
          const o = seg * 12;
          const ox = (rx + ux * 0.5) * w, oy = (ry + uy * 0.5) * w, oz = (rz + uz * 0.5) * w;
          P[o] = px - ox; P[o + 1] = py - oy; P[o + 2] = pz - oz;
          P[o + 3] = px + ox; P[o + 4] = py + oy; P[o + 5] = pz + oz;
          P[o + 6] = nx + ox; P[o + 7] = ny + oy; P[o + 8] = nz + oz;
          P[o + 9] = nx - ox; P[o + 10] = ny - oy; P[o + 11] = nz - oz;
          px = nx; py = ny; pz = nz; seg++;
        }
      }
      for (; seg < this.maxSeg; seg++) { const o = seg * 12; for (let j = 0; j < 12; j++) P[o + j] = 0; }
      this.boltPos.needsUpdate = true;
      this.boltMat.uniforms.uTint.value.setScalar(k * 1.4);
      if (this.boltLife <= 0) this.boltMesh.visible = false;
    }
  }
}

// ---------------------------------------------------------------- cloth

// Hair, skirt and cloak. Each point is pulled toward where it would hang if
// the body were still, so it trails behind a jump or a turn and then settles.
// rest(c, r, out) gives that still position in the anchor's own space.
// Cloth mesh: supports either atlas cells (cell) or custom UV rect [u0, u1, v0, v1] (uvRect).
const _v = new THREE.Vector3(), _a = new THREE.Vector3();
export class Cloth {
  constructor({ cols, rows, ring, anchor, rest, cell, uv, col, stiff, len, mat }) {
    Object.assign(this, { cols, rows, ring, anchor, rest, stiff, len });
    const n = cols * rows;
    this.pos = new Float32Array(n * 3); this.prev = new Float32Array(n * 3); this.tgt = new Float32Array(n * 3);
    this.segLen = new Float32Array(n);
    const vc = ring ? cols + 1 : cols;
    const r = uv || uvRect(cell || T.white, [0, 0, 0, 0]);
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
  // Moves the whole cloth at once, so a teleport does not tear it.
  shift(dx, dy, dz) { for (let o = 0; o < this.pos.length; o += 3) { this.pos[o] += dx; this.pos[o + 1] += dy; this.pos[o + 2] += dz; this.prev[o] += dx; this.prev[o + 1] += dy; this.prev[o + 2] += dz; } }
  // capsules: optional array of [ax, ay, az, bx, by, bz, rad] segments in world space
  // that push cloth vertices outward so limbs never clip through skirts.
  // flare: 0..1 radial outward billow (used during aerial flips).
  update(dt, wind = 0, capsules = null, flare = 0) {
    this.targets();
    const { pos, prev, tgt, cols, rows, segLen } = this;
    if (this.fresh) {
      pos.set(tgt); prev.set(tgt); this.fresh = false;
      for (let j = 1; j < rows; j++) for (let i = 0; i < cols; i++) {
        const idx = j * cols + i, o = idx * 3, up = o - cols * 3;
        const d = Math.hypot(tgt[o] - tgt[up], tgt[o + 1] - tgt[up + 1], tgt[o + 2] - tgt[up + 2]);
        segLen[idx] = Math.max(0.02, d * 1.18);
      }
    }
    const k = Math.min(1, this.stiff * dt * 60), damp = 0.88, g = 9 * dt * dt;
    _a.setFromMatrixPosition(this.anchor.matrixWorld);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const idx = j * cols + i, o = idx * 3;
      if (j === 0) { for (let a = 0; a < 3; a++) { prev[o + a] = pos[o + a] = tgt[o + a]; } continue; }
      const up = o - cols * 3, loose = j / (rows - 1);
      for (let a = 0; a < 3; a++) {
        const cur = pos[o + a];
        const vel = Math.max(-0.038, Math.min(0.038, cur - prev[o + a]));
        let nx = cur + vel * damp;
        if (a === 1) nx -= g; else if (a === 0) nx += wind * dt * loose;
        nx += (tgt[o + a] - nx) * k * (1.25 - 0.5 * loose);
        prev[o + a] = cur; pos[o + a] = nx;
      }
      if (flare > 0.01) {
        const rx = pos[o] - _a.x, rz = pos[o + 2] - _a.z, rl = Math.hypot(rx, rz) || 1;
        const push = flare * loose * 0.24;
        pos[o] += (rx / rl) * push;
        pos[o + 1] += flare * loose * 0.14;
        pos[o + 2] += (rz / rl) * push;
      }
      if (capsules) {
        for (let c = 0; c < capsules.length; c++) {
          const cap = capsules[c];
          const abx = cap[3] - cap[0], aby = cap[4] - cap[1], abz = cap[5] - cap[2];
          const ab2 = abx * abx + aby * aby + abz * abz || 1;
          let t = ((pos[o] - cap[0]) * abx + (pos[o + 1] - cap[1]) * aby + (pos[o + 2] - cap[2]) * abz) / ab2;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const cx = cap[0] + abx * t, cy = cap[1] + aby * t, cz = cap[2] + abz * t;
          const dx = pos[o] - cx, dy = pos[o + 1] - cy, dz = pos[o + 2] - cz;
          const dist = Math.hypot(dx, dy, dz), rad = cap[6];
          if (dist < rad) {
            const nx = dist > 1e-4 ? dx / dist : (pos[o] - _a.x >= 0 ? 1 : -1);
            const ny = dist > 1e-4 ? dy / dist : 0;
            const nz = dist > 1e-4 ? dz / dist : (pos[o + 2] - _a.z >= 0 ? 1 : -1);
            const tx = cx + nx * rad, ty = cy + ny * rad, tz = cz + nz * rad;
            // Shift prev with the collision projection so contact does not inject explosive Verlet velocity.
            prev[o] += (tx - pos[o]) * 0.85; prev[o + 1] += (ty - pos[o + 1]) * 0.85; prev[o + 2] += (tz - pos[o + 2]) * 0.85;
            pos[o] = tx; pos[o + 1] = ty; pos[o + 2] = tz;
          }
        }
      }
      // Never stretch away from the point above.
      const maxLen = segLen[idx] || (this.len * 1.22);
      const dx = pos[o] - pos[up], dy = pos[o + 1] - pos[up + 1], dz = pos[o + 2] - pos[up + 2];
      const d = Math.hypot(dx, dy, dz);
      if (d > maxLen) { const s = maxLen / d; pos[o] = pos[up] + dx * s; pos[o + 1] = pos[up + 1] + dy * s; pos[o + 2] = pos[up + 2] + dz * s; }
      if (Math.abs(pos[o] - tgt[o]) + Math.abs(pos[o + 1] - tgt[o + 1]) + Math.abs(pos[o + 2] - tgt[o + 2]) > 1.8) { for (let a = 0; a < 3; a++) prev[o + a] = pos[o + a] = tgt[o + a]; }
    }
    const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal;
    for (let j = 0; j < rows; j++) for (let i = 0; i < this.vc; i++) {
      const ci = i % cols, o = (j * cols + ci) * 3, q = (j * this.vc + i) * 3;
      P.array[q] = pos[o]; P.array[q + 1] = pos[o + 1]; P.array[q + 2] = pos[o + 2];
      const iL = this.ring ? (ci - 1 + cols) % cols : Math.max(0, ci - 1);
      const iR = this.ring ? (ci + 1) % cols : Math.min(cols - 1, ci + 1);
      const jU = Math.max(0, j - 1), jD = Math.min(rows - 1, j + 1);
      const oL = (j * cols + iL) * 3, oR = (j * cols + iR) * 3;
      const oU = (jU * cols + ci) * 3, oD = (jD * cols + ci) * 3;
      const tx = pos[oR] - pos[oL], ty = pos[oR + 1] - pos[oL + 1], tz = pos[oR + 2] - pos[oL + 2];
      const bx = pos[oD] - pos[oU], by = pos[oD + 1] - pos[oU + 1], bz = pos[oD + 2] - pos[oU + 2];
      let nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
      const l = Math.hypot(nx, ny, nz);
      if (l > 1e-4) { N.array[q] = nx / l; N.array[q + 1] = ny / l; N.array[q + 2] = nz / l; }
      else {
        const rx = pos[o] - _a.x, rz = pos[o + 2] - _a.z, rl = Math.hypot(rx, rz) || 1;
        N.array[q] = rx / rl * 0.9; N.array[q + 1] = 0.3; N.array[q + 2] = rz / rl * 0.9;
      }
    }
    P.needsUpdate = true; N.needsUpdate = true;
  }
}

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // The shader writes display colours directly, so the clear colour must not be converted either.
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.setPixelRatio(1);
  r.setSize(RW, RH, false);
  return r;
}
