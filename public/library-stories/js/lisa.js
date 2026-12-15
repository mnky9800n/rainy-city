// Lisa. Clean PS2-era heroine character rig (~4,000 triangles) built from her
// photograph (/characters/lisa.jpg) on a dedicated 1024x1024 character sheet,
// rendered with smooth per-pixel Blinn-Phong shading, specular hair/leather
// sheen, perspective-correct UVs, smooth analytical vertex normals, sculpted
// 24-sided head with curved 3D bangs, bilateral spring-physics bust bounce,
// satin back waist bow, 32-pleat lace-hemmed plaid skirt with zero-clip leg
// collision, three-part layered pink hair, split starry cloak streamers, and a
// 360-degree double-jump flip.

import { THREE, T, mesh, makeMat, Cloth, GLOW, SHADOW } from "./gfx.js";

export const ATK_TIME = 0.28;

// Dedicated 1024x1024 UV regions on Lisa's high-resolution character sheet.
const uvBox = (x, y, w, h) => [(x + 2) / 1024, (x + w - 2) / 1024, 1 - (y + h - 2) / 1024, 1 - (y + 2) / 1024];
const LU = {
  face: uvBox(0, 0, 512, 512),         // Crisp 512x512 portrait face
  hair: uvBox(512, 0, 512, 512),       // Lush wavy pink-streaked brunette hair
  bodice: uvBox(0, 512, 256, 256),     // Ruffled cream blouse + fitted plum cardigan
  knit: uvBox(256, 512, 256, 256),     // Ribbed plum/violet cardigan knit
  skirt: uvBox(512, 512, 512, 256),    // Crisp plaid tartan + scalloped white lace hem
  skin: uvBox(0, 768, 128, 256),       // Smooth warm shaded skin
  sock: uvBox(128, 768, 128, 256),     // Ribbed knee-high sock + lace top cuff
  shoe: uvBox(256, 768, 128, 256),     // Glossy brown leather oxford + heel welt
  book: uvBox(384, 768, 128, 256),     // Hardcover library book
  lace: uvBox(512, 768, 128, 256),     // Cream-white scalloped lace undershorts / collar
  ribbon: uvBox(640, 768, 128, 256),   // Rich rose-violet satin waist bow & neck tie
  cloak: uvBox(768, 768, 256, 256),    // Twilight violet starry mantle fabric
};

