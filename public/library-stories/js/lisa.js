// Lisa. High-resolution character texture built directly from her photograph
// (/characters/lisa.jpg), projected onto a sculpted, curvy PS1/early-PS2
// heroine rig: lofted hourglass waist and bust, shapely legs with knee-high
// socks and heeled oxfords, sculpted forward-facing head with pink bangs,
// three-part layered flowing hair, pleated plaid skirt with white lace hem
// and zero-clip leg collision, sleek split starry cloak mantle, and a
// 360-degree double-jump somersault with skirt flare.

import { THREE, T, mesh, makeMat, Cloth, GLOW, SHADOW } from "./gfx.js";

export const ATK_TIME = 0.28;

// Dedicated 512x512 UV regions on Lisa's own high-res character sheet.
const uvBox = (x, y, w, h) => [(x + 1) / 512, (x + w - 1) / 512, 1 - (y + h - 1) / 512, 1 - (y + 1) / 512];
const LU = {
  face: uvBox(0, 0, 256, 256),       // Crisp 256x256 portrait face
  hair: uvBox(256, 0, 256, 256),     // Wavy pink-streaked brunette hair
  bodice: uvBox(0, 256, 128, 128),   // Ruffled cream blouse + open plum cardigan
  knit: uvBox(128, 256, 128, 128),   // Fitted plum/violet cardigan knit
  skirt: uvBox(256, 256, 256, 128),  // Crisp plaid tartan + white lace petticoat hem
  skin: uvBox(0, 384, 64, 128),      // Smooth warm shaded skin
  sock: uvBox(64, 384, 64, 128),     // Ribbed slouched knee-high sock + lace cuff
  shoe: uvBox(128, 384, 64, 128),    // Rich brown leather oxford
  book: uvBox(192, 384, 64, 128),    // Hardcover library book
  lace: uvBox(256, 384, 128, 128),   // Delicate cream-white lace undershorts / collar
  cloak: uvBox(384, 384, 128, 128),  // Twilight violet starry mantle fabric
};

// Paints Lisa's dedicated 512x512 texture sheet from /characters/lisa.jpg.
// Renders clean fallback colors immediately, then upgrades live when the photo loads.
let lisaTex = null;
function getLisaTex() {
  if (lisaTex) return lisaTex;
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");

  const paintBase = () => {
    g.fillStyle = "#e8c4b2"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#c9858d"; g.fillRect(256, 0, 256, 256);
    g.fillStyle = "#eeeae4"; g.fillRect(0, 256, 128, 128);
    g.fillStyle = "#5c3b8e"; g.fillRect(128, 256, 128, 128);
    g.fillStyle = "#3c527a"; g.fillRect(256, 256, 256, 128);

    // Smooth warm skin gradient (0, 384, 64, 128)
    const sg = g.createLinearGradient(0, 384, 64, 512);
    sg.addColorStop(0, "#f5d3c2"); sg.addColorStop(0.5, "#eec2ac"); sg.addColorStop(1, "#dfb099");
    g.fillStyle = sg; g.fillRect(0, 384, 64, 128);

    // Ribbed sock fallback (64, 384, 64, 128)
    g.fillStyle = "#b89578"; g.fillRect(64, 384, 64, 128);
    g.fillStyle = "#f2eaf6"; g.fillRect(64, 384, 64, 14);
    for (let x = 66; x < 128; x += 6) { g.fillStyle = "rgba(70,45,30,0.18)"; g.fillRect(x, 398, 2, 114); }

    // Brown leather oxford (128, 384, 64, 128)
    const shg = g.createLinearGradient(128, 384, 128, 512);
    shg.addColorStop(0, "#7a4424"); shg.addColorStop(0.6, "#562c14"); shg.addColorStop(1, "#2a1409");
    g.fillStyle = shg; g.fillRect(128, 384, 64, 128);

    // Hardcover book (192, 384, 64, 128)
    g.fillStyle = "#2b4268"; g.fillRect(192, 384, 64, 128);
    g.strokeStyle = "#d8b464"; g.lineWidth = 3; g.strokeRect(198, 392, 52, 112);

    // White lace undershorts & collar trim (256, 384, 128, 128)
    g.fillStyle = "#faf6ff"; g.fillRect(256, 384, 128, 128);
    g.fillStyle = "#dfd4ec";
    for (let y = 392; y < 512; y += 16) for (let x = 260; x < 384; x += 16) {
      g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = "#ffffff";
    for (let x = 256; x < 384; x += 12) { g.beginPath(); g.arc(x + 6, 508, 6, 0, Math.PI * 2); g.fill(); }

    // Twilight violet starry cloak fabric (384, 384, 128, 128)
    const cg = g.createLinearGradient(384, 384, 384, 512);
    cg.addColorStop(0, "#382468"); cg.addColorStop(1, "#1e1240");
    g.fillStyle = cg; g.fillRect(384, 384, 128, 128);
    g.fillStyle = "#e6dcff";
    for (let i = 0; i < 42; i++) {
      const sx = 390 + ((i * 53) % 116), sy = 390 + ((i * 37) % 116), r = (i % 3 === 0) ? 2 : 1;
      g.fillRect(sx, sy, r, r);
    }
  };
  paintBase();

  lisaTex = new THREE.CanvasTexture(c);
  lisaTex.magFilter = lisaTex.minFilter = THREE.LinearFilter;
  lisaTex.generateMipmaps = false;

  const img = new Image();
  img.onload = () => {
    // 1. High-res centered face portrait (0, 0, 256, 256)
    g.save();
    g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
    g.filter = "brightness(1.12) contrast(1.06) saturate(1.08)";
    g.drawImage(img, 254, 142, 68, 76, 0, 0, 256, 256);
    g.restore();

    // 2. Wavy pink-streaked hair (256, 0, 256, 256), mirrored horizontally for seamless drape
    g.save();
    g.beginPath(); g.rect(256, 0, 256, 256); g.clip();
    g.filter = "brightness(1.14) saturate(1.18)";
    g.drawImage(img, 222, 168, 44, 132, 256, 0, 128, 256);
    g.translate(512, 0); g.scale(-1, 1);
    g.drawImage(img, 222, 168, 44, 132, 0, 0, 128, 256);
    g.restore();
    // Glossy hair highlight band across crown/mid-lengths
    const hg = g.createLinearGradient(256, 0, 256, 256);
    hg.addColorStop(0, "rgba(255,210,230,0.22)"); hg.addColorStop(0.28, "rgba(255,220,235,0.26)");
    hg.addColorStop(0.55, "rgba(255,200,220,0.06)"); hg.addColorStop(1, "rgba(40,18,30,0.25)");
    g.fillStyle = hg; g.fillRect(256, 0, 256, 256);

    // 3. Ruffled cream blouse + fitted violet cardigan bodice (0, 256, 128, 128)
    g.save();
    g.beginPath(); g.rect(0, 256, 128, 128); g.clip();
    g.filter = "brightness(1.08) contrast(1.05)";
    g.drawImage(img, 258, 230, 68, 118, 0, 256, 128, 128);
    // Tint outer cardigan lapels on the left & right edges toward rich violet/plum
    g.globalCompositeOperation = "multiply";
    const bgL = g.createLinearGradient(0, 256, 44, 256);
    bgL.addColorStop(0, "#6d48b8"); bgL.addColorStop(0.7, "#7c56c8"); bgL.addColorStop(1, "#ffffff");
    g.fillStyle = bgL; g.fillRect(0, 256, 44, 128);
    const bgR = g.createLinearGradient(84, 256, 128, 256);
    bgR.addColorStop(0, "#ffffff"); bgR.addColorStop(0.3, "#7c56c8"); bgR.addColorStop(1, "#6d48b8");
    g.fillStyle = bgR; g.fillRect(84, 256, 44, 128);
    g.restore();

    // 4. Fitted violet cardigan knit back/sleeves (128, 256, 128, 128)
    g.save();
    g.beginPath(); g.rect(128, 256, 128, 128); g.clip();
    g.filter = "hue-rotate(250deg) saturate(1.45) brightness(1.08)";
    g.drawImage(img, 324, 326, 42, 98, 128, 256, 128, 128);
    g.restore();

    // 5. High-res plaid skirt tartan + crisp white lace petticoat hem (256, 256, 256, 128)
    g.save();
    g.beginPath(); g.rect(256, 256, 256, 128); g.clip();
    g.filter = "hue-rotate(12deg) saturate(1.18) brightness(1.08) contrast(1.08)";
    g.drawImage(img, 224, 446, 134, 148, 256, 256, 256, 118);
    g.restore();
    // Delicate scalloped white lace hem along the bottom edge of the skirt
    g.fillStyle = "#f8f4ff"; g.fillRect(256, 374, 256, 10);
    g.fillStyle = "rgba(180,165,210,0.45)";
    for (let x = 258; x < 512; x += 8) g.fillRect(x, 376, 4, 4);

    // 6. Socks, shoes, and book from real photo
    g.drawImage(img, 240, 646, 36, 48, 64, 398, 64, 114);
    g.fillStyle = "#faf6ff"; g.fillRect(64, 384, 64, 14); // cute white lace sock top
    g.drawImage(img, 246, 692, 44, 58, 128, 384, 64, 128);
    g.drawImage(img, 216, 322, 56, 70, 192, 384, 64, 128);

    lisaTex.needsUpdate = true;
  };
  img.src = "/characters/lisa.jpg";
  return lisaTex;
}

// Smooth anatomical multi-ring loft: each ring is { y, rx, rz, cx?, cz?, fp?, bp?, v }
// fp = forward (+Z) chest/bust bulge; bp = rear (-Z) hip/calf curve.
function loft(g, rings, { n = 12, front = LU.skin, back = null, col = [1, 1, 1], emi = 0, cap = "" } = {}) {
  const bUV = back || front;
  const pt = (rg, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    let z = (rg.cz || 0) + c * rg.rz;
    if (rg.fp && c > 0) z += Math.pow(c, 1.5) * rg.fp;
    if (rg.bp && c < 0) z -= Math.pow(-c, 1.5) * rg.bp;
    return [(rg.cx || 0) + s * rg.rx, rg.y, z];
  };
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r], r1 = rings[r + 1];
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 - Math.PI;
      const a1 = ((k + 1) / n) * Math.PI * 2 - Math.PI;
      const mid = (a0 + a1) * 0.5;
      const away = Math.cos(mid) < 0 && back;
      const uv = away ? bUV : front;
      const u0 = uv[0] + (uv[1] - uv[0]) * (0.5 + 0.5 * Math.sin(a0));
      const u1 = uv[0] + (uv[1] - uv[0]) * (0.5 + 0.5 * Math.sin(a1));
      const v0 = uv[2] + (uv[3] - uv[2]) * r0.v;
      const v1 = uv[2] + (uv[3] - uv[2]) * r1.v;
      g.quad(pt(r0, a0), pt(r0, a1), pt(r1, a1), pt(r1, a0), null, col, emi, [u0, u1, v0, v1]);
    }
  }
  const lid = (rg, up) => {
    const p = [[-0.65, 0.65], [0.65, 0.65], [0.65, -0.65], [-0.65, -0.65]].map(([x, z]) => [(rg.cx || 0) + x * rg.rx, rg.y, (rg.cz || 0) + z * rg.rz]);
    if (!up) p.reverse();
    g.quad(p[0], p[1], p[2], p[3], null, col, emi, bUV);
  };
  if (cap.includes("t")) lid(rings[rings.length - 1], true);
  if (cap.includes("b")) lid(rings[0], false);
}