// Paints Lisa's dedicated 1024x1024 texture sheet from /characters/lisa.jpg.
// Renders clean fallback colors immediately, then upgrades live when the photo loads.
let lisaTex = null;
function getLisaTex() {
  if (lisaTex) return lisaTex;
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");

  const paintBase = () => {
    g.fillStyle = "#eac7b6"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#c9858d"; g.fillRect(512, 0, 512, 512);
    g.fillStyle = "#f2ede7"; g.fillRect(0, 512, 256, 256);
    g.fillStyle = "#5c3b8e"; g.fillRect(256, 512, 256, 256);
    g.fillStyle = "#3c527a"; g.fillRect(512, 512, 512, 256);

    // Smooth warm skin gradient (0, 768, 128, 256)
    const sg = g.createLinearGradient(0, 768, 128, 1024);
    sg.addColorStop(0, "#f7d7c7"); sg.addColorStop(0.5, "#f0c4ae"); sg.addColorStop(1, "#e0b19a");
    g.fillStyle = sg; g.fillRect(0, 768, 128, 256);

    // Ribbed knee-high sock + lace cuff (128, 768, 128, 256)
    g.fillStyle = "#b9967a"; g.fillRect(128, 768, 128, 256);
    g.fillStyle = "#f6f0fa"; g.fillRect(128, 768, 128, 26);
    for (let x = 132; x < 256; x += 10) { g.fillStyle = "rgba(65,42,28,0.16)"; g.fillRect(x, 794, 3, 230); }

    // Brown leather oxford (256, 768, 128, 256)
    const shg = g.createLinearGradient(256, 768, 256, 1024);
    shg.addColorStop(0, "#834b28"); shg.addColorStop(0.55, "#592e15"); shg.addColorStop(0.86, "#3a1b0b"); shg.addColorStop(1, "#1e0d05");
    g.fillStyle = shg; g.fillRect(256, 768, 128, 256);

    // Hardcover book (384, 768, 128, 256)
    g.fillStyle = "#2b4268"; g.fillRect(384, 768, 128, 256);
    g.strokeStyle = "#dfc070"; g.lineWidth = 5; g.strokeRect(396, 782, 104, 228);

    // Delicate white lace (512, 768, 128, 256)
    g.fillStyle = "#fbf8ff"; g.fillRect(512, 768, 128, 256);
    g.fillStyle = "#e2d7f0";
    for (let y = 780; y < 1024; y += 22) for (let x = 520; x < 640; x += 22) {
      g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = "#ffffff";
    for (let x = 512; x < 640; x += 16) { g.beginPath(); g.arc(x + 8, 1018, 8, 0, Math.PI * 2); g.fill(); }

    // Satin rose-violet ribbon (640, 768, 128, 256)
    const rg = g.createLinearGradient(640, 768, 768, 768);
    rg.addColorStop(0, "#7c2e68"); rg.addColorStop(0.32, "#c6589e"); rg.addColorStop(0.5, "#e68cc4"); rg.addColorStop(0.72, "#b4488e"); rg.addColorStop(1, "#6c245a");
    g.fillStyle = rg; g.fillRect(640, 768, 128, 256);
    g.fillStyle = "rgba(255,235,248,0.28)";
    g.fillRect(648, 768, 4, 256); g.fillRect(756, 768, 4, 256);

    // Twilight violet starry cloak fabric (768, 768, 256, 256)
    const cg = g.createLinearGradient(768, 768, 768, 1024);
    cg.addColorStop(0, "#3b266e"); cg.addColorStop(0.6, "#271752"); cg.addColorStop(1, "#180d36");
    g.fillStyle = cg; g.fillRect(768, 768, 256, 256);
    g.fillStyle = "#efe8ff";
    for (let i = 0; i < 90; i++) {
      const sx = 776 + ((i * 89) % 240), sy = 776 + ((i * 59) % 240), r = (i % 4 === 0) ? 3 : 2;
      g.fillRect(sx, sy, r, r);
    }
  };
  paintBase();

  lisaTex = new THREE.CanvasTexture(c);
  lisaTex.magFilter = THREE.LinearFilter;
  lisaTex.minFilter = THREE.LinearMipmapLinearFilter;
  lisaTex.generateMipmaps = true;

  const img = new Image();
  img.onload = () => {
    // 1. High-res centered face portrait (0, 0, 512, 512)
    g.save();
    g.beginPath(); g.rect(0, 0, 512, 512); g.clip();
    g.filter = "brightness(1.10) contrast(1.06) saturate(1.08)";
    g.drawImage(img, 254, 142, 68, 76, 0, 0, 512, 512);
    g.restore();

    // 2. Wavy pink-streaked hair (512, 0, 512, 512), mirrored for seamless drape + silky gloss bands
    g.save();
    g.beginPath(); g.rect(512, 0, 512, 512); g.clip();
    g.filter = "brightness(1.13) saturate(1.18)";
    g.drawImage(img, 222, 168, 44, 132, 512, 0, 256, 512);
    g.translate(1024, 0); g.scale(-1, 1);
    g.drawImage(img, 222, 168, 44, 132, 0, 0, 256, 512);
    g.restore();
    // Subtle vertical strand lines + glossy angel-ring highlight across crown/mid-lengths
    g.save();
    g.beginPath(); g.rect(512, 0, 512, 512); g.clip();
    for (let x = 516; x < 1024; x += 8) {
      g.fillStyle = (x & 8) ? "rgba(255,215,235,0.08)" : "rgba(45,15,32,0.08)";
      g.fillRect(x, 0, 3, 512);
    }
    const hg = g.createLinearGradient(512, 0, 512, 512);
    hg.addColorStop(0, "rgba(255,215,235,0.20)"); hg.addColorStop(0.24, "rgba(255,230,242,0.28)");
    hg.addColorStop(0.45, "rgba(255,200,225,0.06)"); hg.addColorStop(0.75, "rgba(255,190,220,0.08)");
    hg.addColorStop(1, "rgba(35,14,28,0.26)");
    g.fillStyle = hg; g.fillRect(512, 0, 512, 512);
    g.restore();

    // 3. Ruffled cream blouse + fitted plum/violet cardigan bodice (0, 512, 256, 256)
    g.save();
    g.beginPath(); g.rect(0, 512, 256, 256); g.clip();
    g.filter = "brightness(1.08) contrast(1.05)";
    g.drawImage(img, 258, 230, 68, 118, 0, 512, 256, 256);
    g.globalCompositeOperation = "multiply";
    const bgL = g.createLinearGradient(0, 512, 92, 512);
    bgL.addColorStop(0, "#6844b4"); bgL.addColorStop(0.74, "#7a54c6"); bgL.addColorStop(1, "#ffffff");
    g.fillStyle = bgL; g.fillRect(0, 512, 92, 256);
    const bgR = g.createLinearGradient(164, 512, 256, 512);
    bgR.addColorStop(0, "#ffffff"); bgR.addColorStop(0.26, "#7a54c6"); bgR.addColorStop(1, "#6844b4");
    g.fillStyle = bgR; g.fillRect(164, 512, 92, 256);
    g.restore();
    // Subtle warm contour shadow down the center blouse neckline + scalloped lace trim & pearl cardigan buttons
    const clv = g.createLinearGradient(104, 512, 152, 512);
    clv.addColorStop(0, "rgba(120,88,110,0.0)");
    clv.addColorStop(0.5, "rgba(115,82,102,0.22)");
    clv.addColorStop(1, "rgba(120,88,110,0.0)");
    g.fillStyle = clv; g.fillRect(104, 520, 48, 165);
    g.fillStyle = "rgba(255,250,255,0.65)";
    for (let y = 528; y < 756; y += 16) {
      g.beginPath(); g.arc(92, y, 5, 0, Math.PI * 2); g.arc(164, y, 5, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = "#e8d29c";
    for (let y = 556; y < 740; y += 44) {
      g.beginPath(); g.arc(78, y, 4.5, 0, Math.PI * 2); g.arc(178, y, 4.5, 0, Math.PI * 2); g.fill();
    }

    // 4. Fitted violet cardigan knit back/sleeves (256, 512, 256, 256)
    g.save();
    g.beginPath(); g.rect(256, 512, 256, 256); g.clip();
    g.filter = "hue-rotate(250deg) saturate(1.42) brightness(1.08)";
    g.drawImage(img, 324, 326, 42, 98, 256, 512, 256, 256);
    g.restore();
    // Fine vertical knit ribbing + subtle fitted back princess seams
    for (let x = 260; x < 512; x += 8) {
      g.fillStyle = "rgba(30,12,52,0.10)"; g.fillRect(x, 512, 2, 256);
    }
    g.fillStyle = "rgba(25,10,45,0.22)";
    g.fillRect(348, 512, 3, 256); g.fillRect(420, 512, 3, 256);

    // 5. High-res plaid skirt tartan + scalloped white lace petticoat hem (512, 512, 512, 256)
    g.save();
    g.beginPath(); g.rect(512, 512, 512, 256); g.clip();
    g.filter = "hue-rotate(12deg) saturate(1.20) brightness(1.08) contrast(1.08)";
    g.drawImage(img, 224, 446, 134, 148, 512, 512, 512, 234);
    g.restore();
    // Crisp scalloped white lace hem along the bottom edge
    g.fillStyle = "#faf6ff"; g.fillRect(512, 744, 512, 24);
    g.fillStyle = "rgba(170,152,205,0.42)";
    for (let x = 516; x < 1024; x += 12) {
      g.beginPath(); g.arc(x + 4, 754, 3, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = "#ffffff";
    for (let x = 512; x < 1024; x += 16) {
      g.beginPath(); g.arc(x + 8, 766, 7, 0, Math.PI * 2); g.fill();
    }

    // 6. Socks (with scalloped lace top), leather oxfords, and book from real photo
    g.drawImage(img, 240, 646, 36, 48, 128, 796, 128, 228);
    g.fillStyle = "#faf6ff"; g.fillRect(128, 768, 128, 28);
    g.fillStyle = "rgba(180,165,210,0.45)";
    for (let x = 132; x < 256; x += 12) { g.beginPath(); g.arc(x + 4, 782, 3, 0, Math.PI * 2); g.fill(); }

    g.drawImage(img, 246, 692, 44, 58, 256, 768, 128, 256);
    g.fillStyle = "rgba(25,10,5,0.45)"; g.fillRect(256, 996, 128, 28); // dark sole welt
    g.drawImage(img, 216, 322, 56, 70, 384, 768, 128, 256);

    lisaTex.needsUpdate = true;
  };
  img.src = "/characters/lisa.jpg";
  return lisaTex;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

// Smooth analytical multi-ring anatomical loft with smooth per-vertex normals.
// Each ring: { y, rx, rz, cx?, cz?, fp?, bp?, glute?, ruffleN?, ruffleA?, v }
// Rings MUST be ordered bottom-to-top (ascending y).
function loft(g, rings, { n = 22, front = LU.skin, back = null, col = [1, 1, 1], emi = 0, cap = "" } = {}) {
  const bUV = back || front;
  const R = rings.length;
  const P = Array.from({ length: R }, () => new Array(n));
  const N = Array.from({ length: R }, () => new Array(n));

  for (let r = 0; r < R; r++) {
    const rg = rings[r];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI;
      const c = Math.cos(a), s = Math.sin(a);
      let rx = rg.rx, rz = rg.rz;
      if (rg.ruffleN && rg.ruffleA) {
        const w = Math.sin(a * rg.ruffleN) * rg.ruffleA;
        rx += w; rz += w;
      }
      let x = (rg.cx || 0) + s * rx;
      let z = (rg.cz || 0) + c * rz;
      if (rg.fp && c > 0) z += Math.pow(c, 1.5) * rg.fp;
      if (rg.bp && c < 0) z -= Math.pow(-c, 1.5) * rg.bp;
      // Bilateral glute / shoulder-blade shaping on the rear (-Z) hemisphere
      if (rg.glute && c < 0) {
        const lobeL = Math.exp(-Math.pow((a + Math.PI - 0.52) / 0.50, 2));
        const lobeR = Math.exp(-Math.pow((a - Math.PI + 0.52) / 0.50, 2));
        const cleft = Math.exp(-Math.pow((Math.abs(a) - Math.PI) / 0.16, 2));
        z -= (lobeL + lobeR) * rg.glute - cleft * rg.glute * 0.28;
      }
      P[r][k] = [x, rg.y, z];
    }
  }

  for (let r = 0; r < R; r++) {
    const rD = Math.max(0, r - 1), rU = Math.min(R - 1, r + 1);
    for (let k = 0; k < n; k++) {
      const kL = (k - 1 + n) % n, kR = (k + 1) % n;
      const pL = P[r][kL], pR = P[r][kR], pD = P[rD][k], pU = P[rU][k];
      const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
      const vx = pU[0] - pD[0], vy = pU[1] - pD[1], vz = pU[2] - pD[2];
      const nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
      N[r][k] = norm3(nx, ny, nz);
    }
  }

  for (let r = 0; r < R - 1; r++) {
    const r0 = rings[r], r1 = rings[r + 1];
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const a0 = (k / n) * Math.PI * 2 - Math.PI;
      const a1 = ((k + 1) / n) * Math.PI * 2 - Math.PI;
      const mid = (a0 + a1) * 0.5;
      const away = Math.cos(mid) < 0 && back;
      const uv = away ? bUV : front;
      const u0 = uv[0] + (uv[1] - uv[0]) * (0.5 + 0.5 * Math.sin(a0));
      const u1 = uv[0] + (uv[1] - uv[0]) * (0.5 + 0.5 * Math.sin(a1));
      const v0 = uv[2] + (uv[3] - uv[2]) * r0.v;
      const v1 = uv[2] + (uv[3] - uv[2]) * r1.v;
      g.quadSmooth(
        P[r][k], P[r][k1], P[r + 1][k1], P[r + 1][k],
        N[r][k], N[r][k1], N[r + 1][k1], N[r + 1][k],
        null, col, emi, [u0, u1, v0, v1]
      );
    }
  }

  // Smooth radial cap (no square lids)
  const capRing = (rIdx, up) => {
    const rg = rings[rIdx], ny = up ? 1 : -1;
    const ctr = [rg.cx || 0, rg.y + ny * 0.004, rg.cz || 0];
    const cn = [0, ny, 0];
    const uv = bUV;
    const cu = (uv[0] + uv[1]) * 0.5, cv = (uv[2] + uv[3]) * 0.5;
    for (let k = 0; k < n; k += 2) {
      const k1 = (k + 1) % n, k2 = (k + 2) % n;
      if (up) {
        g.quadSmooth(P[rIdx][k], P[rIdx][k1], P[rIdx][k2], ctr, N[rIdx][k], N[rIdx][k1], N[rIdx][k2], cn, null, col, emi, [cu, cu, cv, cv]);
      } else {
        g.quadSmooth(P[rIdx][k2], P[rIdx][k1], P[rIdx][k], ctr, N[rIdx][k2], N[rIdx][k1], N[rIdx][k], cn, null, col, emi, [cu, cu, cv, cv]);
      }
    }
  };
  if (cap.includes("t")) capRing(R - 1, true);
  if (cap.includes("b")) capRing(0, false);
}

// Sculpted teardrop-dome bilateral bust mesh (parented to chest for independent spring bounce).
function buildBust(g, side) {
  const N = 18;
  // Rings from embedded chest base (t=0) out to softly rounded apex (t=1).
  // Natural teardrop contour: slightly lower center as it projects forward.
  const rings = [
    { z: -0.024, rx: 0.074, ry: 0.073, cy: 0.008, cx: -side * 0.006 },
    { z: 0.002,  rx: 0.075, ry: 0.071, cy: 0.003, cx: -side * 0.003 },
    { z: 0.028,  rx: 0.071, ry: 0.065, cy: -0.004, cx: 0.000 },
    { z: 0.052,  rx: 0.061, ry: 0.054, cy: -0.011, cx: side * 0.002 },
    { z: 0.072,  rx: 0.045, ry: 0.039, cy: -0.017, cx: side * 0.003 },
    { z: 0.086,  rx: 0.025, ry: 0.021, cy: -0.020, cx: side * 0.004 },
    { z: 0.092,  rx: 0.004, ry: 0.004, cy: -0.021, cx: side * 0.004 },
  ];
  const R = rings.length;
  const P = Array.from({ length: R }, () => new Array(N));
  const Norm = Array.from({ length: R }, () => new Array(N));

  for (let r = 0; r < R; r++) {
    const rg = rings[r];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Slight upper-slope sleekness + fuller lower curve
      const yScale = sa > 0 ? 0.90 : 1.08;
      P[r][k] = [rg.cx + ca * rg.rx, rg.cy + sa * rg.ry * yScale, rg.z];
    }
  }
  for (let r = 0; r < R; r++) {
    const rD = Math.max(0, r - 1), rU = Math.min(R - 1, r + 1);
    for (let k = 0; k < N; k++) {
      const kL = (k - 1 + N) % N, kR = (k + 1) % N;
      const pL = P[r][kL], pR = P[r][kR], pD = P[rD][k], pU = P[rU][k];
      const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
      const vx = pU[0] - pD[0], vy = pU[1] - pD[1], vz = pU[2] - pD[2];
      const nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
      Norm[r][k] = r === R - 1 ? norm3(side * 0.08, -0.08, 1) : norm3(nx, ny, nz);
    }
  }

  const uv = LU.bodice;
  const mapU = (x) => {
    const chestX = side * 0.068 + x;
    const f = Math.max(0.05, Math.min(0.95, 0.5 + (chestX / 0.145) * 0.48));
    return uv[0] + (uv[1] - uv[0]) * f;
  };
  const mapV = (y) => {
    const chestY = 0.082 + y;
    const f = Math.max(0.45, Math.min(0.96, 0.50 + (chestY / 0.21) * 0.44));
    return uv[2] + (uv[3] - uv[2]) * f;
  };

  for (let r = 0; r < R - 1; r++) {
    for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N;
      const p0 = P[r][k], p1 = P[r][k1], p2 = P[r + 1][k1], p3 = P[r + 1][k];
      const u0 = mapU((p0[0] + p3[0]) * 0.5), u1 = mapU((p1[0] + p2[0]) * 0.5);
      const v0 = mapV((p0[1] + p1[1]) * 0.5), v1 = mapV((p2[1] + p3[1]) * 0.5);
      g.quadSmooth(
        p0, p1, p2, p3,
        Norm[r][k], Norm[r][k1], Norm[r + 1][k1], Norm[r + 1][k],
        null, [0.97, 0.96, 0.99], 0.06, [u0, u1, v0, v1]
      );
    }
  }
}

// Sculpted 24-sided head with subtle cheekbone/nose/chin relief, smooth normals,
// crisp centered portrait face, and curved multi-segment 3D side bangs.
function buildHead(g) {
  const N = 24, fr = LU.face, hr = LU.hair;
  const rings = [
    [0.000, 0.036, 0.044, 0.00],
    [0.028, 0.060, 0.072, 0.12],
    [0.062, 0.078, 0.088, 0.28],
    [0.105, 0.088, 0.098, 0.48],
    [0.148, 0.090, 0.100, 0.68],
    [0.190, 0.087, 0.096, 0.85],
    [0.228, 0.078, 0.086, 0.94],
    [0.256, 0.058, 0.064, 0.98],
    [0.275, 0.026, 0.030, 1.00],
  ];
  const R = rings.length;
  const P = Array.from({ length: R }, () => new Array(N));
  const Norm = Array.from({ length: R }, () => new Array(N));

  for (let r = 0; r < R; r++) {
    const [y, rx, rz] = rings[r];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2 - Math.PI;
      const ca = Math.cos(a), sa = Math.sin(a);
      let x = sa * rx, z = ca * rz;
      // Subtle facial anatomy relief on the front face hemisphere
      if (ca > 0.2) {
        // Gentle chin point & jaw taper
        if (r <= 2) z += Math.exp(-Math.pow(a / 0.35, 2)) * (r === 1 ? 0.009 : 0.005);
        // Subtle nose bridge & tip
        if (r === 3 || r === 4) z += Math.exp(-Math.pow(a / 0.14, 2)) * (r === 3 ? 0.011 : 0.007);
        // Soft cheekbone fullness
        if (r === 3 || r === 4) {
          const chk = Math.exp(-Math.pow((Math.abs(a) - 0.44) / 0.22, 2));
          z += chk * 0.005; x += Math.sign(sa) * chk * 0.003;
        }
        // Subtle brow arch
        if (r === 5) z += Math.exp(-Math.pow(a / 0.55, 2)) * 0.004;
      } else {
        // Slightly fuller hair crown at the back of the head
        if (r >= 4 && r <= 7) z -= 0.008 * Math.max(0, -ca);
      }
      P[r][k] = [x, y, z];
    }
  }
  for (let r = 0; r < R; r++) {
    const rD = Math.max(0, r - 1), rU = Math.min(R - 1, r + 1);
    for (let k = 0; k < N; k++) {
      const kL = (k - 1 + N) % N, kR = (k + 1) % N;
      const pL = P[r][kL], pR = P[r][kR], pD = P[rD][k], pU = P[rU][k];
      const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
      const vx = pU[0] - pD[0], vy = pU[1] - pD[1], vz = pU[2] - pD[2];
      Norm[r][k] = norm3(ty * vz - tz * vy, tz * vx - tx * vz, tx * vy - ty * vx);
    }
  }

  const FACE_SPAN = 0.88;
  for (let r = 0; r < R - 1; r++) {
    const v0 = rings[r][3], v1 = rings[r + 1][3];
    for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N;
      const a0 = (k / N) * Math.PI * 2 - Math.PI;
      const a1 = ((k + 1) / N) * Math.PI * 2 - Math.PI;
      const mid = (a0 + a1) * 0.5;
      const isFace = Math.abs(mid) < FACE_SPAN && r < 6;
      if (isFace) {
        const fu0 = Math.max(0, Math.min(1, 0.50 + (a0 / FACE_SPAN) * 0.44));
        const fu1 = Math.max(0, Math.min(1, 0.50 + (a1 / FACE_SPAN) * 0.44));
        const u0 = fr[0] + (fr[1] - fr[0]) * fu0, u1 = fr[0] + (fr[1] - fr[0]) * fu1;
        const tv0 = fr[2] + (fr[3] - fr[2]) * (0.04 + v0 * 0.94);
        const tv1 = fr[2] + (fr[3] - fr[2]) * (0.04 + v1 * 0.94);
        g.quadSmooth(
          P[r][k], P[r][k1], P[r + 1][k1], P[r + 1][k],
          Norm[r][k], Norm[r][k1], Norm[r + 1][k1], Norm[r + 1][k],
          null, [1.06, 1.04, 1.04], 0.22, [u0, u1, tv0, tv1]
        );
      } else {
        const u0 = hr[0] + (hr[1] - hr[0]) * (k / N), u1 = hr[0] + (hr[1] - hr[0]) * ((k + 1) / N);
        const tv0 = hr[2] + (hr[3] - hr[2]) * v0, tv1 = hr[2] + (hr[3] - hr[2]) * v1;
        g.quadSmooth(
          P[r][k], P[r][k1], P[r + 1][k1], P[r + 1][k],
          Norm[r][k], Norm[r][k1], Norm[r + 1][k1], Norm[r + 1][k],
          null, [1.06, 1.02, 1.04], 0.08, [u0, u1, tv0, tv1]
        );
      }
    }
  }

  // Rounded crown cap + chin cap
  const crown = [0, 0.281, -0.004], chin = [0, -0.004, 0.004];
  const hcu = (hr[0] + hr[1]) * 0.5, hcv = (hr[2] + hr[3]) * 0.5;
  const scu = (LU.skin[0] + LU.skin[1]) * 0.5, scv = (LU.skin[2] + LU.skin[3]) * 0.5;
  for (let k = 0; k < N; k += 2) {
    const k1 = (k + 1) % N, k2 = (k + 2) % N;
    g.quadSmooth(P[R - 1][k], P[R - 1][k1], P[R - 1][k2], crown, Norm[R - 1][k], Norm[R - 1][k1], Norm[R - 1][k2], [0, 1, 0], null, [1.05, 1, 1.02], 0.08, [hcu, hcu, hcv, hcv]);
    g.quadSmooth(P[0][k2], P[0][k1], P[0][k], chin, Norm[0][k2], Norm[0][k1], Norm[0][k], [0, -1, 0], null, [1, 1, 1], 0.1, [scu, scu, scv, scv]);
  }

  // Curved multi-segment 3D sweeping cheek-framing pink bangs
  for (const s of [-1, 1]) {
    const segs = 6;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs; // 0 = crown temple -> 1 = wispy chin tip
      const y = 0.244 - f * 0.246;
      const arch = Math.sin(f * Math.PI);
      const w = 0.021 * (1 - f * 0.65) + 0.005;
      const cx = s * (0.068 + arch * 0.026 - f * 0.008);
      const cz = 0.054 + arch * 0.018 - f * 0.004;
      const inner = [cx - s * w * 0.55, y, cz + w * 0.72];
      const mid = [cx + s * w * 0.25, y, cz + w * 0.28];
      const outer = [cx + s * w * 0.85, y, cz - w * 0.80];
      pts.push([inner, mid, outer]);
    }
    for (let i = 0; i < segs; i++) {
      const v0 = hr[3] - (hr[3] - hr[2]) * (i / segs);
      const v1 = hr[3] - (hr[3] - hr[2]) * ((i + 1) / segs);
      for (let j = 0; j < 2; j++) {
        const u0 = hr[0] + (hr[1] - hr[0]) * (0.2 + j * 0.3);
        const u1 = hr[0] + (hr[1] - hr[0]) * (0.5 + j * 0.3);
        const a = pts[i + 1][j], b = pts[i + 1][j + 1], c = pts[i][j + 1], d = pts[i][j];
        const nOut = norm3(s * (0.45 + j * 0.4), 0.1, 0.7 - j * 0.4);
        if (s > 0) g.quadSmooth(a, b, c, d, nOut, nOut, nOut, nOut, null, [1.1, 1.03, 1.06], 0.10, [u0, u1, v1, v0]);
        else g.quadSmooth(b, a, d, c, nOut, nOut, nOut, nOut, null, [1.1, 1.03, 1.06], 0.10, [u0, u1, v1, v0]);
      }
    }
  }
}