// Sculpted 14-sided head with high-res centered photo face and pink-streaked bangs.
function buildHead(g) {
  const N = 14, fr = LU.face, hr = LU.hair;
  const rings = [
    [0.00, 0.044, 0.052, 0.00],
    [0.05, 0.078, 0.088, 0.24],
    [0.12, 0.088, 0.098, 0.55],
    [0.19, 0.086, 0.095, 0.84],
    [0.24, 0.072, 0.080, 0.96],
    [0.27, 0.040, 0.048, 1.00],
  ];
  const FACE_SPAN = 0.88;
  for (let r = 0; r < rings.length - 1; r++) {
    const [y0, rx0, rz0, v0] = rings[r], [y1, rx1, rz1, v1] = rings[r + 1];
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * Math.PI * 2 - Math.PI;
      const a1 = ((k + 1) / N) * Math.PI * 2 - Math.PI;
      const mid = (a0 + a1) * 0.5;
      const p0 = [Math.sin(a0) * rx0, y0, Math.cos(a0) * rz0];
      const p1 = [Math.sin(a1) * rx0, y0, Math.cos(a1) * rz0];
      const p2 = [Math.sin(a1) * rx1, y1, Math.cos(a1) * rz1];
      const p3 = [Math.sin(a0) * rx1, y1, Math.cos(a0) * rz1];
      const isFace = Math.abs(mid) < FACE_SPAN && r < 4;
      if (isFace) {
        const fu0 = Math.max(0, Math.min(1, 0.50 + (a0 / FACE_SPAN) * 0.44));
        const fu1 = Math.max(0, Math.min(1, 0.50 + (a1 / FACE_SPAN) * 0.44));
        const u0 = fr[0] + (fr[1] - fr[0]) * fu0, u1 = fr[0] + (fr[1] - fr[0]) * fu1;
        const tv0 = fr[2] + (fr[3] - fr[2]) * (0.04 + v0 * 0.94);
        const tv1 = fr[2] + (fr[3] - fr[2]) * (0.04 + v1 * 0.94);
        g.quad(p0, p1, p2, p3, null, [1.08, 1.05, 1.05], 0.25, [u0, u1, tv0, tv1]);
      } else {
        const u0 = hr[0] + (hr[1] - hr[0]) * (k / N), u1 = hr[0] + (hr[1] - hr[0]) * ((k + 1) / N);
        const tv0 = hr[2] + (hr[3] - hr[2]) * v0, tv1 = hr[2] + (hr[3] - hr[2]) * v1;
        g.quad(p0, p1, p2, p3, null, [1.06, 1.02, 1.04], 0.1, [u0, u1, tv0, tv1]);
      }
    }
  }
  // Crown volume cap + chin cap
  g.quad([-0.04, 0.27, 0.04], [0.04, 0.27, 0.04], [0.04, 0.27, -0.04], [-0.04, 0.27, -0.04], null, [1.05, 1, 1], 0.1, hr);
  g.quad([-0.04, 0.0, -0.04], [0.04, 0.0, -0.04], [0.04, 0.0, 0.04], [-0.04, 0.0, 0.04], null, [1, 1, 1], 0.1, LU.skin);
  // Sweeping cheek-framing pink-highlighted side bangs
  for (const s of [-1, 1]) {
    g.quad([s * 0.068, 0.01, 0.064], [s * 0.104, 0.02, 0.014], [s * 0.098, 0.23, 0.022], [s * 0.056, 0.24, 0.072], null, [1.1, 1.02, 1.05], 0.12, hr);
    g.quad([s * 0.104, 0.02, 0.014], [s * 0.068, 0.01, 0.064], [s * 0.056, 0.24, 0.072], [s * 0.098, 0.23, 0.022], null, [1.0, 0.95, 0.98], 0.1, hr);
  }
}

export function makeLisa(scene) {
  const tex = getLisaTex();
  const mat = makeMat({ map: tex, rim: [0.72, 0.54, 0.88] });
  const matD = makeMat({ map: tex, double: true, rim: [0.62, 0.46, 0.80] });
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); body.position.y = 0.91; root.add(body);

  // 1. Feminine sculpted hips + fitted high-waist plaid band + white lace undershorts
  const pelvis = mesh(mat, (g) => {
    loft(g, [
      { y: -0.095, rx: 0.125, rz: 0.095, bp: 0.015, v: 0.0 },
      { y: -0.045, rx: 0.162, rz: 0.118, bp: 0.028, v: 0.5 },
      { y: 0.015, rx: 0.145, rz: 0.102, bp: 0.014, v: 1.0 },
    ], { front: LU.lace, emi: 0.08, cap: "b" });
    loft(g, [
      { y: 0.01, rx: 0.142, rz: 0.10, v: 0.0 },
      { y: 0.095, rx: 0.094, rz: 0.072, cz: 0.008, v: 0.25 },
    ], { front: LU.skirt, emi: 0.06 });
  }, body);

  // 2. Cinched hourglass waist with gentle arched lower back
  const torso = mesh(mat, (g) => {
    loft(g, [
      { y: 0.00, rx: 0.092, rz: 0.070, cz: 0.010, v: 0.0 },
      { y: 0.08, rx: 0.088, rz: 0.068, cz: 0.014, v: 0.22 },
      { y: 0.16, rx: 0.110, rz: 0.080, cz: 0.008, v: 0.44 },
      { y: 0.24, rx: 0.136, rz: 0.094, cz: 0.002, v: 0.62 },
    ], { front: LU.bodice, back: LU.knit, emi: 0.08 });
  }, body, 0, 0.08, 0);

  // 3. Sculpted bust, collarbone, ruffled cream collar, slender neck, and heart pendant
  const chest = mesh(mat, (g) => {
    loft(g, [
      { y: -0.01, rx: 0.136, rz: 0.094, v: 0.52 },
      { y: 0.055, rx: 0.160, rz: 0.104, fp: 0.056, v: 0.70 },
      { y: 0.125, rx: 0.156, rz: 0.096, fp: 0.032, v: 0.86 },
      { y: 0.185, rx: 0.140, rz: 0.076, fp: 0.006, v: 1.0 },
    ], { front: LU.bodice, back: LU.knit, emi: 0.10, cap: "t" });
    // Delicate ruffled white lace Victorian collar
    loft(g, [
      { y: 0.18, rx: 0.068, rz: 0.058, v: 0.2 },
      { y: 0.225, rx: 0.048, rz: 0.046, v: 0.8 },
    ], { front: LU.lace, emi: 0.14 });
    // Slender neck
    loft(g, [
      { y: 0.21, rx: 0.036, rz: 0.036, v: 0.2 },
      { y: 0.305, rx: 0.034, rz: 0.035, v: 0.9 },
    ], { front: LU.skin, emi: 0.12 });
  }, torso, 0, 0.23, 0);

  const head = mesh(mat, buildHead, chest, 0, 0.28, 0);
  head.scale.setScalar(1.13);

  // 4. Slender sculpted arms with lace sleeve cuffs and tapered hands
  const arm = (sx) => {
    const up = mesh(mat, (g) => {
      loft(g, [
        { y: -0.26, rx: 0.034, rz: 0.034, v: 0.2 },
        { y: -0.12, rx: 0.039, rz: 0.039, v: 0.6 },
        { y: 0.00, rx: 0.046, rz: 0.044, v: 1.0 },
      ], { n: 8, front: LU.knit, emi: 0.08, cap: "t" });
    }, chest, sx * 0.172, 0.165, 0);
    const lo = mesh(mat, (g) => {
      loft(g, [
        { y: -0.23, rx: 0.026, rz: 0.026, v: 0.1 },
        { y: -0.11, rx: 0.031, rz: 0.031, v: 0.55 },
        { y: 0.00, rx: 0.034, rz: 0.034, v: 0.95 },
      ], { n: 8, front: LU.knit, emi: 0.08 });
      // Cream lace wrist cuff
      loft(g, [
        { y: -0.245, rx: 0.032, rz: 0.032, v: 0.2 },
        { y: -0.215, rx: 0.028, rz: 0.028, v: 0.8 },
      ], { n: 8, front: LU.lace, emi: 0.14 });
    }, up, 0, -0.26, 0);
    const hand = mesh(mat, (g) => {
      loft(g, [
        { y: -0.075, rx: 0.016, rz: 0.012, v: 0.1 },
        { y: -0.035, rx: 0.026, rz: 0.018, v: 0.55 },
        { y: 0.00, rx: 0.023, rz: 0.020, v: 0.95 },
      ], { n: 6, front: LU.skin, emi: 0.12, cap: "b" });
    }, lo, 0, -0.24, 0);
    return [up, lo, hand];
  };

  // 5. Shapely lofted legs: sculpted thighs, knee-high ribbed socks, slim ankles, heeled oxfords
  const leg = (sx) => {
    const up = mesh(mat, (g) => {
      loft(g, [
        { y: -0.43, rx: 0.047, rz: 0.049, v: 0.05 },
        { y: -0.28, rx: 0.060, rz: 0.064, fp: 0.008, v: 0.4 },
        { y: -0.12, rx: 0.074, rz: 0.079, bp: 0.012, v: 0.78 },
        { y: 0.00, rx: 0.078, rz: 0.082, bp: 0.014, v: 1.0 },
      ], { n: 10, front: LU.skin, emi: 0.12 });
    }, pelvis, sx * 0.084, -0.04, 0);
    const lo = mesh(mat, (g) => {
      // Bare knee peek into lace-topped knee-high slouched socks with shapely calf curve
      loft(g, [
        { y: -0.06, rx: 0.045, rz: 0.047, v: 0.1 },
        { y: 0.00, rx: 0.047, rz: 0.049, v: 0.9 },
      ], { n: 10, front: LU.skin, emi: 0.12 });
      loft(g, [
        { y: -0.39, rx: 0.031, rz: 0.034, v: 0.02 },
        { y: -0.26, rx: 0.044, rz: 0.048, bp: 0.014, v: 0.42 },
        { y: -0.14, rx: 0.051, rz: 0.055, bp: 0.016, v: 0.78 },
        { y: -0.055, rx: 0.048, rz: 0.050, v: 1.0 },
      ], { n: 10, front: LU.sock, emi: 0.08 });
    }, up, 0, -0.43, 0);
    const foot = mesh(mat, (g) => {
      // Sleek tapered oxford boot with cute low block heel
      g.quad([-0.038, -0.058, -0.055], [0.038, -0.058, -0.055], [0.044, 0.005, -0.055], [-0.044, 0.005, -0.055], null, [1, 1, 1], 0.08, LU.shoe);
      g.quad([-0.042, -0.048, 0.04], [0.042, -0.048, 0.04], [0.032, -0.048, 0.145], [-0.032, -0.048, 0.145], null, [1, 1, 1], 0.08, LU.shoe);
      // Vamp & upper
      loft(g, [
        { y: -0.058, rx: 0.042, rz: 0.085, cz: 0.035, v: 0.1 },
        { y: -0.020, rx: 0.040, rz: 0.080, cz: 0.032, v: 0.55 },
        { y: 0.010, rx: 0.034, rz: 0.048, cz: -0.005, v: 0.95 },
      ], { n: 8, front: LU.shoe, emi: 0.08, cap: "tb" });
    }, lo, 0, -0.39, 0);
    return [up, lo, foot];
  };

  const [armL, elbL, handL] = arm(-1), [armR, elbR, handR] = arm(1);
  const [legL, kneeL, footL] = leg(-1), [legR, kneeR, footR] = leg(1);

  // Hardcover library book carried in her right hand (uses high-res book texture)
  mesh(mat, (g) => {
    const r = LU.book;
    g.quad([-0.03, -0.14, 0.11], [0.03, -0.14, 0.11], [0.03, 0.13, 0.11], [-0.03, 0.13, 0.11], null, [1, 1, 1], 0.1, r);
    g.quad([0.03, -0.14, -0.11], [-0.03, -0.14, -0.11], [-0.03, 0.13, -0.11], [0.03, 0.13, -0.11], null, [1, 1, 1], 0.1, r);
    g.quad([0.03, -0.14, 0.11], [0.03, -0.14, -0.11], [0.03, 0.13, -0.11], [0.03, 0.13, 0.11], null, [1, 1, 1], 0.1, r);
    g.quad([-0.03, -0.14, -0.11], [-0.03, -0.14, 0.11], [-0.03, 0.13, 0.11], [-0.03, 0.13, -0.11], null, [1, 1, 1], 0.1, r);
    g.quad([-0.03, 0.13, 0.11], [0.03, 0.13, 0.11], [0.03, 0.13, -0.11], [-0.03, 0.13, -0.11], null, [1, 1, 1], 0.12, LU.lace);
  }, handR, 0, -0.06, 0.05);

  // Charm of the Apocrypha (uses atlas sigil on GLOW so it shines red on her collarbone)
  const charm = mesh(GLOW, (g) => {
    g.quad([-0.048, 0.05, 0.155], [0.048, 0.05, 0.155], [0.048, 0.145, 0.155], [-0.048, 0.145, 0.155], T.sigil, [1, 0.18, 0.18], 1);
  }, chest);
  const palms = mesh(GLOW, (g) => g.card(0, -0.3, 0, 0.65, 0.65, T.glow, [0.85, 0.35, 1]), root, 0, 1.24, 0.5);

  // Curved 3D slash ribbon for melee book swings, tilted per combo hit.
  const slashMat = makeMat({ unlit: true });
  const slash = mesh(slashMat, (g) => {
    const N = 8, r0 = 0.65, r1 = 1.65;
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

  // 6. High-waisted pleated skater plaid skirt with scalloped white lace hem & leg collision
  const skirt = new Cloth({
    cols: 16, rows: 5, ring: true, anchor: pelvis, uv: LU.skirt, col: [1.05, 1.04, 1.05], stiff: 0.30, len: 0.12, mat: matD,
    rest: (c, r, o) => {
      const a = c / 16 * Math.PI * 2, pleat = (c & 1 ? 0.016 : -0.011) * (r / 4);
      const R = 0.145 + r * 0.064 + pleat;
      o.set(Math.sin(a) * R, 0.07 - r * 0.105, Math.cos(a) * R * 0.94);
    },
  });

  // 7. Three-part lush layered pink-streaked hair (tapered wavy back + left/right shoulder locks)
  const hairMain = new Cloth({
    cols: 9, rows: 7, ring: false, anchor: head, uv: LU.hair, col: [1.08, 1.04, 1.06], stiff: 0.15, len: 0.105, mat: matD,
    rest: (c, r, o) => {
      const f = c / 8 - 0.5; // -0.5 .. +0.5
      const vTaper = 1 - Math.pow(r / 6, 1.4) * 0.38; // graceful V-shaped layered ends
      const a = f * 2.9 * vTaper;
      const wave = Math.sin(r * 1.15 + Math.abs(f) * 3) * 0.012;
      const R = 0.095 + r * 0.013 + wave;
      const vDrop = (1 - Math.abs(f) * 0.55) * 0.092 * r; // center hangs longer than outer edges
      o.set(Math.sin(a) * R, 0.215 - vDrop - r * 0.012, -Math.cos(a) * R - r * 0.012);
    },
  });
  const makeSideLock = (sx) => new Cloth({
    cols: 4, rows: 5, ring: false, anchor: head, uv: LU.hair, col: [1.1, 1.04, 1.08], stiff: 0.18, len: 0.095, mat: matD,
    rest: (c, r, o) => {
      const f = c / 3, taper = 1 - r * 0.12;
      const x = sx * (0.088 + r * 0.014 + (f - 0.5) * 0.036 * taper);
      const z = 0.038 - f * 0.055 + Math.sin(r * 1.2) * 0.012;
      o.set(x, 0.21 - r * 0.088, z);
    },
  });
  const hairL = makeSideLock(-1), hairR = makeSideLock(1);

  // 8. Sleek split starry Cloak of Darkness (shoulder streamers that frame her waist/skirt instead of hiding her!)
  const makeCloakWing = (sx) => new Cloth({
    cols: 4, rows: 5, ring: false, anchor: chest, uv: LU.cloak, col: [0.82, 0.76, 1.05], stiff: 0.13, len: 0.22, mat: matD,
    rest: (c, r, o) => {
      const f = c / 3; // 0 inner split -> 1 outer shoulder edge
      const spread = 0.04 + r * 0.045;
      const x = sx * (spread + f * (0.14 + r * 0.025));
      o.set(x, 0.18 - r * 0.21, -0.115 - r * 0.035 - f * 0.015);
    },
  });
  const cloakL = makeCloakWing(-1), cloakR = makeCloakWing(1);

  const cloths = [skirt, hairMain, hairL, hairR, cloakL, cloakR];
  scene.add(skirt.mesh, hairMain.mesh, hairL.mesh, hairR.mesh, cloakL.mesh, cloakR.mesh);

  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  const legCaps = [new Float32Array(7), new Float32Array(7), new Float32Array(7), new Float32Array(7)];
  function writeCap(arr, a, b, rad) { arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z; arr[6] = rad; }

  const J = {
    legL: 0, legR: 0, kneeL: 0, kneeR: 0, footL: 0, footR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, handL: 0, handR: 0, armLz: 0, armRz: 0,
    lean: 0, spread: 0, twist: 0, spine: 0, chestR: 0, hipY: 0, hipR: 0, headX: 0, headY: 0, headR: 0, drop: 0, sway: 0, roll: 0,
  };
  const K = { ...J };
  let yaw = Math.PI / 2, phase = 0, idle = 0;

  // Expressive idle animations: contrapposto glance over shoulder, brushing pink hair back, reading, stretching, hip tap.
  const FIDGET = [
    // Playful glance back over her shoulder toward the camera with hip pop
    [3.4, (p, t, f) => { f("twist", 0.55); f("headY", 0.95); f("headR", -0.12); f("hipR", 0.14); f("sway", 0.04); f("armL", 0.15); f("armLz", 0.48); f("elbL", -1.25); }],
    // Brushes her pink hair behind her ear
    [2.4, (p, t, f) => { f("armL", -0.45); f("elbL", -2.4 + Math.sin(t * 9) * 0.08); f("armLz", 0.28); f("headR", -0.16); f("headY", -0.22); f("hipR", -0.09); }],
    // Opens the library book and turns a page
    [3.8, (p, t, f) => { f("armR", -0.75); f("elbR", -1.75); f("handR", 0.3); f("headX", 0.38); f("headY", 0.22); f("spine", 0.08); if (p > 0.45 && p < 0.65) { f("armL", -0.7); f("elbL", -1.7); f("armLz", -0.25); } }],
    // Graceful tiptoe stretch
    [2.6, (p, t, f) => { f("armL", -2.9); f("armLz", 0.25); f("elbL", -0.25); f("spine", -0.24); f("headX", -0.22); f("footL", 0.5); f("footR", 0.5); f("drop", -0.05); }],
    // Hand on hip + foot tap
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
      // Acrobatic double-jump 360 somersault with billowing skirt flare over lace undershorts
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
      // Confident, graceful stride with natural hip sway and lively hair motion
      const a = Math.min(1, sp / 7), s = Math.sin(phase += sp * dt * 1.55), c = Math.cos(phase), c2 = Math.cos(phase * 2);
      K.legL = -s * 0.85 * a; K.legR = s * 0.85 * a;
      K.kneeL = (0.12 + Math.max(0, c) * 1.15) * a; K.kneeR = (0.12 + Math.max(0, -c) * 1.15) * a;
      K.footL = -(K.legL + K.kneeL) * 0.45 + Math.max(0, c) * 0.5 * a; K.footR = -(K.legR + K.kneeR) * 0.45 + Math.max(0, -c) * 0.5 * a;
      K.hipY = s * 0.28 * a; K.hipR = c * 0.13 * a; K.twist = -s * 0.38 * a; K.sway = s * 0.032 * a; K.chestR = -c * 0.08 * a;
      K.armL = s * 0.85 * a; K.elbL = -0.55 - Math.max(0, -s) * 0.72 * a; K.handL = -0.25; K.armLz = 0.08;
      K.armR = -s * 0.32 * a; K.elbR = -1.05 + s * 0.15; K.armRz = 0.1;
      K.lean = 0.07 + 0.09 * a; K.spine = 0.04 * a + c2 * 0.03; K.headY = s * 0.18 * a; K.headX = -c2 * 0.03;
      K.drop = (0.5 - 0.5 * c2) * 0.045 * a;
      K.roll = Math.max(-0.22, Math.min(0.22, -turn * 0.5));
    } else {
      // Stylish contrapposto standing pose: weight shifted onto one hip, gentle breathing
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

    // Dynamic leg capsules keep the pleated plaid skirt wrapping cleanly around her thighs/knees.
    legL.getWorldPosition(_p0); kneeL.getWorldPosition(_p1); footL.getWorldPosition(_p2);
    writeCap(legCaps[0], _p0, _p1, 0.092); writeCap(legCaps[1], _p1, _p2, 0.075);
    legR.getWorldPosition(_p0); kneeR.getWorldPosition(_p1); footR.getWorldPosition(_p2);
    writeCap(legCaps[2], _p0, _p1, 0.092); writeCap(legCaps[3], _p1, _p2, 0.075);

    skirt.update(dt, wind, legCaps, skirtFlare);
    hairMain.update(dt, wind);
    hairL.update(dt, wind * 0.8);
    hairR.update(dt, wind * 0.8);
    if (has.cloak) { cloakL.update(dt, wind); cloakR.update(dt, wind); }
  }

  return {
    root, update,
    reset() { for (const c of cloths) c.reset(); yaw = Math.PI / 2; idle = 0; },
    shift(dx, dy, dz) { for (const c of cloths) c.shift(dx, dy, dz); },
  };
}