// Sculpted satin back waist bow (knot + two curved bow loops + two trailing ribbon tails).
function buildBackBow(g) {
  const rb = LU.ribbon;
  // Center satin knot
  loft(g, [
    { y: 0.028, rx: 0.022, rz: 0.018, cz: -0.080, v: 0.1 },
    { y: 0.048, rx: 0.026, rz: 0.022, cz: -0.083, v: 0.5 },
    { y: 0.068, rx: 0.022, rz: 0.018, cz: -0.080, v: 0.9 },
  ], { n: 12, front: rb, emi: 0.10, cap: "tb" });

  // Two sculpted bow loops sweeping left and right
  for (const s of [-1, 1]) {
    const segs = 6;
    const loopPts = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const spread = Math.sin(f * Math.PI);
      const x = s * (0.018 + f * 0.088);
      const z = -0.082 - Math.sin(f * Math.PI * 0.85) * 0.026;
      const hh = 0.012 + spread * 0.028;
      const yMid = 0.048 + (f - 0.3) * 0.008;
      loopPts.push([[x, yMid - hh, z], [x, yMid, z - 0.012 * spread], [x, yMid + hh, z]]);
    }
    for (let i = 0; i < segs; i++) {
      const u0 = rb[0] + (rb[1] - rb[0]) * (i / segs);
      const u1 = rb[0] + (rb[1] - rb[0]) * ((i + 1) / segs);
      for (let j = 0; j < 2; j++) {
        const v0 = rb[2] + (rb[3] - rb[2]) * (j * 0.5);
        const v1 = rb[2] + (rb[3] - rb[2]) * ((j + 1) * 0.5);
        const a = loopPts[i][j], b = loopPts[i + 1][j], c = loopPts[i + 1][j + 1], d = loopPts[i][j + 1];
        const nB = norm3(s * 0.25, j === 0 ? -0.35 : 0.35, -0.9);
        if (s < 0) g.quadSmooth(a, b, c, d, nB, nB, nB, nB, null, [1.08, 1.0, 1.05], 0.10, [u0, u1, v0, v1]);
        else g.quadSmooth(b, a, d, c, nB, nB, nB, nB, null, [1.08, 1.0, 1.05], 0.10, [u0, u1, v0, v1]);
      }
    }

    // Two graceful ribbon tails draping over the back of her pleated skirt
    const tailSegs = 5;
    const tPts = [];
    for (let i = 0; i <= tailSegs; i++) {
      const f = i / tailSegs;
      const x = s * (0.016 + f * 0.058);
      const y = 0.036 - f * 0.165;
      const z = -0.084 - f * 0.072 - Math.sin(f * Math.PI) * 0.012;
      const hw = 0.013 + f * 0.008;
      tPts.push([[x - s * hw, y, z], [x + s * hw, y, z + 0.004]]);
    }
    for (let i = 0; i < tailSegs; i++) {
      const v0 = rb[3] - (rb[3] - rb[2]) * (i / tailSegs);
      const v1 = rb[3] - (rb[3] - rb[2]) * ((i + 1) / tailSegs);
      const a = tPts[i + 1][0], b = tPts[i + 1][1], c = tPts[i][1], d = tPts[i][0];
      const nT = norm3(s * 0.2, 0.25, -0.95);
      if (s < 0) g.quadSmooth(a, b, c, d, nT, nT, nT, nT, null, [1.05, 0.98, 1.03], 0.10, [rb[0], rb[1], v1, v0]);
      else g.quadSmooth(b, a, d, c, nT, nT, nT, nT, null, [1.05, 0.98, 1.03], 0.10, [rb[0], rb[1], v1, v0]);
    }
  }
}

export function makeLisa(scene) {
  const tex = getLisaTex();
  // Clean PS2 per-pixel smooth shaded materials (zero vertex snap, zero 15-bit banding, soft gloss sheen)
  const mat = makeMat({ map: tex, ps2: true, rim: [0.68, 0.50, 0.86], spec: [0.22, 24.0] });
  const matD = makeMat({ map: tex, ps2: true, double: true, rim: [0.62, 0.46, 0.82], spec: [0.30, 28.0] });
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); body.position.y = 0.91; root.add(body);

  // 1. Feminine sculpted hips with bilateral glute contour, white lace undershorts, and high-waist plaid band
  const pelvis = mesh(mat, (g) => {
    loft(g, [
      { y: -0.102, rx: 0.118, rz: 0.088, bp: 0.010, glute: 0.012, v: 0.0 },
      { y: -0.070, rx: 0.150, rz: 0.108, bp: 0.018, glute: 0.026, v: 0.35 },
      { y: -0.032, rx: 0.165, rz: 0.118, bp: 0.020, glute: 0.028, v: 0.72 },
      { y: 0.012,  rx: 0.146, rz: 0.102, bp: 0.010, glute: 0.012, v: 1.0 },
    ], { n: 24, front: LU.lace, emi: 0.08, cap: "b" });
    loft(g, [
      { y: 0.008, rx: 0.145, rz: 0.100, v: 0.0 },
      { y: 0.052, rx: 0.118, rz: 0.084, cz: 0.005, v: 0.14 },
      { y: 0.095, rx: 0.092, rz: 0.070, cz: 0.010, v: 0.28 },
    ], { n: 24, front: LU.skirt, emi: 0.06 });
  }, body);

  // 2. Cinched hourglass waist with arched lower back + satin back waist bow
  const torso = mesh(matD, (g) => {
    loft(g, [
      { y: 0.000, rx: 0.091, rz: 0.069, cz: 0.010, v: 0.0 },
      { y: 0.048, rx: 0.085, rz: 0.065, cz: 0.014, v: 0.14 },
      { y: 0.096, rx: 0.090, rz: 0.069, cz: 0.014, v: 0.28 },
      { y: 0.148, rx: 0.105, rz: 0.078, cz: 0.010, v: 0.42 },
      { y: 0.196, rx: 0.122, rz: 0.087, cz: 0.005, v: 0.54 },
      { y: 0.240, rx: 0.134, rz: 0.092, cz: 0.002, v: 0.64 },
    ], { n: 24, front: LU.bodice, back: LU.knit, emi: 0.07 });
    buildBackBow(g);
  }, body, 0, 0.08, 0);

  // 3. Sculpted ribcage, collarbone, scalloped ruffled lace collar, neck ribbon, and slender neck
  const chest = mesh(mat, (g) => {
    loft(g, [
      { y: -0.010, rx: 0.132, rz: 0.090, v: 0.50 },
      { y: 0.036,  rx: 0.144, rz: 0.094, fp: 0.010, glute: 0.006, v: 0.64 },
      { y: 0.088,  rx: 0.152, rz: 0.094, fp: 0.012, glute: 0.010, v: 0.78 },
      { y: 0.142,  rx: 0.148, rz: 0.086, fp: 0.006, glute: 0.008, v: 0.90 },
      { y: 0.186,  rx: 0.134, rz: 0.070, v: 1.0 },
    ], { n: 24, front: LU.bodice, back: LU.knit, emi: 0.09, cap: "t" });
    // Scalloped ruffled cream-white Victorian lace collar
    loft(g, [
      { y: 0.172, rx: 0.082, rz: 0.068, ruffleN: 12, ruffleA: 0.008, v: 0.1 },
      { y: 0.200, rx: 0.064, rz: 0.056, ruffleN: 12, ruffleA: 0.005, v: 0.5 },
      { y: 0.228, rx: 0.044, rz: 0.043, v: 0.9 },
    ], { n: 24, front: LU.lace, emi: 0.14 });
    // Small satin neck ribbon collar band
    loft(g, [
      { y: 0.214, rx: 0.042, rz: 0.042, v: 0.2 },
      { y: 0.232, rx: 0.040, rz: 0.040, v: 0.8 },
    ], { n: 18, front: LU.ribbon, emi: 0.10 });
    // Slender smooth neck
    loft(g, [
      { y: 0.220, rx: 0.036, rz: 0.036, v: 0.15 },
      { y: 0.265, rx: 0.034, rz: 0.035, v: 0.55 },
      { y: 0.308, rx: 0.033, rz: 0.034, v: 0.95 },
    ], { n: 18, front: LU.skin, emi: 0.11 });
  }, torso, 0, 0.23, 0);

  // 3b. Independent bilateral spring-physics bust meshes parented to chest
  const bustL = mesh(mat, (g) => buildBust(g, -1), chest, -0.066, 0.082, 0.066);
  const bustR = mesh(mat, (g) => buildBust(g, 1), chest, 0.066, 0.082, 0.066);
  bustL.rotation.set(0.08, -0.18, 0);
  bustR.rotation.set(0.08, 0.18, 0);

  const head = mesh(matD, buildHead, chest, 0, 0.28, 0);
  head.scale.setScalar(1.13);

  // 4. Slender 14-sided sculpted arms with ruffled lace cuffs and contoured hands
  const arm = (sx) => {
    const up = mesh(mat, (g) => {
      loft(g, [
        { y: -0.260, rx: 0.033, rz: 0.033, v: 0.15 },
        { y: -0.175, rx: 0.036, rz: 0.036, v: 0.45 },
        { y: -0.085, rx: 0.041, rz: 0.040, v: 0.76 },
        { y: 0.000,  rx: 0.046, rz: 0.044, v: 1.0 },
      ], { n: 14, front: LU.knit, emi: 0.08, cap: "t" });
    }, chest, sx * 0.168, 0.162, 0);
    const lo = mesh(mat, (g) => {
      loft(g, [
        { y: -0.230, rx: 0.025, rz: 0.025, v: 0.1 },
        { y: -0.150, rx: 0.029, rz: 0.029, v: 0.42 },
        { y: -0.070, rx: 0.032, rz: 0.032, v: 0.72 },
        { y: 0.000,  rx: 0.033, rz: 0.033, v: 0.96 },
      ], { n: 14, front: LU.knit, emi: 0.08 });
      // Scalloped cream lace wrist cuff
      loft(g, [
        { y: -0.252, rx: 0.034, rz: 0.034, ruffleN: 8, ruffleA: 0.003, v: 0.15 },
        { y: -0.228, rx: 0.030, rz: 0.030, v: 0.55 },
        { y: -0.212, rx: 0.027, rz: 0.027, v: 0.9 },
      ], { n: 16, front: LU.lace, emi: 0.14 });
    }, up, 0, -0.26, 0);
    const hand = mesh(mat, (g) => {
      loft(g, [
        { y: -0.082, rx: 0.013, rz: 0.009, v: 0.05 },
        { y: -0.055, rx: 0.022, rz: 0.014, v: 0.38 },
        { y: -0.028, rx: 0.026, rz: 0.018, v: 0.70 },
        { y: 0.000,  rx: 0.022, rz: 0.019, v: 0.98 },
      ], { n: 12, front: LU.skin, emi: 0.12, cap: "b" });
      // Sculpted thumb
      loft(g, [
        { y: -0.054, rx: 0.007, rz: 0.007, cx: -sx * 0.024, cz: 0.012, v: 0.2 },
        { y: -0.024, rx: 0.009, rz: 0.009, cx: -sx * 0.018, cz: 0.006, v: 0.8 },
      ], { n: 8, front: LU.skin, emi: 0.12, cap: "b" });
    }, lo, 0, -0.24, 0);
    return [up, lo, hand];
  };

  // 5. Shapely 20-sided legs: smooth thighs, bare knee peek, ruffled lace-top socks, slim ankles, heeled oxfords
  const leg = (sx) => {
    const up = mesh(mat, (g) => {
      loft(g, [
        { y: -0.430, rx: 0.046, rz: 0.048, v: 0.05 },
        { y: -0.350, rx: 0.054, rz: 0.057, fp: 0.005, v: 0.24 },
        { y: -0.245, rx: 0.064, rz: 0.068, fp: 0.009, bp: 0.006, v: 0.48 },
        { y: -0.125, rx: 0.074, rz: 0.080, bp: 0.013, v: 0.76 },
        { y: 0.000,  rx: 0.079, rz: 0.084, bp: 0.015, v: 1.0 },
      ], { n: 20, front: LU.skin, emi: 0.12 });
    }, pelvis, sx * 0.084, -0.04, 0);
    const lo = mesh(mat, (g) => {
      // Bare knee peek
      loft(g, [
        { y: -0.064, rx: 0.045, rz: 0.047, v: 0.1 },
        { y: -0.028, rx: 0.047, rz: 0.050, fp: 0.004, v: 0.55 },
        { y: 0.000,  rx: 0.046, rz: 0.048, v: 0.95 },
      ], { n: 20, front: LU.skin, emi: 0.12 });
      // Ruffled lace cuff at top of knee-high sock
      loft(g, [
        { y: -0.072, rx: 0.049, rz: 0.051, v: 0.15 },
        { y: -0.050, rx: 0.052, rz: 0.054, ruffleN: 10, ruffleA: 0.003, v: 0.85 },
      ], { n: 20, front: LU.lace, emi: 0.14 });
      // Ribbed knee-high sock over shapely calf tapering to slim ankle
      loft(g, [
        { y: -0.390, rx: 0.030, rz: 0.033, v: 0.02 },
        { y: -0.320, rx: 0.036, rz: 0.039, bp: 0.006, v: 0.24 },
        { y: -0.235, rx: 0.047, rz: 0.051, bp: 0.016, v: 0.50 },
        { y: -0.145, rx: 0.052, rz: 0.056, bp: 0.017, v: 0.76 },
        { y: -0.068, rx: 0.048, rz: 0.050, v: 0.98 },
      ], { n: 20, front: LU.sock, emi: 0.08 });
    }, up, 0, -0.43, 0);
    const foot = mesh(mat, (g) => {
      // Contoured low block heel
      loft(g, [
        { y: -0.064, rx: 0.026, rz: 0.026, cz: -0.038, v: 0.05 },
        { y: -0.032, rx: 0.031, rz: 0.032, cz: -0.036, v: 0.40 },
      ], { n: 12, front: LU.shoe, emi: 0.06, cap: "b" });
      // Sleek tapered brown leather oxford boot with curved toe box & ankle collar
      loft(g, [
        { y: -0.056, rx: 0.040, rz: 0.090, cz: 0.040, v: 0.08 },
        { y: -0.036, rx: 0.043, rz: 0.094, cz: 0.042, v: 0.30 },
        { y: -0.014, rx: 0.039, rz: 0.078, cz: 0.028, v: 0.58 },
        { y: 0.006,  rx: 0.034, rz: 0.050, cz: -0.002, v: 0.82 },
        { y: 0.022,  rx: 0.034, rz: 0.039, cz: -0.008, v: 0.98 },
      ], { n: 16, front: LU.shoe, emi: 0.08, cap: "tb" });
    }, lo, 0, -0.39, 0);
    return [up, lo, foot];
  };

  const [armL, elbL, handL] = arm(-1), [armR, elbR, handR] = arm(1);
  const [legL, kneeL, footL] = leg(-1), [legR, kneeR, footR] = leg(1);

  // Hardcover library book carried in her right hand
  mesh(mat, (g) => {
    const r = LU.book;
    g.quad([-0.03, -0.14, 0.11], [0.03, -0.14, 0.11], [0.03, 0.13, 0.11], [-0.03, 0.13, 0.11], null, [1, 1, 1], 0.1, r);
    g.quad([0.03, -0.14, -0.11], [-0.03, -0.14, -0.11], [-0.03, 0.13, -0.11], [0.03, 0.13, -0.11], null, [1, 1, 1], 0.1, r);
    g.quad([0.03, -0.14, 0.11], [0.03, -0.14, -0.11], [0.03, 0.13, -0.11], [0.03, 0.13, 0.11], null, [1, 1, 1], 0.1, r);
    g.quad([-0.03, -0.14, -0.11], [-0.03, -0.14, 0.11], [-0.03, 0.13, 0.11], [-0.03, 0.13, -0.11], null, [1, 1, 1], 0.1, r);
    g.quad([-0.03, 0.13, 0.11], [0.03, 0.13, 0.11], [0.03, 0.13, -0.11], [-0.03, 0.13, -0.11], null, [1, 1, 1], 0.12, LU.lace);
  }, handR, 0, -0.06, 0.05);

  // Charm of the Apocrypha (shines red above her bust)
  const charm = mesh(GLOW, (g) => {
    g.quad([-0.044, 0.12, 0.138], [0.044, 0.12, 0.138], [0.044, 0.205, 0.138], [-0.044, 0.205, 0.138], T.sigil, [1, 0.18, 0.18], 1);
  }, chest);
  const palms = mesh(GLOW, (g) => g.card(0, -0.3, 0, 0.65, 0.65, T.glow, [0.85, 0.35, 1]), root, 0, 1.24, 0.5);

  // Curved 3D slash ribbon for melee book swings, tilted per combo hit.
  const slashMat = makeMat({ unlit: true });
  const slash = mesh(slashMat, (g) => {
    const N = 12, r0 = 0.65, r1 = 1.65;
    for (let i = 0; i < N; i++) {
      const a0 = -1.15 + i / N * 2.3, a1 = -1.15 + (i + 1) / N * 2.3;
      const w0 = Math.sin(i / N * Math.PI), w1 = Math.sin((i + 1) / N * Math.PI);
      const R0a = r0 + (r1 - r0) * (1 - w0) * 0.45, R0b = r0 + (r1 - r0) * (1 - w1) * 0.45;
      g.quad(
        [Math.sin(a0) * R0a, 0, Math.cos(a0) * R0a],
        [Math.sin(a1) * R0b, 0, Math.cos(a1) * R0b],
        [Math.sin(a1) * r1, 0, Math.cos(a1) * r1],
        [Math.sin(a0) * r1, 0, Math.cos(a0) * r1],
        T.white, [1, 1, 1], 1
      );
    }
  }, root, 0, 1.08, 0.15);
  slash.visible = false;

  const shadow = mesh(SHADOW, (g) => g.quad([-0.55, 0, 0.55], [0.55, 0, 0.55], [0.55, 0, -0.55], [-0.55, 0, -0.55], T.glow, [0.72, 0.72, 0.72], 1), scene);

  // 6. High-res 32-pleat skater plaid skirt (32x8 = 512 tris) with scalloped lace hem & leg collision
  const skirt = new Cloth({
    cols: 32, rows: 8, ring: true, anchor: pelvis, uv: LU.skirt, col: [1.05, 1.04, 1.06], stiff: 0.34, len: 0.068, mat: matD,
    rest: (c, r, o) => {
      const frac = r / 7;
      const a = c / 32 * Math.PI * 2;
      const pleat = Math.cos(c * Math.PI) * 0.015 * frac;
      const R = 0.145 + frac * 0.258 + pleat;
      o.set(Math.sin(a) * R, 0.072 - frac * 0.425, Math.cos(a) * R * 0.94);
    },
  });

  // 7. Three-part lush layered pink-streaked wavy hair (16x9 back + 6x7 left/right shoulder locks)
  const hairMain = new Cloth({
    cols: 16, rows: 9, ring: false, anchor: head, uv: LU.hair, col: [1.08, 1.04, 1.06], stiff: 0.17, len: 0.075, mat: matD,
    rest: (c, r, o) => {
      const f = c / 15 - 0.5;
      const frac = r / 8;
      const vTaper = 1 - Math.pow(frac, 1.45) * 0.38;
      const a = f * 2.95 * vTaper;
      const wave = Math.sin(frac * 7.2 + Math.abs(f) * 3.8) * 0.013;
      const R = 0.096 + frac * 0.082 + wave;
      const vDrop = (1 - Math.abs(f) * 0.55) * 0.555 * frac;
      o.set(Math.sin(a) * R, 0.218 - vDrop - frac * 0.072, -Math.cos(a) * R - frac * 0.075);
    },
  });
  const makeSideLock = (sx) => new Cloth({
    cols: 6, rows: 7, ring: false, anchor: head, uv: LU.hair, col: [1.10, 1.04, 1.08], stiff: 0.20, len: 0.068, mat: matD,
    rest: (c, r, o) => {
      const f = c / 5, frac = r / 6, taper = 1 - frac * 0.48;
      const x = sx * (0.090 + frac * 0.056 + (f - 0.5) * 0.038 * taper);
      const z = 0.042 - f * 0.056 + Math.sin(frac * 5.4) * 0.013;
      o.set(x, 0.212 - frac * 0.355, z);
    },
  });
  const hairL = makeSideLock(-1), hairR = makeSideLock(1);

  // 8. Sleek split starry Cloak of Darkness streamers framing her waist bow and pleated skirt
  const makeCloakWing = (sx) => new Cloth({
    cols: 6, rows: 8, ring: false, anchor: chest, uv: LU.cloak, col: [0.86, 0.80, 1.08], stiff: 0.15, len: 0.135, mat: matD,
    rest: (c, r, o) => {
      const f = c / 5, frac = r / 7;
      const spread = 0.048 + frac * 0.185;
      const x = sx * (spread + f * (0.145 + frac * 0.105));
      o.set(x, 0.182 - frac * 0.84, -0.115 - frac * 0.145 - f * 0.018);
    },
  });
  const cloakL = makeCloakWing(-1), cloakR = makeCloakWing(1);

  const cloths = [skirt, hairMain, hairL, hairR, cloakL, cloakR];
  scene.add(skirt.mesh, hairMain.mesh, hairL.mesh, hairR.mesh, cloakL.mesh, cloakR.mesh);

  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  const _cw = new THREE.Vector3(), _prevCw = new THREE.Vector3(), _velW = new THREE.Vector3(), _prevVelW = new THREE.Vector3();
  const _accLocal = new THREE.Vector3(), _invQ = new THREE.Quaternion();
  const legCaps = [new Float32Array(7), new Float32Array(7), new Float32Array(7), new Float32Array(7)];
  function writeCap(arr, a, b, rad) { arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z; arr[6] = rad; }

  // Damped harmonic spring-mass bounce state for left & right bust (independent phase & natural recoil)
  const bustPhys = {
    fresh: true,
    prevOnGround: true,
    prevFlip: false,
    L: { y: 0, vy: 0, x: 0, vx: 0 },
    R: { y: 0, vy: 0, x: 0, vx: 0 },
  };
  function resetBust() {
    bustPhys.fresh = true;
    bustPhys.L.y = bustPhys.L.vy = bustPhys.L.x = bustPhys.L.vx = 0;
    bustPhys.R.y = bustPhys.R.vy = bustPhys.R.x = bustPhys.R.vx = 0;
  }

  const J = {
    legL: 0, legR: 0, kneeL: 0, kneeR: 0, footL: 0, footR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, handL: 0, handR: 0, armLz: 0, armRz: 0,
    lean: 0, spread: 0, twist: 0, spine: 0, chestR: 0, hipY: 0, hipR: 0, headX: 0, headY: 0, headR: 0, drop: 0, sway: 0, roll: 0,
  };
  const K = { ...J };
  let yaw = Math.PI / 2, phase = 0, idle = 0;

  // Expressive idle animations: playful glance over shoulder, brushing pink hair back, reading, stretching, hip tap.
  const FIDGET = [
    [3.4, (p, t, f) => { f("twist", 0.55); f("headY", 0.95); f("headR", -0.12); f("hipR", 0.14); f("sway", 0.04); f("armL", 0.15); f("armLz", 0.48); f("elbL", -1.25); }],
    [2.4, (p, t, f) => { f("armL", -0.45); f("elbL", -2.4 + Math.sin(t * 9) * 0.08); f("armLz", 0.28); f("headR", -0.16); f("headY", -0.22); f("hipR", -0.09); }],
    [3.8, (p, t, f) => { f("armR", -0.75); f("elbR", -1.75); f("handR", 0.3); f("headX", 0.38); f("headY", 0.22); f("spine", 0.08); if (p > 0.45 && p < 0.65) { f("armL", -0.7); f("elbL", -1.7); f("armLz", -0.25); } }],
    [2.6, (p, t, f) => { f("armL", -2.9); f("armLz", 0.25); f("elbL", -0.25); f("spine", -0.24); f("headX", -0.22); f("footL", 0.5); f("footR", 0.5); f("drop", -0.05); }],
    [3.0, (p, t, f) => { f("armL", 0.2); f("armLz", 0.55); f("elbL", -1.35); f("hipR", 0.13); f("sway", 0.035); f("legL", -0.22); f("kneeL", 0.12); f("footL", -0.12 - Math.max(0, Math.sin(t * 10)) * 0.4); }],
  ];
  const REST = 2.8, EVERY = 6.2;

  function update(e, has, dt, t, wind, camQ, hide, groundY = e.y) {
    const sp = Math.hypot(e.vx, e.vz);
    let turn = e.dead ? 0 : (e.dir - yaw) % 6.2832;
    if (turn > 3.1416) turn -= 6.2832; else if (turn < -3.1416) turn += 6.2832;
    yaw += turn * Math.min(1, dt * 14);

    for (const k in K) K[k] = 0;
    let still = false, flipAngle = 0, skirtFlare = 0;
    if (e.dead) {
      K.lean = -1.45; K.drop = 0.6; K.spread = 1.1; K.kneeL = 0.5; K.headX = -0.3; K.footL = K.footR = 0.5;
    } else if (e.hang === 1) {
      const sw = Math.sin(t * 2.3) * 0.08;
      K.armL = K.armR = -3.05; K.armLz = K.armRz = 0.06; K.elbL = K.elbR = -0.08; K.handL = K.handR = -0.5;
      K.legL = 0.1 + sw; K.legR = 0.02 - sw; K.kneeL = 0.25; K.kneeR = 0.4; K.footL = K.footR = 0.5; K.headX = -0.35; K.spine = -0.06;
    } else if (e.hang === 2) {
      const p = Math.min(1, e.hangT / 0.5);
      K.armL = K.armR = -3.05 + p * 3.3; K.elbL = K.elbR = -1.5 * Math.sin(p * Math.PI); K.armLz = K.armRz = 0.2;
      K.legL = -1.5 * Math.sin(p * Math.PI); K.kneeL = 1.7 * Math.sin(p * Math.PI); K.legR = 0.3 * (1 - p); K.kneeR = 0.3;
      K.lean = 0.5 * Math.sin(p * Math.PI); K.headX = -0.2;
    } else if (e.dashT > 0) {
      K.lean = 0.92; K.legL = -1.0; K.legR = 0.7; K.kneeR = 0.9; K.armL = 1.2; K.armR = 1.2; K.footL = K.footR = 0.6; K.headX = -0.4;
      skirtFlare = 0.22;
    } else if (e.flipT > 0 && !e.onGround) {
      const p = 1 - e.flipT / 0.52;
      flipAngle = p * Math.PI * 2;
      skirtFlare = Math.sin(p * Math.PI) * 1.25;
      K.legL = -1.35; K.legR = -1.05; K.kneeL = 1.75; K.kneeR = 1.55;
      K.armL = -1.4; K.armR = -1.2; K.spread = 0.7; K.elbL = K.elbR = -0.9;
      K.footL = K.footR = 0.7; K.spine = 0.35; K.headX = 0.25;
    } else if (!e.onGround) {
      if (e.vy > 0) { K.legL = -1.1; K.kneeL = 1.4; K.legR = 0.25; K.kneeR = 0.5; K.armL = -2.5; K.armR = -0.6; K.lean = 0.12; K.footL = K.footR = 0.5; K.spine = -0.1; }
      else { K.legL = -0.35; K.legR = 0.3; K.kneeL = 0.3; K.kneeR = 0.6; K.spread = 1.2; K.lean = -0.08; K.footL = K.footR = 0.3; K.headX = 0.2; K.elbL = K.elbR = -0.5; skirtFlare = 0.12; }
    } else if (sp > 0.6) {
      const a = Math.min(1, sp / 7), s = Math.sin(phase += sp * dt * 1.55), c = Math.cos(phase), c2 = Math.cos(phase * 2);
      K.legL = -s * 0.85 * a; K.legR = s * 0.85 * a;
      K.kneeL = (0.12 + Math.max(0, c) * 1.15) * a; K.kneeR = (0.12 + Math.max(0, -c) * 1.15) * a;
      K.footL = -(K.legL + K.kneeL) * 0.45 + Math.max(0, c) * 0.5 * a; K.footR = -(K.legR + K.kneeR) * 0.45 + Math.max(0, -c) * 0.5 * a;
      K.hipY = s * 0.28 * a; K.hipR = c * 0.13 * a; K.twist = -s * 0.38 * a; K.sway = s * 0.032 * a; K.chestR = -c * 0.08 * a;
      K.armL = s * 0.85 * a; K.elbL = -0.55 - Math.max(0, -s) * 0.72 * a; K.handL = -0.25; K.armLz = 0.08;
      K.armR = -s * 0.32 * a; K.elbR = -1.05 + s * 0.15; K.armRz = 0.1;
      K.lean = 0.07 + 0.09 * a; K.spine = 0.04 * a + c2 * 0.03; K.headY = s * 0.18 * a; K.headX = -c2 * 0.03;
      K.drop = (0.5 - 0.5 * c2) * 0.048 * a;
      K.roll = Math.max(-0.22, Math.min(0.22, -turn * 0.5));
    } else {
      still = true;
      const br = Math.sin(t * 1.7), w = Math.sin(t * 0.42) * 0.65 + 0.35;
      const wl = Math.max(0, w), wr = Math.max(0, -w);
      K.spine = -0.05 + br * 0.025; K.drop = 0.008 + br * 0.006; K.armLz = 0.07 + br * 0.015; K.armRz = 0.06;
      K.hipR = w * 0.12; K.sway = w * 0.032; K.chestR = -w * 0.09; K.headR = w * 0.05;
      K.legL = -wl * 0.18; K.kneeL = wl * 0.32; K.footL = wl * 0.14; K.legR = -wr * 0.18; K.kneeR = wr * 0.32; K.footR = wr * 0.14;
      K.elbR = -1.12; K.armR = 0.12; K.elbL = -0.22 - br * 0.03;
      K.headY = Math.sin(t * 0.31) * 0.24 + Math.sin(t * 0.83 + 1) * 0.08; K.headX = Math.sin(t * 0.5) * 0.04;
    }
    if (e.stun > 0 && !e.dead) { K.lean = -0.4; K.spread = 0.9; K.headX = -0.3; }
    if (e.castT > 0) { K.armL = -1.55; K.armR = -1.55; K.elbL = 0; K.elbR = 0; K.spread = 0; K.armLz = K.armRz = 0; K.spine = -0.08; }
    if (e.atkT > 0) {
      const dur = e.atkDur || ATK_TIME, p = Math.max(0, Math.min(1, 1 - e.atkT / dur)), q = p < 0.45 ? p / 0.45 : 1;
      const kind = e.atkKind || 0;
      if (kind === 0) {
        K.armR = -1.6 + q * 0.3; K.armRz = 1.2 - q * 2.1; K.elbR = -0.35; K.handR = -0.3 + q * 0.6;
        K.twist = 0.55 - q * 1.15; K.hipY = -0.18 + q * 0.36; K.lean += 0.16;
      } else if (kind === 1) {
        K.armR = -1.45 - q * 0.2; K.armRz = -0.9 + q * 2.2; K.elbR = -0.25; K.handR = 0.3 - q * 0.6;
        K.twist = -0.65 + q * 1.3; K.hipY = 0.22 - q * 0.44; K.lean += 0.2;
      } else if (kind === 2) {
        K.armR = -3.1 + q * 3.9; K.armL = -2.4 + q * 2.6; K.elbR = -0.15; K.handR = -0.5 + q * 1.1;
        K.spine = -0.28 + q * 0.55; K.lean += 0.26 * q; K.drop += 0.08 * q;
      } else {
        K.armR = -2.5 + q * 3.1; K.armRz = 0.7 - q * 1.3; K.elbR = -0.2;
        K.twist = 0.7 - q * 1.5; K.lean += 0.22;
      }
    }
    still = still && e.atkT <= 0 && e.castT <= 0 && e.stun <= 0;
    idle = still ? idle + dt : 0;
    if (idle > REST) {
      const u = idle - REST, f = FIDGET[Math.floor(u / EVERY) % FIDGET.length], q = u % EVERY;
      if (q < f[0]) {
        let w = Math.min(1, q / 0.35, (f[0] - q) / 0.35); w = w * w * (3 - 2 * w);
        f[1](q / f[0], t, (k, v) => { K[k] += (v - K[k]) * w; });
      }
    }
    const rate = Math.min(1, dt * (e.atkT > 0 || e.hang || e.flipT > 0 ? 40 : 18));
    for (const k in J) J[k] += (K[k] - J[k]) * rate;

    root.position.set(e.x, e.y, e.z);
    root.rotation.y = yaw;
    body.position.set(J.sway, 0.91 - J.drop, 0);
    body.rotation.x = J.lean + flipAngle; body.rotation.z = J.roll;
    pelvis.rotation.y = J.hipY; pelvis.rotation.z = J.hipR;
    torso.rotation.y = J.twist * 0.5; torso.rotation.x = J.spine * 0.5; torso.rotation.z = -J.hipR * 0.5;
    chest.rotation.y = J.twist * 0.5; chest.rotation.x = J.spine * 0.5; chest.rotation.z = J.chestR;
    head.rotation.set(J.headX - (J.lean + J.spine) * 0.5, J.headY, J.headR - J.roll * 0.6);
    legL.rotation.x = J.legL; legR.rotation.x = J.legR; kneeL.rotation.x = J.kneeL; kneeR.rotation.x = J.kneeR; footL.rotation.x = J.footL; footR.rotation.x = J.footR;
    armL.rotation.x = J.armL; armR.rotation.x = J.armR; elbL.rotation.x = J.elbL; elbR.rotation.x = J.elbR; handL.rotation.x = J.handL; handR.rotation.x = J.handR;
    armL.rotation.z = -J.spread - J.armLz; armR.rotation.z = J.spread + J.armRz;

    const shroud = e.cloakT > 0, blink = hide || (e.inv > 0 && !shroud && ((t * 22) | 0) % 2 === 0);
    const tint = shroud ? 0.16 + 0.06 * Math.sin(t * 30) : 1;
    mat.uniforms.uTint.value.setRGB(tint, tint * (shroud ? 0.8 : 1), shroud ? tint * 2.2 : 1);
    matD.uniforms.uTint.value.copy(mat.uniforms.uTint.value);
    root.visible = skirt.mesh.visible = hairMain.mesh.visible = hairL.mesh.visible = hairR.mesh.visible = !blink;
    cloakL.mesh.visible = cloakR.mesh.visible = has.cloak && !blink;
    charm.visible = has.charm;
    palms.visible = e.castT > 0;

    const dur = e.atkDur || ATK_TIME, ap = e.atkT > 0 ? 1 - e.atkT / dur : -1;
    if (!blink && ap >= 0.14 && ap <= 0.82) {
      const kind = e.atkKind || 0, fade = 1 - Math.abs((ap - 0.44) / 0.38);
      const sc = kind === 2 ? 1.28 : kind === 1 ? 1.1 : 1.0;
      slash.visible = true;
      slash.position.set(0, kind === 2 ? 1.18 : 1.05, 0.15);
      slash.scale.set(kind === 1 ? -sc : sc, sc, sc);
      slash.rotation.set(kind === 2 ? (ap - 0.45) * 1.6 : 0.1, (ap - 0.45) * (kind === 1 ? 1.2 : -1.2), kind === 2 ? Math.PI / 2 : kind === 3 ? 0.65 : kind === 1 ? -0.18 : 0.15);
      const b = Math.max(0.15, fade);
      if (kind === 2) slashMat.uniforms.uTint.value.setRGB(1.0 * b, 0.82 * b, 0.35 * b);
      else if (kind === 3) slashMat.uniforms.uTint.value.setRGB(0.55 * b, 0.92 * b, 1.0 * b);
      else slashMat.uniforms.uTint.value.setRGB(0.88 * b, 0.55 * b, 1.0 * b);
    } else slash.visible = false;

    const h = Math.max(0, e.y - groundY);
    shadow.visible = !e.dead && h < 10;
    if (shadow.visible) {
      shadow.position.set(e.x, groundY + 0.03, e.z);
      const s = Math.max(0.35, 1.05 - h * 0.08);
      shadow.scale.set(s, 1, s);
    }

    root.updateMatrixWorld(true);
    if (palms.visible) palms.quaternion.copy(root.quaternion).invert().multiply(camQ);

    // Update bilateral spring-physics bust bounce from chest world acceleration + stride + landings
    chest.getWorldPosition(_cw);
    if (bustPhys.fresh || dt <= 0.0001 || _cw.distanceTo(_prevCw) > 1.2) {
      _prevCw.copy(_cw); _velW.set(0, 0, 0); _prevVelW.set(0, 0, 0);
      bustPhys.fresh = false;
    } else {
      const sdt = Math.min(dt, 0.033);
      _velW.subVectors(_cw, _prevCw).divideScalar(sdt);
      _accLocal.subVectors(_velW, _prevVelW).divideScalar(sdt);
      chest.getWorldQuaternion(_invQ).invert();
      _accLocal.applyQuaternion(_invQ);
      _prevCw.copy(_cw);
      _prevVelW.copy(_velW);

      const ay = Math.max(-28, Math.min(28, _accLocal.y));
      const ax = Math.max(-22, Math.min(22, _accLocal.x));
      // Extra impulses on landing, jump launch, double-jump flip, and heavy book swings
      let kickY = 0;
      if (e.onGround && !bustPhys.prevOnGround) kickY -= 0.42;
      if (!e.onGround && bustPhys.prevOnGround && e.vy > 2) kickY += 0.28;
      const inFlip = e.flipT > 0 && !e.onGround;
      if (inFlip && !bustPhys.prevFlip) kickY += 0.36;
      const runAmp = e.onGround && sp > 0.6 ? Math.min(1, sp / 7) : 0;
      const breath = Math.sin(t * 1.7) * 0.0022;

      const stepSide = (st, sign) => {
        // Subtle staggered stride phase between left and right sides for natural motion
        const strideForceY = runAmp * Math.sin(phase * 2 + sign * 0.32) * 3.8;
        const strideForceX = runAmp * Math.cos(phase + sign * 0.25) * 1.6 + (e.atkT > 0 ? sign * 1.8 : 0);
        const kY = 235, cY = 7.4;
        const kX = 190, cX = 8.2;
        st.vy += (-ay * 0.048 + strideForceY - kY * st.y - cY * st.vy) * sdt + kickY;
        st.vx += (-ax * 0.036 + strideForceX - kX * st.x - cX * st.vx) * sdt;
        st.y = Math.max(-0.020, Math.min(0.020, st.y + st.vy * sdt));
        st.x = Math.max(-0.014, Math.min(0.014, st.x + st.vx * sdt));
      };
      stepSide(bustPhys.L, -1);
      stepSide(bustPhys.R, 1);
      bustPhys.prevOnGround = !!e.onGround;
      bustPhys.prevFlip = inFlip;

      const applyBust = (bm, st, sign) => {
        const dy = st.y + breath;
        const dx = st.x;
        bm.position.set(sign * 0.066 + dx * 0.85, 0.082 + dy, 0.066 + Math.abs(dy) * 0.12);
        bm.rotation.set(0.08 - dy * 13.5, sign * 0.18 + dx * 9.5, -dx * 10.0);
        bm.scale.set(1 - dy * 2.2, 1 + dy * 3.4, 1 - dy * 1.4);
      };
      applyBust(bustL, bustPhys.L, -1);
      applyBust(bustR, bustPhys.R, 1);
      bustL.updateMatrixWorld(true);
      bustR.updateMatrixWorld(true);
    }

    // Dynamic leg capsules keep the 32-pleat plaid skirt wrapping cleanly around her thighs/knees.
    legL.getWorldPosition(_p0); kneeL.getWorldPosition(_p1); footL.getWorldPosition(_p2);
    writeCap(legCaps[0], _p0, _p1, 0.094); writeCap(legCaps[1], _p1, _p2, 0.078);
    legR.getWorldPosition(_p0); kneeR.getWorldPosition(_p1); footR.getWorldPosition(_p2);
    writeCap(legCaps[2], _p0, _p1, 0.094); writeCap(legCaps[3], _p1, _p2, 0.078);

    skirt.update(dt, wind, legCaps, skirtFlare);
    hairMain.update(dt, wind);
    hairL.update(dt, wind * 0.8);
    hairR.update(dt, wind * 0.8);
    if (has.cloak) { cloakL.update(dt, wind); cloakR.update(dt, wind); }
  }

  return {
    root, update,
    reset() { for (const c of cloths) c.reset(); resetBust(); yaw = Math.PI / 2; idle = 0; },
    shift(dx, dy, dz) { for (const c of cloths) c.shift(dx, dy, dz); _prevCw.x += dx; _prevCw.y += dy; _prevCw.z += dz; },
  };
}
