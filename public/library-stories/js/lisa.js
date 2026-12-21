// Lisa the Librarian. Clean PS2 / Tekken-era heroine rig (~6,000 triangles,
// 1.10x heroic scale) fusing Lisa's real model likeness (fair freckled face,
// grey-green eyes with winged liner, nose hoop, eyebrow barbell, ear tunnels,
// dark brunette waves with bright pink front money-piece bangs, blackwork left
// forearm tattoo) with her signature librarian outfit from /characters/lisa.jpg
// (open fitted cardigan with rolled 3/4 sleeves, unbuttoned ruffled cream
// blouse with pendant and spring-physics bouncy cleavage, blue/amber plaid
// pleated skater skirt with lace hem, slouched ribbed socks, and vintage brown
// leather oxfords). Parameterized via LISA_CFG for live editing in studio.html.

import { THREE, T, mesh, makeMat, Cloth, GLOW, SHADOW } from "./gfx.js";
import { LISA_BODY_DATA } from "./lisa-body-data.js";

export const ATK_TIME = 0.28;

// Tunable character parameters shared between gameplay and studio.html.
export const LISA_CFG = {
  scale: 1.06,          // Overall world scale
  headScale: 1.06,      // Head proportion (heroic PS2)
  waistScale: 1.14,     // Hourglass waist multiplier
  hipScale: 0.85,       // Hip & glute fullness multiplier
  bustScale: 1.25,      // Bust fullness multiplier
  bustBounce: 1.8,      // Spring-physics bounce intensity
  skirtLen: 0.5,        // Pleated plaid skirt drop length
  skirtFlare: 0.23,     // Pleated skirt radial flare
  hairLen: 0.85,        // Back wavy mane length
  pinkIntensity: 1.4,   // Front money-piece pink vibrancy
  cardigan: "camel",    // "camel" (photo accurate) | "plum" (twilight violet)
  garter: false,        // Optional thigh garter with twin silver rings
  pendant: "cross",     // "cross" | "heart"
};

// Dedicated 2048x2048 high-res UV regions on Lisa's character texture sheet
// (1024x1024 portrait face, 512x1024 ultra-crisp wavy dark & pink hair panels, 2x crisp librarian outfit).
const uvBox = (x, y, w, h) => [(x * 2 + 3) / 2048, ((x + w) * 2 - 3) / 2048, 1 - ((y + h) * 2 - 3) / 2048, 1 - (y * 2 + 3) / 2048];
const LU = {
  face: uvBox(0, 0, 512, 512),         // Crisp 512x512 freckled face + grey-green eyes + piercings
  hairDark: uvBox(512, 0, 256, 512),   // Glossy dark chestnut/espresso wavy hair
  hairPink: uvBox(768, 0, 256, 512),   // Bright pink front money-piece strands
  bodice: uvBox(0, 512, 256, 256),     // Open cardigan lapels + low-cut ruffled cream blouse + cleavage
  knit: uvBox(256, 512, 256, 256),     // Ribbed vintage librarian cardigan back & 3/4 sleeves
  skirt: uvBox(512, 512, 512, 256),    // High-res blue/amber plaid tartan + white lace petticoat hem
  skin: uvBox(0, 768, 128, 256),       // Fair luminous porcelain-warm PS2 skin
  armTat: uvBox(128, 768, 128, 256),   // Fair skin + blackwork left forearm tattoo
  sock: uvBox(256, 768, 128, 256),     // Slouched ribbed warm tan knee socks
  shoe: uvBox(384, 768, 128, 128),     // Vintage brown leather lace-up oxfords
  book: uvBox(384, 896, 128, 128),     // Gilt-trimmed hardcover library tome
  lace: uvBox(512, 768, 128, 176),     // Delicate cream-white lace (undershorts & blouse cuffs)
  metal: uvBox(640, 768, 128, 256),    // Silver pendant, rings, garter leather accents
  cloak: uvBox(768, 768, 256, 256),    // Twilight violet starry Cloak of Darkness
};

let photoImg = null;
function loadRefPhoto(cb) {
  if (photoImg && photoImg.complete && photoImg.naturalWidth) { cb(photoImg); return; }
  if (!photoImg) {
    photoImg = new Image();
    photoImg._cbs = [];
    photoImg.onload = () => { for (const f of photoImg._cbs) f(photoImg); photoImg._cbs.length = 0; };
    photoImg.src = "/characters/lisa.jpg";
  }
  photoImg._cbs.push(cb);
}

// Paints Lisa's ultra-crisp 1024x1024 high-resolution portrait fusing her real reference likeness
// (uploaded_media_1..4: warm porcelain skin, organic freckles, soulful hooded grey-green/hazel eyes
// with fine individual lashes & delicate winged liner, soft feathered light-brunette brows,
// left-eyebrow silver barbell, left-nostril silver hoop, and lush soft natural rose-peach lips).
function paintFace(g) {
  g.save();
  g.beginPath(); g.rect(0, 0, 1024, 1024); g.clip();

  // Warm luminous porcelain skin with subtle micro-tonal depth & painterly plane contours
  const bg = g.createRadialGradient(512, 448, 52, 512, 512, 650);
  bg.addColorStop(0.00, "#ddb09c");
  bg.addColorStop(0.45, "#cf9b87");
  bg.addColorStop(0.78, "#be8876");
  bg.addColorStop(1.00, "#b47e6e");
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 1024);

  const glow = (cx, cy, rx, ry, col) => {
    g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, 4, 0, 0, rx);
    rg.addColorStop(0, col); rg.addColorStop(1, "rgba(180,120,104,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    g.restore();
  };

  // Soft youthful facial plane highlights & gentle sculptural shadows
  glow(512, 232, 215, 84, "rgba(252,222,208,0.42)");  // forehead highlight
  glow(212, 264, 110, 148, "rgba(104,58,52,0.28)");  // temple contour
  glow(812, 264, 110, 148, "rgba(104,58,52,0.28)");
  glow(316, 510, 112, 56, "rgba(254,228,216,0.42)"); // youthful cheekbone glow
  glow(708, 510, 112, 56, "rgba(254,228,216,0.42)");
  glow(244, 656, 104, 90, "rgba(122,70,62,0.14)");   // very soft lower-cheek shade
  glow(780, 656, 104, 90, "rgba(122,70,62,0.14)");
  // Warm rosy-peach flush across upper cheeks & nose bridge (matching uploaded_media_2)
  glow(324, 542, 138, 82, "rgba(204,92,98,0.27)");
  glow(700, 542, 138, 82, "rgba(204,92,98,0.27)");
  glow(512, 562, 82, 46, "rgba(202,98,100,0.24)");
  // Soft jawline & chin contour
  glow(184, 796, 144, 172, "rgba(92,48,42,0.34)");
  glow(840, 796, 144, 172, "rgba(92,48,42,0.34)");
  glow(512, 1002, 230, 54, "rgba(80,42,38,0.42)");
  glow(512, 902, 82, 46, "rgba(250,218,204,0.38)");  // soft heart-shaped chin highlight

  // Delicate cute upturned nose: sleek side shading, soft bridge gloss, rounded tip & refined nostrils
  glow(456, 494, 30, 106, "rgba(104,58,50,0.32)");
  glow(568, 494, 30, 106, "rgba(104,58,50,0.32)");
  glow(512, 496, 22, 100, "rgba(255,232,220,0.50)"); // bridge highlight
  glow(512, 574, 28, 20, "rgba(255,236,226,0.52)");  // cute rounded button nose tip
  glow(512, 616, 62, 24, "rgba(96,50,46,0.44)");     // under-nose cast shadow
  g.fillStyle = "rgba(64,30,28,0.78)";
  g.beginPath(); g.ellipse(480, 604, 16.5, 7.6, -0.26, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(544, 604, 16.5, 7.6,  0.26, 0, Math.PI * 2); g.fill();
  // Soft philtrum dimple & twin ridges
  glow(512, 668, 16, 34, "rgba(110,62,56,0.30)");
  glow(490, 672, 9, 28, "rgba(252,222,210,0.32)");
  glow(534, 672, 9, 28, "rgba(252,222,210,0.32)");

  // Natural varied-size organic freckle scatter across nose bridge & upper cheeks (uploaded_media_1 & 2)
  for (let i = 0; i < 128; i++) {
    const fx = 238 + ((i * 89 + Math.sin(i * 2.1) * 34) % 548);
    const arch = Math.cos(((fx - 512) / 310) * Math.PI * 0.52);
    const fy = 524 + (1 - arch) * 42 + ((i * 53) % 96) - 44;
    if (fy < 476 || fy > 638 || Math.abs(fx - 512) > 290) continue;
    const rad = 2.0 + ((i * 17) % 5) * 0.85;
    const alpha = (0.14 + ((i * 19) % 10) * 0.026) * (0.65 + 0.35 * arch);
    g.fillStyle = (i % 3 === 0)
      ? `rgba(118,64,44,${alpha.toFixed(3)})`
      : `rgba(138,78,54,${alpha.toFixed(3)})`;
    g.beginPath();
    g.ellipse(fx, fy, rad * 1.15, rad * 0.9, (i % 6) * 0.4, 0, Math.PI * 2);
    g.fill();
  }

  // SOULFUL, EXPRESSIVE, SLIGHTLY CLOSER-SET HOODED GREY-GREEN / HAZEL EYES (1024x1024 detail!)
  const ey = 426;
  for (const s of [-1, 1]) {
    const ex = 512 + s * 166;

    // Soft smoky warm-taupe orbital depth & gentle under-eye warmth (uploaded_media_2)
    glow(ex, ey - 28, 128, 56, "rgba(104,58,56,0.34)");
    glow(ex - s * 70, ey - 10, 52, 46, "rgba(96,52,50,0.32)");
    glow(ex + s * 10, ey + 44, 96, 30, "rgba(136,78,78,0.22)");
    glow(ex + s * 22, ey - 62, 66, 20, "rgba(252,226,214,0.32)"); // subtle brow-bone highlight

    // Slightly fuller, soulful hooded almond eye aperture (~8% taller for expressive luminous gaze)
    g.save();
    g.beginPath();
    g.moveTo(ex - s * 94, ey + 13);
    g.bezierCurveTo(ex - s * 46, ey - 45, ex + s * 46, ey - 47, ex + s * 98, ey - 5);
    g.bezierCurveTo(ex + s * 56, ey + 42, ex - s * 42, ey + 44, ex - s * 94, ey + 13);
    g.closePath();

    // Realistic warm-ivory glossy sclera with inner/outer subtle corner shading
    const scg = g.createRadialGradient(ex, ey + 6, 16, ex, ey, 110);
    scg.addColorStop(0.00, "#faf6f5");
    scg.addColorStop(0.60, "#e8dedf");
    scg.addColorStop(1.00, "#b4989a");
    g.fillStyle = scg; g.fill();
    g.clip();

    // Soft natural pink caruncle (tear duct)
    g.fillStyle = "rgba(186,98,106,0.78)";
    g.beginPath(); g.ellipse(ex - s * 84, ey + 11, 16, 10, 0, 0, Math.PI * 2); g.fill();

    // Large soulful grey-green / hazel iris (upper lid naturally hoods top ~22%)
    const ix = ex - s * 3, iy = ey - 1, ir = 53;
    const ig = g.createRadialGradient(ix, iy + 8, 5, ix, iy, ir);
    ig.addColorStop(0.00, "#0b110f");
    ig.addColorStop(0.28, "#34483d");
    ig.addColorStop(0.62, "#6c8675");
    ig.addColorStop(0.84, "#2c3c34");
    ig.addColorStop(0.95, "#151f1b");
    ig.addColorStop(1.00, "#0a0f0d");
    g.fillStyle = ig; g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();

    // 48 fine radial iris fiber strokes + delicate light-sage ring
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const rIn = 18 + (k % 3) * 3;
      const rOut = ir - 4 - (k % 4) * 2;
      g.strokeStyle = (k % 2 === 0) ? "rgba(188,206,174,0.34)" : "rgba(42,58,48,0.36)";
      g.lineWidth = (k % 3 === 0) ? 2.2 : 1.4;
      g.beginPath();
      g.moveTo(ix + Math.cos(a) * rIn, iy + Math.sin(a) * rIn);
      g.lineTo(ix + Math.cos(a) * rOut, iy + Math.sin(a) * rOut);
      g.stroke();
    }
    // Warm golden-hazel starburst collar around pupil
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2 + 0.1;
      const len = 24 + (k % 3) * 4;
      g.strokeStyle = "rgba(176,144,86,0.46)"; g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(ix + Math.cos(a) * 14, iy + Math.sin(a) * 14);
      g.lineTo(ix + Math.cos(a) * len, iy + Math.sin(a) * len);
      g.stroke();
    }
    // Deep crisp pupil
    g.fillStyle = "#050709";
    g.beginPath(); g.arc(ix, iy, 19.5, 0, Math.PI * 2); g.fill();

    // Realistic upper-eyelid cast shadow across top of sclera & iris
    const lidSh = g.createLinearGradient(ex, ey - 42, ex, ey + 10);
    lidSh.addColorStop(0.00, "rgba(16,8,14,0.82)");
    lidSh.addColorStop(0.46, "rgba(22,10,16,0.46)");
    lidSh.addColorStop(1.00, "rgba(22,10,16,0)");
    g.fillStyle = lidSh; g.fillRect(ex - 116, ey - 48, 232, 60);

    // Subtle wet specular sheen along lower waterline + crisp dual studio catchlights
    g.fillStyle = "rgba(255,244,248,0.30)";
    g.beginPath(); g.ellipse(ix + s * 4, iy + 32, 22, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath(); g.ellipse(ix - 15, iy - 1, 9.5, 7.2, -0.32, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,246,252,0.86)";
    g.beginPath(); g.arc(ix + 16, iy + 15, 4.6, 0, Math.PI * 2); g.fill();
    g.restore();

    // Soft smoky upper eyeliner + delicate sharp outer cat-eye wing (uploaded_media_3 — NOT a heavy block!)
    g.fillStyle = "rgba(20,10,14,0.92)";
    g.beginPath();
    g.moveTo(ex - s * 94, ey + 13);
    g.bezierCurveTo(ex - s * 44, ey - 49, ex + s * 48, ey - 52, ex + s * 124, ey - 26);
    g.quadraticCurveTo(ex + s * 110, ey - 7, ex + s * 98, ey - 5);
    g.bezierCurveTo(ex + s * 46, ey - 37, ex - s * 42, ey - 35, ex - s * 94, ey + 13);
    g.closePath(); g.fill();

    // 22 fine individual curved upper eyelash strokes fanning gracefully upward & outward
    g.strokeStyle = "rgba(16,8,12,0.88)"; g.lineCap = "round";
    for (let i = 0; i < 22; i++) {
      const f = i / 21;
      const lx0 = ex + s * (-76 + f * 174);
      const ly0 = ey - 38 * Math.sin(f * Math.PI * 0.92) + (1 - f) * 9 - f * 9;
      const lLen = 10 + Math.sin(f * Math.PI * 0.85) * 14 + f * 10;
      const ang = s * (0.25 + f * 0.65);
      g.lineWidth = 2.4 + (1 - Math.abs(f - 0.65)) * 1.2;
      g.beginPath();
      g.moveTo(lx0, ly0);
      g.quadraticCurveTo(lx0 + Math.sin(ang) * lLen * 0.6, ly0 - lLen * 0.7, lx0 + Math.sin(ang) * lLen, ly0 - lLen);
      g.stroke();
    }

    // Soft smoky lower-outer lashline + fine lower lash wisps
    g.strokeStyle = "rgba(44,24,28,0.58)"; g.lineWidth = 5.4; g.lineCap = "round";
    g.beginPath();
    g.moveTo(ex - s * 66, ey + 26);
    g.quadraticCurveTo(ex + s * 16, ey + 45, ex + s * 96, ey - 2);
    g.stroke();
    g.strokeStyle = "rgba(32,16,20,0.46)"; g.lineWidth = 1.8;
    for (let i = 0; i < 10; i++) {
      const f = 0.25 + (i / 9) * 0.70;
      const lx0 = ex + s * (-60 + f * 150);
      const ly0 = ey + 35 - f * 20;
      g.beginPath(); g.moveTo(lx0, ly0); g.lineTo(lx0 + s * 5, ly0 + 9); g.stroke();
    }

    // Soft natural hooded eyelid crease closely above upper lashline
    g.strokeStyle = "rgba(86,44,44,0.58)"; g.lineWidth = 3.8;
    g.beginPath();
    g.moveTo(ex - s * 78, ey - 20);
    g.quadraticCurveTo(ex + s * 8, ey - 60, ex + s * 94, ey - 28);
    g.stroke();

    // SOFTER, FULLER, FEATHERED NATURAL ASH-BRUNETTE EYEBROWS (48 hair strokes, matching uploaded_media_2 & 3!)
    glow(ex + s * 6, ey - 78, 110, 22, "rgba(56,38,32,0.40)");
    g.lineCap = "round";
    for (let i = 0; i < 48; i++) {
      const f = i / 47;
      const bx = ex + s * (-88 + f * 194);
      const archY = Math.sin(Math.pow(f, 0.85) * Math.PI * 0.90) * 24;
      const by = ey - 64 - archY - f * 6;
      const thick = 2.6 + (1 - Math.abs(f - 0.35)) * 2.2;
      const hairLen = 14 + (1 - Math.abs(f - 0.38)) * 10;
      const slope = f < 0.25 ? 0.35 : 0.75 + f * 0.3;
      g.strokeStyle = (i % 3 === 0) ? "rgba(44,28,24,0.78)" : (i % 2 === 0) ? "rgba(70,46,38,0.72)" : "rgba(36,22,20,0.68)";
      g.lineWidth = thick;
      g.beginPath();
      g.moveTo(bx, by + hairLen * 0.45);
      g.quadraticCurveTo(bx + s * hairLen * 0.35 * slope, by, bx + s * hairLen * 0.72 * slope, by - hairLen * 0.55);
      g.stroke();
    }
  }

  // Left-eyebrow silver barbell + dark metallic balls (outer tail of left brow, uploaded_media_1 & 2) & silver nostril hoop
  g.strokeStyle = "#d4e0ee"; g.lineWidth = 4.6; g.lineCap = "round";
  g.beginPath(); g.moveTo(756, 334); g.lineTo(762, 382); g.stroke();
  for (const [bx, by] of [[756, 332], [762, 384]]) {
    g.fillStyle = "#161822"; g.beginPath(); g.arc(bx, by, 7.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(bx - 2.2, by - 2.2, 2.8, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "#485262"; g.lineWidth = 8.4;
  g.beginPath(); g.arc(564, 602, 22, -0.5, Math.PI * 1.15); g.stroke();
  g.strokeStyle = "#eef6ff"; g.lineWidth = 4.6;
  g.beginPath(); g.arc(564, 602, 22, -0.5, Math.PI * 1.15); g.stroke();

  // PRETTY, FULLER, SOFT NATURAL ROSE-PEACH LIPS (matching uploaded_media_2 & 3 — delicate, lush, NOT stretched!)
  const ly = 758;
  glow(512, ly + 66, 86, 30, "rgba(92,48,44,0.44)");   // soft mentolabial chin shadow
  glow(412, ly + 6, 26, 18, "rgba(98,52,48,0.34)");    // delicate mouth-corner dimples
  glow(612, ly + 6, 26, 18, "rgba(98,52,48,0.34)");
  glow(512, ly - 48, 56, 14, "rgba(255,228,218,0.42)"); // Cupid's bow rim highlight

  // Upper lip: soft warm dusty-rose with delicate Cupid's bow
  const upLip = g.createLinearGradient(512, ly - 44, 512, ly + 8);
  upLip.addColorStop(0.00, "#b6686c");
  upLip.addColorStop(0.55, "#9e5058");
  upLip.addColorStop(1.00, "#762e38");
  g.fillStyle = upLip;
  g.beginPath();
  g.moveTo(408, ly + 4);
  g.bezierCurveTo(444, ly - 26, 476, ly - 42, 512, ly - 22);
  g.bezierCurveTo(548, ly - 42, 580, ly - 26, 616, ly + 4);
  g.quadraticCurveTo(512, ly + 16, 408, ly + 4);
  g.closePath(); g.fill();

  // Lower lip: plump, soft, natural warm rose-peach pillow
  const loLip = g.createLinearGradient(512, ly, 512, ly + 68);
  loLip.addColorStop(0.00, "#ae5c64");
  loLip.addColorStop(0.45, "#cf7e82");
  loLip.addColorStop(0.82, "#b4646a");
  loLip.addColorStop(1.00, "#8c424a");
  g.fillStyle = loLip;
  g.beginPath();
  g.moveTo(416, ly + 6);
  g.bezierCurveTo(458, ly + 72, 566, ly + 72, 608, ly + 6);
  g.quadraticCurveTo(512, ly + 14, 416, ly + 6);
  g.closePath(); g.fill();

  // Subtle vertical natural lip-line texture + relaxed softly parted center crease + satin highlight
  g.strokeStyle = "rgba(116,48,54,0.24)"; g.lineWidth = 2.0;
  for (let x = 444; x <= 580; x += 12) {
    const d = Math.abs(x - 512) / 72;
    g.beginPath();
    g.moveTo(x, ly + 10);
    g.quadraticCurveTo(x + (x - 512) * 0.06, ly + 28, x, ly + 44 * (1 - d * 0.45));
    g.stroke();
  }
  g.strokeStyle = "rgba(58,18,24,0.82)"; g.lineWidth = 5.4; g.lineCap = "round";
  g.beginPath();
  g.moveTo(414, ly + 4);
  g.quadraticCurveTo(464, ly + 13, 512, ly + 7);
  g.quadraticCurveTo(560, ly + 13, 610, ly + 4);
  g.stroke();
  g.fillStyle = "rgba(44,12,18,0.52)";
  g.beginPath(); g.ellipse(512, ly + 8, 28, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,232,234,0.46)";
  g.beginPath(); g.ellipse(494, ly + 30, 34, 9.5, -0.05, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,240,242,0.28)";
  g.beginPath(); g.ellipse(536, ly + 32, 18, 6.5, 0.06, 0, Math.PI * 2); g.fill();

  // Soft delicate hairline shadow right under the 3D hair dome (keeps forehead skin clean & luminous!)
  const hlg = g.createLinearGradient(0, 0, 0, 56);
  hlg.addColorStop(0, "rgba(46,24,22,0.34)"); hlg.addColorStop(1, "rgba(46,24,22,0)");
  g.fillStyle = hlg; g.fillRect(0, 0, 1024, 56);
  g.restore();
}

// Unified continuous bodice texture (0, 512, 256, 256) spanning waist (y=768, v=0)
// seamlessly through ribcage & sculpted bust (y=530..625) to collarbones (y=512, v=1).
function paintLibrarianBodice(g, cfg) {
  const isPlum = cfg.cardigan === "plum";
  const c0 = isPlum ? "#442474" : "#6b422a";
  const c1 = isPlum ? "#6c3e9e" : "#9c6a48";
  const c2 = isPlum ? "#522b84" : "#7e5034";

  // 1. Unified bodice front (0, 512, 256, 256)
  g.save();
  g.beginPath(); g.rect(0, 512, 256, 256); g.clip();

  // Crisp fitted warm-ivory librarian blouse base
  const blg = g.createLinearGradient(36, 512, 220, 768);
  blg.addColorStop(0, "#e2dbd4"); blg.addColorStop(0.5, "#f6f2ec"); blg.addColorStop(1, "#d8d0c7");
  g.fillStyle = blg; g.fillRect(0, 512, 256, 256);

  // Delicate vertical blouse pin-tuck pleats
  g.fillStyle = "rgba(130,116,110,0.16)";
  for (let x = 48; x <= 208; x += 10) g.fillRect(x, 512, 1.8, 256);

  // Realistic under-bust fabric contour & soft tension folds radiating gently from full bust
  const softShade = (cx, cy, rx, ry, col) => {
    g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, 2, 0, 0, rx);
    rg.addColorStop(0, col); rg.addColorStop(1, "rgba(115,92,84,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  softShade(78, 622, 48, 16, "rgba(122,98,92,0.32)");  // right under-bust shadow
  softShade(178, 622, 48, 16, "rgba(122,98,92,0.32)"); // left under-bust shadow
  softShade(128, 704, 72, 58, "rgba(132,112,104,0.18)");
  g.strokeStyle = "rgba(138,116,108,0.24)"; g.lineWidth = 2.0;
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(128 + s * 6, 616); g.quadraticCurveTo(128 + s * 44, 628, 128 + s * 86, 608); g.stroke();
    g.beginPath(); g.moveTo(128 + s * 10, 636); g.quadraticCurveTo(128 + s * 46, 648, 128 + s * 78, 658); g.stroke();
  }

  // Center buttoned placket + pearl buttons cleanly below the unbuttoned V-neck (y = 616..760)
  g.fillStyle = "rgba(255,252,248,0.58)"; g.fillRect(120, 612, 16, 156);
  g.strokeStyle = "rgba(142,126,118,0.36)"; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(120, 612); g.lineTo(120, 768); g.moveTo(136, 612); g.lineTo(136, 768); g.stroke();
  for (let y = 632; y < 758; y += 26) {
    g.fillStyle = "#eae1d6";
    g.beginPath(); g.arc(128, y, 4.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(110,92,84,0.54)"; g.lineWidth = 1.1; g.stroke();
    g.fillStyle = "rgba(255,255,255,0.75)";
    g.beginPath(); g.arc(126.8, y - 1.2, 1.3, 0, Math.PI * 2); g.fill();
  }

  // Unbuttoned plunging V-neckline + wide bare collarbone transition along top edge (ZERO white-to-skin neck seam!)
  g.save();
  g.beginPath();
  g.moveTo(40, 512);
  g.quadraticCurveTo(64, 530, 74, 540);
  g.bezierCurveTo(86, 568, 102, 596, 128, 616);
  g.bezierCurveTo(154, 596, 170, 568, 182, 540);
  g.quadraticCurveTo(192, 530, 216, 512);
  g.closePath();
  const skg = g.createLinearGradient(56, 512, 200, 616);
  skg.addColorStop(0, "#dfb09e"); skg.addColorStop(0.5, "#d6a494"); skg.addColorStop(1, "#c48e7d");
  g.fillStyle = skg; g.fill();
  g.clip();

  // Warm rounded upper-inner bust highlights flanking a natural shaded cleavage valley
  softShade(104, 578, 22, 26, "rgba(248,218,206,0.44)");
  softShade(152, 578, 22, 26, "rgba(248,218,206,0.44)");
  const clv = g.createLinearGradient(110, 552, 146, 552);
  clv.addColorStop(0, "rgba(140,80,74,0)");
  clv.addColorStop(0.35, "rgba(132,72,66,0.28)");
  clv.addColorStop(0.50, "rgba(92,42,38,0.62)");
  clv.addColorStop(0.65, "rgba(132,72,66,0.28)");
  clv.addColorStop(1, "rgba(140,80,74,0)");
  g.fillStyle = clv; g.fillRect(110, 552, 36, 68);
  // Subtle blouse-edge cast shadow onto bare skin
  g.strokeStyle = "rgba(112,60,54,0.32)"; g.lineWidth = 6.0;
  g.beginPath();
  g.moveTo(62, 524); g.bezierCurveTo(82, 560, 100, 594, 128, 616);
  g.bezierCurveTo(156, 594, 174, 560, 194, 524); g.stroke();
  g.restore();

  // Delicate scalloped cream lace edging tracing the unbuttoned blouse V-neck
  g.strokeStyle = "#fffaf4"; g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(64, 526); g.bezierCurveTo(82, 560, 100, 594, 128, 616);
  g.bezierCurveTo(156, 594, 174, 560, 192, 526); g.stroke();
  g.fillStyle = "#fffcf8";
  for (let i = 1; i <= 11; i++) {
    const t = i / 12, mt = 1 - t;
    for (const s of [-1, 1]) {
      const x0 = 128 + s * 64, x1 = 128 + s * 46, x2 = 128 + s * 28, x3 = 128;
      const sx = mt*mt*mt*x0 + 3*mt*mt*t*x1 + 3*mt*t*t*x2 + t*t*t*x3;
      const sy = mt*mt*mt*526 + 3*mt*mt*t*560 + 3*mt*t*t*594 + t*t*t*616;
      g.beginPath(); g.arc(sx - s * 2.2, sy, 2.6, 0, Math.PI * 2); g.fill();
    }
  }

  // Open fitted camel/plum cardigan panels draping cleanly OUTSIDE the round bust & framing the cinched waist!
  for (const s of [-1, 1]) {
    g.save();
    g.strokeStyle = "rgba(68,42,28,0.24)"; g.lineWidth = 7;
    g.beginPath();
    g.moveTo(128 + s * 86, 512);
    g.bezierCurveTo(128 + s * 104, 562, 128 + s * 102, 620, 128 + s * 56, 768);
    g.stroke();
    g.restore();

    g.save();
    g.beginPath();
    g.moveTo(s < 0 ? 0 : 256, 512);
    g.lineTo(128 + s * 86, 512);
    g.bezierCurveTo(128 + s * 104, 562, 128 + s * 102, 620, 128 + s * 56, 768);
    g.lineTo(s < 0 ? 0 : 256, 768);
    g.closePath();
    const cg = g.createLinearGradient(s < 0 ? 0 : 256, 512, 128, 768);
    cg.addColorStop(0, c0); cg.addColorStop(0.55, c1); cg.addColorStop(1, c2);
    g.fillStyle = cg; g.fill();
    g.clip();
    for (let x = 0; x < 256; x += 6) {
      g.fillStyle = (x & 2) ? "rgba(255,235,215,0.12)" : "rgba(25,12,8,0.18)";
      g.fillRect(x, 512, 2, 256);
    }
    g.strokeStyle = "rgba(255,238,218,0.14)"; g.lineWidth = 1.6;
    for (let x = 10; x < 256; x += 18) {
      for (let y = 516; y < 768; y += 14) {
        g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y + 5); g.lineTo(x + 3, y); g.stroke();
      }
    }
    g.restore();

    g.strokeStyle = isPlum ? "rgba(135,96,178,0.45)" : "rgba(182,130,92,0.45)";
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(128 + s * 88, 512);
    g.bezierCurveTo(128 + s * 106, 562, 128 + s * 104, 620, 128 + s * 58, 768);
    g.stroke();
    g.fillStyle = "#e6cfa4";
    for (const [bx, by] of [[128 + s * 88, 650], [128 + s * 78, 696], [128 + s * 68, 740]]) {
      g.beginPath(); g.arc(bx, by, 3.6, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();

  // 2. Knit cardigan back & sleeves (256, 512, 256, 256)
  g.save();
  g.beginPath(); g.rect(256, 512, 256, 256); g.clip();
  const kg = g.createLinearGradient(256, 512, 512, 768);
  kg.addColorStop(0, c0); kg.addColorStop(0.5, c1); kg.addColorStop(1, c2);
  g.fillStyle = kg; g.fillRect(256, 512, 256, 256);
  for (let x = 260; x < 512; x += 6) {
    g.fillStyle = (x & 2) ? "rgba(255,235,215,0.12)" : "rgba(24,10,8,0.18)";
    g.fillRect(x, 512, 2, 256);
  }
  g.strokeStyle = "rgba(255,238,218,0.14)"; g.lineWidth = 1.5;
  for (let x = 268; x < 512; x += 18) {
    for (let y = 516; y < 768; y += 14) {
      g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y + 5); g.lineTo(x + 3, y); g.stroke();
    }
  }
  g.fillStyle = "rgba(24,10,8,0.22)";
  g.fillRect(344, 512, 3, 256); g.fillRect(422, 512, 3, 256);
  g.restore();
}

// Paints Lisa's bold blackwork botanical/creature forearm tattoo (photos 1, 3, 4).
function paintArmTattoo(g) {
  g.save();
  g.beginPath(); g.rect(128, 768, 128, 256); g.clip();
  const sg = g.createLinearGradient(128, 768, 256, 768);
  sg.addColorStop(0, "#b88272"); sg.addColorStop(0.35, "#d6a494"); sg.addColorStop(0.52, "#dfb09e");
  sg.addColorStop(0.72, "#ce9a89"); sg.addColorStop(1, "#b07b6c");
  g.fillStyle = sg; g.fillRect(128, 768, 128, 256);

  g.strokeStyle = "rgba(32,38,44,0.78)"; g.fillStyle = "rgba(32,38,44,0.62)"; g.lineCap = "round";
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(154, 800); g.bezierCurveTo(140, 845, 220, 885, 192, 965);
  g.moveTo(222, 815); g.bezierCurveTo(234, 865, 152, 910, 178, 982);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const y = 808 + i * 21, x = 186 + Math.sin(i * 1.1) * 20, s = i & 1 ? 1 : -1;
    g.beginPath(); g.ellipse(x + s * 10, y, 14, 5.5, s * 0.55, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(22,26,32,0.85)"; g.lineWidth = 2; g.stroke();
  }
  g.strokeStyle = "rgba(28,34,40,0.75)"; g.lineWidth = 2.2;
  g.beginPath(); g.arc(192, 875, 24, 0.3, Math.PI * 1.6); g.stroke();
  g.beginPath(); g.arc(184, 992, 7, 0, Math.PI * 2); g.stroke();
  g.restore();
}

// Builds Lisa's dedicated 2048x2048 high-resolution texture sheet:
//   - Top-left  1024x1024: ultra-crisp painted portrait face
//   - Top-right 512x1024 x2: ultra-detailed wavy dark chocolate-espresso & pink money-piece hair
//   - Bottom half (2048x1024): crisp 2x vector bodice, tartan plaid + lace hem, tattoo, socks, brogues, tome
function createLisaTex(cfg) {
  const c = document.createElement("canvas");
  c.width = c.height = 2048;
  const g = c.getContext("2d");

  // Native 1024x1024 high-res portrait
  paintFace(g);

  // Native 512x1024 ultra-crisp wavy strand & alpha-feathered hair painter.
  // Paints continuous wavy strands all the way down to y=1024, then cuts wispy tips via
  // destination-in alpha masking -> ZERO horizontal color step at the tips!
  const paintHairPanel = (x0, baseStops, strandCols, sheenCols) => {
    const tmp = document.createElement("canvas");
    tmp.width = 512; tmp.height = 1024;
    const tg = tmp.getContext("2d");

    const bg = tg.createLinearGradient(0, 0, 0, 1024);
    for (const [stop, col] of baseStops) bg.addColorStop(stop, col);
    tg.fillStyle = bg; tg.fillRect(0, 0, 512, 1024);

    // 160 fine overlapping gently S-waved hair strands running continuously from root (y=0) to tip (y=1024)
    tg.lineCap = "round";
    for (let i = 0; i < 160; i++) {
      const bx = 2 + (i / 159) * 508;
      const amp = 4.5 + (i % 5) * 2.2;
      const ph = i * 0.43;
      tg.strokeStyle = strandCols[i % strandCols.length];
      tg.lineWidth = 1.4 + (i % 4) * 0.85;
      tg.beginPath();
      tg.moveTo(bx, 0);
      for (let y = 64; y <= 1024; y += 64) {
        const sx = bx + Math.sin(y * 0.015 + ph) * amp;
        tg.lineTo(sx, y);
      }
      tg.stroke();
    }

    // Sleek narrow silk sheen band across upper-mid hair
    const sh = tg.createLinearGradient(0, 0, 0, 1024);
    for (const [stop, col] of sheenCols) sh.addColorStop(stop, col);
    tg.fillStyle = sh; tg.fillRect(0, 0, 512, 1024);

    // Alpha-only wispy tip cutout mask (y = 830..1024): cuts organic tapered locks & stray wisps
    // directly out of the continuous hair texture with ZERO color jump!
    const mask = document.createElement("canvas");
    mask.width = 512; mask.height = 1024;
    const mg = mask.getContext("2d");
    mg.fillStyle = "#ffffff";
    mg.fillRect(0, 0, 512, 834);
    for (let i = 0; i < 82; i++) {
      const f = i / 81;
      const cx = 4 + f * 504;
      const w = 8.5 + ((i * 19) % 9);
      const len = 64 + ((i * 37) % 122);
      const sway = Math.sin(i * 1.7) * 12;
      mg.beginPath();
      mg.moveTo(cx - w, 824);
      mg.lineTo(cx + w, 824);
      mg.quadraticCurveTo(cx + w * 0.42 + sway * 0.5, 836 + len * 0.55, cx + sway, 836 + len);
      mg.quadraticCurveTo(cx - w * 0.42 + sway * 0.5, 836 + len * 0.55, cx - w, 824);
      mg.closePath(); mg.fill();
    }
    mg.strokeStyle = "#ffffff"; mg.lineCap = "round";
    for (let i = 0; i < 120; i++) {
      const cx = 4 + ((i * 31 + 17) % 504);
      const len = 76 + ((i * 47) % 110);
      const sway = Math.cos(i * 2.1) * 14;
      mg.lineWidth = 3.2;
      mg.beginPath();
      mg.moveTo(cx, 826);
      mg.quadraticCurveTo(cx + sway * 0.5, 826 + len * 0.55, cx + sway, 826 + len);
      mg.stroke();
    }
    tg.globalCompositeOperation = "destination-in";
    tg.drawImage(mask, 0, 0);

    g.save();
    g.clearRect(x0, 0, 512, 1024);
    g.drawImage(tmp, x0, 0);
    g.restore();
  };

  // 1. Deep glossy dark chocolate-espresso wavy hair (1024, 0, 512, 1024 — matches uploaded_media_2 & 4!)
  paintHairPanel(
    1024,
    [[0.00, "#080404"], [0.22, "#120908"], [0.50, "#1a0e0c"], [0.82, "#150b0a"], [1.00, "#100807"]],
    ["rgba(56,31,24,0.28)", "rgba(5,2,3,0.42)", "rgba(38,20,16,0.26)", "rgba(86,52,38,0.16)"],
    [[0.00, "rgba(4,2,3,0.16)"], [0.25, "rgba(255,204,178,0.08)"], [0.30, "rgba(255,222,198,0.15)"], [0.36, "rgba(255,198,174,0.02)"], [0.68, "rgba(255,196,178,0.05)"], [1.00, "rgba(6,3,4,0.10)"]]
  );

  // 2. Vivid coral-rose / hot-pink money-piece front strands with crisp strand depth (1536, 0, 512, 1024)
  paintHairPanel(
    1536,
    [[0.00, "#4e142c"], [0.06, "#962252"], [0.16, "#cf3070"], [0.34, "#e44488"], [0.68, "#eb5e98"], [0.88, "#dc568c"], [1.00, "#ba3e72"]],
    ["rgba(255,222,238,0.28)", "rgba(96,12,46,0.34)", "rgba(232,96,154,0.24)", "rgba(154,28,76,0.24)"],
    [[0.00, "rgba(28,6,16,0.14)"], [0.24, "rgba(255,224,240,0.12)"], [0.32, "rgba(255,244,250,0.20)"], [0.44, "rgba(255,194,222,0.02)"], [1.00, "rgba(64,10,32,0.12)"]]
  );

  // Scale 2x for the crisp bottom half (bodice, knit, tartan plaid + lace hem, skin, tattoo, socks, brogues, tome, cloak)
  g.save();
  g.scale(2, 2);

  // 3 & 4. Librarian cardigan + open ruffled cream blouse
  paintLibrarianBodice(g, cfg);

  // 5. Razor-sharp procedural woven blue/amber/navy librarian tartan plaid + alpha-cutout scalloped eyelet lace hem (512, 512, 512, 256)
  g.save();
  g.beginPath(); g.rect(512, 512, 512, 256); g.clip();
  // Base slate-denim blue wool (exact /characters/lisa.jpg palette)
  g.fillStyle = "#3f5d84"; g.fillRect(512, 512, 512, 232);
  // 8 seamless horizontal tartan repeats (64px each) across 512px -> zero wrap seam around 32-pleat ring!
  const drawTartanBand = (pos, isV) => {
    const fill = (offset, thick, col) => {
      g.fillStyle = col;
      if (isV) g.fillRect(512 + pos + offset, 512, thick, 232);
      else g.fillRect(512, 512 + pos + offset, 512, thick);
    };
    fill(0, 18, "rgba(24,34,54,0.68)");       // deep twilight navy broad stripe
    fill(18, 4, "rgba(58,86,120,0.45)");      // mid steel blue accent
    fill(24, 6, "rgba(222,126,64,0.82)");     // warm burnt-amber terracotta stripe
    fill(32, 2, "rgba(242,230,210,0.72)");    // crisp cream oatmeal overcheck pinstripe
    fill(36, 6, "rgba(222,126,64,0.82)");     // twin burnt-amber stripe
    fill(44, 10, "rgba(24,34,54,0.52)");      // secondary charcoal-navy bar
    fill(56, 3, "rgba(240,154,92,0.55)");     // fine warm copper thread
  };
  for (let x = 0; x < 512; x += 64) drawTartanBand(x, true);
  for (let y = 0; y < 232; y += 58) drawTartanBand(y, false);
  // Fine diagonal 2x2 woven wool twill micro-texture
  g.strokeStyle = "rgba(255,248,236,0.07)"; g.lineWidth = 1;
  for (let d = -256; d < 512; d += 4) {
    g.beginPath(); g.moveTo(512 + d, 512); g.lineTo(512 + d + 232, 744); g.stroke();
  }
  // Subtle vertical shadow modulation aligned to the 32 pleats (16px per pleat) + waist shadow
  for (let p = 0; p < 32; p++) {
    const px = 512 + p * 16;
    const pg = g.createLinearGradient(px, 512, px + 16, 512);
    pg.addColorStop(0, "rgba(10,14,26,0.22)");
    pg.addColorStop(0.5, "rgba(255,248,240,0.06)");
    pg.addColorStop(1, "rgba(10,14,26,0.22)");
    g.fillStyle = pg; g.fillRect(px, 512, 16, 232);
  }
  const wst = g.createLinearGradient(512, 512, 512, 548);
  wst.addColorStop(0, "rgba(12,16,28,0.34)"); wst.addColorStop(1, "rgba(12,16,28,0)");
  g.fillStyle = wst; g.fillRect(512, 512, 512, 36);

  // Alpha-cutout scalloped white Victorian eyelet lace hem (y = 740..768): 32 crisp arches with transparent notches!
  g.clearRect(512, 744, 512, 24);
  g.fillStyle = "#faf6f2"; g.fillRect(512, 738, 512, 14);
  g.strokeStyle = "rgba(145,132,165,0.42)"; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(512, 740); g.lineTo(1024, 740); g.stroke();
  for (let i = 0; i < 32; i++) {
    const cx = 512 + i * 16 + 8;
    // Crisp opaque white lace scallop arch
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(cx, 754, 7.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(195,185,210,0.65)"; g.lineWidth = 1.2; g.stroke();
    // Delicate Victorian eyelet punch in center of each scallop
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(cx, 753, 2.1, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = "rgba(175,165,190,0.75)"; g.lineWidth = 1.0;
    g.beginPath(); g.arc(cx, 753, 2.3, 0, Math.PI * 2); g.stroke();
  }
  g.restore();

  // 6. Calibrated warm porcelain studio skin matching face & cleavage (0, 768, 128, 256)
  const sg = g.createLinearGradient(0, 768, 128, 768);
  sg.addColorStop(0, "#b88272"); sg.addColorStop(0.35, "#d6a494"); sg.addColorStop(0.52, "#dfb09e");
  sg.addColorStop(0.72, "#ce9a89"); sg.addColorStop(1, "#b07b6c");
  g.fillStyle = sg; g.fillRect(0, 768, 128, 256);

  // 7. Left forearm blackwork tattoo (128, 768, 128, 256)
  paintArmTattoo(g);

  // 8. Slouched warm tan ribbed librarian socks with horizontal slouch crease shading (256, 768, 128, 256)
  const skt = g.createLinearGradient(256, 768, 384, 768);
  skt.addColorStop(0, "#9a765c"); skt.addColorStop(0.45, "#c59e80"); skt.addColorStop(0.65, "#cfa98c"); skt.addColorStop(1, "#946f56");
  g.fillStyle = skt; g.fillRect(256, 768, 128, 256);
  for (let x = 258; x < 384; x += 6) {
    g.fillStyle = (x & 2) ? "rgba(255,236,216,0.12)" : "rgba(62,38,24,0.20)";
    g.fillRect(x, 768, 2, 256);
  }
  for (const fy of [794, 838, 888, 944, 984]) {
    const fg = g.createLinearGradient(256, fy - 8, 256, fy + 10);
    fg.addColorStop(0, "rgba(255,235,214,0.16)"); fg.addColorStop(0.45, "rgba(48,28,16,0.28)"); fg.addColorStop(1, "rgba(48,28,16,0)");
    g.fillStyle = fg; g.fillRect(256, fy - 8, 128, 18);
  }

  // 9. Vintage brown leather brogue oxfords with wingtip perforations, welt stitching & tied bow (384, 768, 128, 128)
  const shg = g.createLinearGradient(384, 768, 384, 896);
  shg.addColorStop(0, "#824826"); shg.addColorStop(0.28, "#96542c");
  shg.addColorStop(0.62, "#5c2f15"); shg.addColorStop(0.84, "#311609"); shg.addColorStop(1, "#180a04");
  g.fillStyle = shg; g.fillRect(384, 768, 128, 128);
  // Brogue wingtip stitched seam + punched leather medallions
  g.strokeStyle = "rgba(232,168,112,0.46)"; g.lineWidth = 1.6; g.setLineDash([3, 2.5]);
  g.beginPath(); g.moveTo(386, 848); g.quadraticCurveTo(448, 832, 510, 848); g.stroke();
  g.setLineDash([]);
  g.fillStyle = "rgba(26,11,5,0.62)";
  for (let x = 398; x <= 498; x += 10) {
    const y = 846 - Math.sin(((x - 398) / 100) * Math.PI) * 10;
    g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fill();
  }
  // Criss-cross dark leather laces + brass eyelets + tied bow at top of instep
  g.fillStyle = "rgba(24,10,5,0.52)"; g.fillRect(432, 774, 32, 54);
  g.strokeStyle = "#221007"; g.lineWidth = 3.0; g.lineCap = "round";
  for (let ly = 782; ly <= 820; ly += 9.5) {
    g.beginPath(); g.moveTo(430, ly); g.lineTo(466, ly + 5.5); g.moveTo(466, ly); g.lineTo(430, ly + 5.5); g.stroke();
  }
  // Tied lace bow loops
  g.strokeStyle = "#281308"; g.lineWidth = 2.6;
  g.beginPath();
  g.ellipse(438, 777, 8, 3.5, -0.35, 0, Math.PI * 2);
  g.ellipse(458, 777, 8, 3.5, 0.35, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#c8965e";
  for (let ly = 782; ly <= 820; ly += 9.5) {
    g.beginPath(); g.arc(430, ly + 2.8, 2.0, 0, Math.PI * 2); g.arc(466, ly + 2.8, 2.0, 0, Math.PI * 2); g.fill();
  }
  // Dark welt sole with warm tan welt stitch line
  g.fillStyle = "#180b04"; g.fillRect(384, 878, 128, 18);
  g.strokeStyle = "rgba(196,136,78,0.52)"; g.lineWidth = 1.4; g.setLineDash([4, 3]);
  g.beginPath(); g.moveTo(384, 880); g.lineTo(512, 880); g.stroke();
  g.setLineDash([]);

  // 10. Embossed gilt-trimmed navy leather library tome with raised spine ribs (384, 896, 128, 128)
  const bkg = g.createLinearGradient(384, 896, 512, 1024);
  bkg.addColorStop(0, "#24375c"); bkg.addColorStop(0.5, "#1b2a48"); bkg.addColorStop(1, "#121d34");
  g.fillStyle = bkg; g.fillRect(384, 896, 128, 128);
  g.strokeStyle = "#e6c16c"; g.lineWidth = 3.5; g.strokeRect(393, 905, 110, 110);
  g.strokeStyle = "rgba(230,193,108,0.58)"; g.lineWidth = 1.6; g.strokeRect(400, 912, 96, 96);
  // Central gilt library emblem + spine ribs
  g.strokeStyle = "#e8c876"; g.lineWidth = 2.0;
  g.beginPath(); g.arc(448, 960, 18, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(448, 944); g.lineTo(448, 976); g.moveTo(434, 960); g.lineTo(462, 960); g.stroke();
  for (const ry of [920, 944, 976, 1000]) {
    g.fillStyle = "rgba(232,198,118,0.42)"; g.fillRect(386, ry, 10, 3);
  }

  // 11. Cream-white scalloped lace (top 128px) + crisp lined paper book pages (bottom 128px) (512, 768, 128, 256)
  g.fillStyle = "#fcf8ff"; g.fillRect(512, 768, 128, 176);
  g.fillStyle = "#e4d8ee";
  for (let y = 780; y < 936; y += 20) for (let x = 520; x < 640; x += 20) {
    g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#ffffff";
  for (let x = 512; x < 640; x += 16) { g.beginPath(); g.arc(x + 8, 938, 7.5, 0, Math.PI * 2); g.fill(); }
  // Cream lined book page edges (512, 944, 128, 80)
  g.fillStyle = "#f2e9d8"; g.fillRect(512, 944, 128, 80);
  g.fillStyle = "rgba(130,110,88,0.28)";
  for (let x = 516; x < 640; x += 6) g.fillRect(x, 944, 1.5, 80);

  // 12. Silver metal / dark leather accent (640, 768, 128, 256)
  const smg = g.createLinearGradient(640, 768, 768, 896);
  smg.addColorStop(0, "#ffffff"); smg.addColorStop(0.4, "#c6d0de"); smg.addColorStop(0.7, "#f2f6ff"); smg.addColorStop(1, "#8490a4");
  g.fillStyle = smg; g.fillRect(640, 768, 128, 128);
  g.fillStyle = "#181820"; g.fillRect(640, 896, 128, 128);

  // 13. Twilight violet starry Cloak of Darkness (768, 768, 256, 256)
  const cg = g.createLinearGradient(768, 768, 768, 1024);
  cg.addColorStop(0, "#3e2674"); cg.addColorStop(0.6, "#261654"); cg.addColorStop(1, "#160c36");
  g.fillStyle = cg; g.fillRect(768, 768, 256, 256);
  g.fillStyle = "#f2ecff";
  for (let i = 0; i < 96; i++) {
    const sx = 776 + ((i * 89) % 240), sy = 776 + ((i * 59) % 240), r = (i % 4 === 0) ? 3 : 2;
    g.fillRect(sx, sy, r, r);
  }
  g.strokeStyle = "rgba(218,196,255,0.45)"; g.lineWidth = 4; g.strokeRect(774, 774, 244, 244);
  g.restore(); // end 2x scale for bottom half

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;

  // Softly blend warm knit tone onto socks from /characters/lisa.jpg (scaled cleanly to 2048 coords)
  loadRefPhoto((img) => {
    g.save();
    g.globalAlpha = 0.22;
    g.drawImage(img, 240, 646, 36, 48, 512, 1536, 256, 512);
    g.restore();
    tex.needsUpdate = true;
  });

  return { tex, canvas: c };
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

// Smooth-shaded quad with exact per-vertex UV coordinates [ua, ub, uc, ud].
function quadVerts(g, a, b, c, d, na, nb, nc, nd, ua, ub, uc, ud, col = [1, 1, 1], emi = 0) {
  const base = g.p.length / 3;
  g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  g.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2], nd[0], nd[1], nd[2]);
  g.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1], ud[0], ud[1]);
  for (let k = 0; k < 4; k++) g.c.push(col[0], col[1], col[2], emi);
  g.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// Smooth analytical multi-ring anatomical loft with smooth per-vertex normals & optional shaping.
function loft(g, rings, { n = 24, front = LU.skin, back = null, col = [1, 1, 1], emi = 0, cap = "", shape = null, normFn = null, skipFn = null, uvFn = null } = {}) {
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
      let y = rg.y;
      let z = (rg.cz || 0) + c * rz;
      if (rg.fp && c > 0) z += Math.pow(c, 1.5) * rg.fp;
      if (rg.bp && c < 0) z -= Math.pow(-c, 1.5) * rg.bp;
      if (rg.glute && c < 0) {
        const lobeL = Math.exp(-Math.pow((a + Math.PI - 0.50) / 0.48, 2));
        const lobeR = Math.exp(-Math.pow((a - Math.PI + 0.50) / 0.48, 2));
        const cleft = Math.exp(-Math.pow((Math.abs(a) - Math.PI) / 0.15, 2));
        z -= (lobeL + lobeR) * rg.glute - cleft * rg.glute * 0.30;
      }
      const pt = [x, y, z];
      if (shape) shape(a, r, pt, rg);
      P[r][k] = pt;
    }
  }

  for (let r = 0; r < R; r++) {
    const rD = Math.max(0, r - 1), rU = Math.min(R - 1, r + 1);
    for (let k = 0; k < n; k++) {
      const kL = (k - 1 + n) % n, kR = (k + 1) % n;
      const pL = P[r][kL], pR = P[r][kR], pD = P[rD][k], pU = P[rU][k];
      const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
      const vx = pU[0] - pD[0], vy = pU[1] - pD[1], vz = pU[2] - pD[2];
      let nm = norm3(ty * vz - tz * vy, tz * vx - tx * vz, tx * vy - ty * vx);
      if (normFn) nm = normFn(r, k, P[r][k], nm, (k / n) * Math.PI * 2 - Math.PI);
      N[r][k] = nm;
    }
  }

  for (let r = 0; r < R - 1; r++) {
    const r0 = rings[r], r1 = rings[r + 1];
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const a0 = (k / n) * Math.PI * 2 - Math.PI;
      const a1 = ((k + 1) / n) * Math.PI * 2 - Math.PI;
      const mid = (a0 + a1) * 0.5;
      if (skipFn && skipFn(r, mid)) continue;
      const away = Math.cos(mid) < 0 && back;
      const uv = uvFn ? uvFn(r, mid) : (away ? bUV : front);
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

  const capRing = (rIdx, up) => {
    const rg = rings[rIdx], ny = up ? 1 : -1;
    const ctr = [rg.cx || 0, rg.y + ny * 0.004, rg.cz || 0];
    const cn = [0, ny, 0];
    const uv = bUV;
    const cu = (uv[0] + uv[1]) * 0.5, cv = (uv[2] + uv[3]) * 0.5;
    for (let k = 0; k < n; k += 2) {
      const k1 = (k + 1) % n, k2 = (k + 2) % n;
      if (up) g.quadSmooth(P[rIdx][k], P[rIdx][k1], P[rIdx][k2], ctr, N[rIdx][k], N[rIdx][k1], N[rIdx][k2], cn, null, col, emi, [cu, cu, cv, cv]);
      else g.quadSmooth(P[rIdx][k2], P[rIdx][k1], P[rIdx][k], ctr, N[rIdx][k2], N[rIdx][k1], N[rIdx][k], cn, null, col, emi, [cu, cu, cv, cv]);
    }
  };
  if (cap.includes("t")) capRing(R - 1, true);
  if (cap.includes("b")) capRing(0, false);
}

function addRing3D(g, cx, cy, cz, rad, thick, axis, uv, col = [1, 1, 1], emi = 0.28, segs = 16) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const r0 = rad - thick, r1 = rad;
    const pt = (r, c, s, d) => axis === "z"
      ? [cx + c * r, cy + s * r, cz + d]
      : axis === "x"
        ? [cx + d, cy + c * r, cz + s * r]
        : [cx + c * r, cy + d, cz + s * r];
    const nOut = axis === "z" ? [0, 0, 1] : axis === "x" ? [1, 0, 0] : [0, 1, 0];
    g.quadSmooth(pt(r1, c0, s0, thick * 0.6), pt(r1, c1, s1, thick * 0.6), pt(r0, c1, s1, thick * 0.6), pt(r0, c0, s0, thick * 0.6), nOut, nOut, nOut, nOut, null, col, emi, uv);
    g.quadSmooth(pt(r0, c0, s0, -thick * 0.6), pt(r0, c1, s1, -thick * 0.6), pt(r1, c1, s1, -thick * 0.6), pt(r1, c0, s0, -thick * 0.6), [-nOut[0], -nOut[1], -nOut[2]], [-nOut[0], -nOut[1], -nOut[2]], [-nOut[0], -nOut[1], -nOut[2]], [-nOut[0], -nOut[1], -nOut[2]], null, col, emi, uv);
  }
}

// Recomputes area-weighted smooth vertex normals across an indexed triangle mesh.
function recomputeSmoothNormals(vx, vy, vz, idx, nx, ny, nz) {
  nx.fill(0); ny.fill(0); nz.fill(0);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ux = vx[b] - vx[a], uy = vy[b] - vy[a], uz = vz[b] - vz[a];
    const wx = vx[c] - vx[a], wy = vy[c] - vy[a], wz = vz[c] - vz[a];
    const fnx = uy * wz - uz * wy, fny = uz * wx - ux * wz, fnz = ux * wy - uy * wx;
    nx[a] += fnx; ny[a] += fny; nz[a] += fnz;
    nx[b] += fnx; ny[b] += fny; nz[b] += fnz;
    nx[c] += fnx; ny[c] += fny; nz[c] += fnz;
  }
  for (let i = 0; i < nx.length; i++) {
    const l = Math.hypot(nx[i], ny[i], nz[i]) || 1;
    nx[i] /= l; ny[i] /= l; nz[i] /= l;
  }
}

// Builds a smooth PS2 BufferGeometry directly from a 2x Loop-subdivided watertight part in LISA_BODY_DATA.
// Emits unindexed per-triangle vertices so UV panel boundaries (face/hair, blouse/cardigan, skin/sock)
// stay razor-sharp with ZERO atlas smearing, while preserving 100% smooth precomputed vertex normals!
function buildLaraPart(partName, mat, opts = {}) {
  const part = LISA_BODY_DATA.parts[partName];
  const rawP = part.p, rawN = part.n, idx = part.i;
  const nv = rawP.length / 3, nt = idx.length / 3;
  const vx = new Float32Array(nv), vy = new Float32Array(nv), vz = new Float32Array(nv);
  const nx = new Float32Array(nv), ny = new Float32Array(nv), nz = new Float32Array(nv);

  for (let i = 0; i < nv; i++) {
    const o = i * 3;
    vx[i] = rawP[o] * 1e-4; vy[i] = rawP[o + 1] * 1e-4; vz[i] = rawP[o + 2] * 1e-4;
    nx[i] = rawN[o] * 1e-3; ny[i] = rawN[o + 1] * 1e-3; nz[i] = rawN[o + 2] * 1e-3;
  }

  if (opts.deform) {
    opts.deform(vx, vy, vz, nx, ny, nz, nv);
    recomputeSmoothNormals(vx, vy, vz, idx, nx, ny, nz);
  }

  const pos = new Float32Array(nt * 9);
  const norm = new Float32Array(nt * 9);
  const uv = new Float32Array(nt * 6);
  const col = new Float32Array(nt * 12);

  const clampUV = (val, lo, hi) => Math.max(lo, Math.min(hi, val));
  for (let t = 0; t < nt; t++) {
    const ia = idx[t * 3], ib = idx[t * 3 + 1], ic = idx[t * 3 + 2];
    const cx = (vx[ia] + vx[ib] + vx[ic]) / 3;
    const cy = (vy[ia] + vy[ib] + vy[ic]) / 3;
    const cz = (vz[ia] + vz[ib] + vz[ic]) / 3;
    const tnx = (nx[ia] + nx[ib] + nx[ic]) / 3;
    const tny = (ny[ia] + ny[ib] + ny[ic]) / 3;
    const tnz = (nz[ia] + nz[ib] + nz[ic]) / 3;

    const reg = opts.triRegion ? opts.triRegion(cx, cy, cz, tnx, tny, tnz) : (opts.uv || LU.skin);
    const cRgba = opts.triCol ? opts.triCol(reg, cx, cy, cz) : [1.0, 0.99, 0.99, 0.055];
    const corners = [ia, ib, ic];
    for (let k = 0; k < 3; k++) {
      const vi = corners[k];
      const o3 = (t * 3 + k) * 3, o2 = (t * 3 + k) * 2, o4 = (t * 3 + k) * 4;
      pos[o3] = vx[vi]; pos[o3 + 1] = vy[vi]; pos[o3 + 2] = vz[vi];
      norm[o3] = nx[vi]; norm[o3 + 1] = ny[vi]; norm[o3 + 2] = nz[vi];
      const [uVal, vVal] = opts.vertUV
        ? opts.vertUV(vx[vi], vy[vi], vz[vi], nx[vi], ny[vi], nz[vi], reg, cx, cy, cz)
        : [
            reg[0] + (reg[1] - reg[0]) * (0.5 + Math.atan2(vx[vi], vz[vi]) / (Math.PI * 2)),
            reg[2] + (reg[3] - reg[2]) * 0.5,
          ];
      uv[o2] = clampUV(uVal, reg[0], reg[1]);
      uv[o2 + 1] = clampUV(vVal, reg[2], reg[3]);
      col[o4] = cRgba[0]; col[o4 + 1] = cRgba[1]; col[o4 + 2] = cRgba[2]; col[o4 + 3] = cRgba[3];
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const normAttr = new THREE.BufferAttribute(norm, 3);
  if (opts.dynamic) {
    posAttr.setUsage(THREE.DynamicDrawUsage);
    normAttr.setUsage(THREE.DynamicDrawUsage);
  }
  geo.setAttribute("position", posAttr);
  geo.setAttribute("normal", normAttr);
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("col", new THREE.BufferAttribute(col, 4));
  geo.computeBoundingSphere();

  const m = new THREE.Mesh(geo, mat);
  if (opts.parent) opts.parent.add(m);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);

  let updateBounce = null;
  if (opts.dynamic && opts.bounceWeights) {
    const restX = new Float32Array(vx), restY = new Float32Array(vy), restZ = new Float32Array(vz);
    // Multi-point soft-body weights: core whole-breast pendulum (wCL/R) + lower/outer trailing lobe wave (wLL/R)
    const wCL = new Float32Array(nv), wCR = new Float32Array(nv);
    const wLL = new Float32Array(nv), wLR = new Float32Array(nv);
    opts.bounceWeights(restX, restY, restZ, wCL, wCR, wLL, wLR, nv);
    // Upper-pectoral pendulum pivots (anchored at upper chest attachment, NOT pinned at bottom/outer edge!)
    const pivX = 0.056, pivY = 0.305, pivZ = 0.052;
    updateBounce = (stL, stR, breath) => {
      // Node A = whole-breast cohesive pendulum swing around upper-pectoral pivot; Node B = lower/outer trailing lobe wave
      const applySide = (rx, ry, rz, st, sx, wc, wl) => {
        const yA = st.yA + breath * 0.85, xA = st.xA;
        const yB = st.yB + breath * 0.55, xB = st.xB;
        // Pendulum pitch & yaw around upper-pectoral anchor moves entire lower & outer curve cohesively!
        const pitch = -yA * 4.4;
        const yaw = xA * 3.2;
        const dyP = ry - pivY, dzP = rz - pivZ, dxP = rx - sx * pivX;
        const pY = dyP * Math.cos(pitch) - dzP * Math.sin(pitch) - dyP;
        const pZ = dyP * Math.sin(pitch) + dzP * Math.cos(pitch) - dzP;
        const pX = dxP * Math.cos(yaw) + dzP * Math.sin(yaw) - dxP;
        // Secondary trailing wave across the full rounded lower/outer lobe + volume-preserving radial roundness
        const lY = yB * 0.72;
        const lX = xB * 0.65 + sx * Math.max(0, yA) * 0.22; // gentle outward round spread on upward lift
        const lZ = (yA > 0 ? yA * 0.22 : yA * 0.10) + (yB - yA) * 0.18;
        return [
          pX * wc + lX * wl,
          pY * wc + lY * wl,
          pZ * wc + lZ * wl,
        ];
      };
      for (let i = 0; i < nv; i++) {
        const wcl = wCL[i], wcr = wCR[i], wll = wLL[i], wlr = wLR[i];
        if (wcl > 0.001 || wcr > 0.001 || wll > 0.001 || wlr > 0.001) {
          let dx = 0, dy = 0, dz = 0;
          if (wcl > 0.001 || wll > 0.001) {
            const d = applySide(restX[i], restY[i], restZ[i], stL, -1, wcl, wll);
            dx += d[0]; dy += d[1]; dz += d[2];
          }
          if (wcr > 0.001 || wlr > 0.001) {
            const d = applySide(restX[i], restY[i], restZ[i], stR, 1, wcr, wlr);
            dx += d[0]; dy += d[1]; dz += d[2];
          }
          vx[i] = restX[i] + dx;
          vy[i] = restY[i] + dy;
          vz[i] = restZ[i] + dz;
        }
      }
      recomputeSmoothNormals(vx, vy, vz, idx, nx, ny, nz);
      for (let t = 0; t < nt; t++) {
        for (let k = 0; k < 3; k++) {
          const vi = idx[t * 3 + k], o3 = (t * 3 + k) * 3;
          pos[o3] = vx[vi]; pos[o3 + 1] = vy[vi]; pos[o3 + 2] = vz[vi];
          norm[o3] = nx[vi]; norm[o3 + 1] = ny[vi]; norm[o3 + 2] = nz[vi];
        }
      }
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    };
  }

  const sampleSurfaceZ = (tx, ty) => {
    let wSum = 0, zSum = 0;
    for (let i = 0; i < nv; i++) {
      if (vz[i] < 0.01) continue;
      const d2 = Math.pow(vx[i] - tx, 2) + Math.pow(vy[i] - ty, 2);
      if (d2 < 0.0020) {
        const w = 1 / (d2 + 0.00004);
        wSum += w; zSum += vz[i] * w;
      }
    }
    return wSum > 0 ? zSum / wSum : 0.085;
  };

  return { mesh: m, updateBounce, sampleSurfaceZ, bb: part.bb };
}

// Sculpted 28x18 center-parted 3D hair crown dome (ZERO bald spot!), 10 alpha-feathered framing bangs & side waves,
// sculpted outer ears + dark stretched ear tunnels, and 3D silver piercings fitted directly to Lara's subdivided head.
function buildHairCrownAndDetails(g, pinkTint) {
  const hd = LU.hairDark, hp = LU.hairPink;

  // Sculpted outer ears + dark stretched ear tunnels (uploaded_media_1 & 3)
  for (const s of [-1, 1]) {
    loft(g, [
      { y: 0.068, rx: 0.007, rz: 0.011, cx: s * 0.080, cz: -0.008, v: 0.2 },
      { y: 0.092, rx: 0.012, rz: 0.016, cx: s * 0.084, cz: -0.010, v: 0.55 },
      { y: 0.118, rx: 0.009, rz: 0.014, cx: s * 0.080, cz: -0.008, v: 0.9 },
    ], { n: 10, front: LU.skin, emi: 0.05, cap: "tb" });
    addRing3D(g, s * 0.085, 0.070, -0.007, 0.0105, 0.0036, "x", LU.metal, [0.30, 0.32, 0.38], 0.14, 12);
  }

  // Fine 3D silver piercing hardware fitted right onto Lara's sculpted nose & left brow
  const silvUV = [LU.metal[0], LU.metal[1], LU.metal[2] + (LU.metal[3] - LU.metal[2]) * 0.55, LU.metal[3]];
  addRing3D(g, 0.0135, 0.076, 0.117, 0.0046, 0.0011, "x", silvUV, [1.14, 1.18, 1.24], 0.30, 10);
  for (const [bx, by, bz] of [[0.0445, 0.136, 0.092], [0.0455, 0.127, 0.093]]) {
    loft(g, [
      { y: by - 0.0016, rx: 0.0016, rz: 0.0016, cx: bx, cz: bz, v: 0.6 },
      { y: by,          rx: 0.0019, rz: 0.0019, cx: bx, cz: bz, v: 0.8 },
      { y: by + 0.0016, rx: 0.0016, rz: 0.0016, cx: bx, cz: bz, v: 0.95 },
    ], { n: 6, front: silvUV, col: [0.85, 0.88, 0.96], emi: 0.24, cap: "tb" });
  }

  // FULL 28x18 FRONT-TO-BACK CENTER-PARTED 3D HAIR CROWN DOME hugging Lara's subdivided skull
  // (sleek oval profile — ZERO cat-ear temple wings, ZERO forehead stripe, ZERO back-of-head ridge!)
  const smst = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const darkTint = [0.76, 0.72, 0.74];
  {
    const NU = 28, NV = 18;
    const HP = Array.from({ length: NV + 1 }, () => new Array(NU + 1));
    const HN = Array.from({ length: NV + 1 }, () => new Array(NU + 1));
    const cz0 = -0.006;

    for (let iv = 0; iv <= NV; iv++) {
      const fv = iv / NV;
      for (let iu = 0; iu <= NU; iu++) {
        const u = (iu / NU) * 2 - 1;
        const au = Math.abs(u);
        // Natural soft inverted-V center part hairline arching cleanly at center & curving smoothly over temples
        const frontArch = (1 - Math.min(1, fv * 2.8)) * (0.068 * Math.exp(-Math.pow(u / 0.16, 2)) - 0.065 * Math.pow(au, 1.25));
        const beta = 0.39 + frontArch + fv * 3.14;
        const sinB = Math.sin(beta), cosB = Math.cos(beta);
        // Smooth continuous maxAlpha wraps gently down temples (zero pink corner tabs, zero skull sliver!)
        const maxAlpha = 1.32 + 0.32 * Math.sin(Math.min(1, fv * 1.15) * Math.PI * 0.65);
        const alpha = u * maxAlpha;
        const sinA = Math.sin(alpha), cosA = Math.cos(alpha);

        const ux = sinA, uy = cosA * sinB, uz = cosA * cosB;
        // Clean clearance outside upper skull (zero dark skull pokethrough at forehead/temples!)
        const rx = 0.104 + 0.009 * Math.sin(fv * Math.PI);
        const ry = 0.127 + 0.005 * (1 - au);
        const rz = uz > 0 ? 0.124 : 0.126;

        const wave = Math.sin(fv * 10.5 + au * 4.5) * 0.0014 * Math.sin(au * Math.PI);
        const topMask = Math.max(0, Math.sin(Math.min(1, fv * 1.25) * Math.PI));
        const partDip = Math.exp(-Math.pow(u / 0.062, 2)) * 0.0046 * topMask;
        const partLift = Math.exp(-Math.pow((au - 0.24) / 0.20, 2)) * 0.0040 * topMask;

        // Smooth front-forehead & rear-occiput tuck vanishes seamlessly into skin & under back mane!
        const frontEdgeTuck = 1.0 - (1.0 - smst(0.0, 0.10, fv)) * 0.045;
        const rearEdgeTuck = 1.0 - smst(0.66, 1.0, fv) * 0.20;
        const edgeTuck = frontEdgeTuck * rearEdgeTuck;
        HP[iv][iu] = [
          ux * (rx + wave) * edgeTuck,
          0.125 + uy * (ry + partLift - partDip),
          cz0 + uz * (rz + wave) * edgeTuck,
        ];
      }
    }

    for (let iv = 0; iv <= NV; iv++) {
      const iD = Math.max(0, iv - 1), iU = Math.min(NV, iv + 1);
      for (let iu = 0; iu <= NU; iu++) {
        const jL = Math.max(0, iu - 1), jR = Math.min(NU, iu + 1);
        const pL = HP[iv][jL], pR = HP[iv][jR], pD = HP[iD][iu], pU = HP[iU][iu];
        const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
        const vx = pU[0] - pD[0], vy = pU[1] - pD[1], vz = pU[2] - pD[2];
        HN[iv][iu] = norm3(ty * vz - tz * vy, tz * vx - tx * vz, tx * vy - ty * vx);
      }
    }

    for (let iv = 0; iv < NV; iv++) {
      const fvMid = (iv + 0.5) / NV;
      const isMoneyPiece = fvMid < 0.16;
      const hr = isMoneyPiece ? hp : hd;
      const tint = isMoneyPiece ? pinkTint : darkTint;
      const emi = isMoneyPiece ? 0.03 : 0.02;
      for (let iu = 0; iu < NU; iu++) {
        const u0 = (iu / NU) * 2 - 1, u1 = ((iu + 1) / NU) * 2 - 1;
        const s0 = Math.abs(u0), s1 = Math.abs(u1);
        const tv0 = hr[3] - (hr[3] - hr[2]) * (isMoneyPiece ? (0.14 + s0 * 0.54) : (0.06 + s0 * 0.54));
        const tv1 = hr[3] - (hr[3] - hr[2]) * (isMoneyPiece ? (0.14 + s1 * 0.54) : (0.06 + s1 * 0.54));
        const tu0 = hr[0] + (hr[1] - hr[0]) * (0.10 + (iv / NV) * 0.80);
        const tu1 = hr[0] + (hr[1] - hr[0]) * (0.10 + ((iv + 1) / NV) * 0.80);
        quadVerts(
          g,
          HP[iv][iu], HP[iv][iu + 1], HP[iv + 1][iu + 1], HP[iv + 1][iu],
          HN[iv][iu], HN[iv][iu + 1], HN[iv + 1][iu + 1], HN[iv + 1][iu],
          [tu0, tv0], [tu0, tv1], [tu1, tv1], [tu1, tv0],
          tint, emi
        );
      }
    }
  }

  // Lush wavy framing money-piece bangs & dark brunette side waves emerging seamlessly FROM INSIDE the crown dome!
  const buildHairStrand = (s, cfgB) => {
    const { ptsCtrl, wMax, uvReg, tint, phase, emi = 0.03, rootTaper = 0.35, rootInset = 0.012 } = cfgB;
    const segs = 14, cols = 4;
    const pts = Array.from({ length: segs + 1 }, () => new Array(cols));
    const nms = Array.from({ length: segs + 1 }, () => new Array(cols));
    const [p0, p1, p2, p3] = ptsCtrl;

    for (let i = 0; i <= segs; i++) {
      const f = i / segs, mt = 1 - f;
      const bx = mt*mt*mt*p0[0] + 3*mt*mt*f*p1[0] + 3*mt*f*f*p2[0] + f*f*f*p3[0];
      const by = mt*mt*mt*p0[1] + 3*mt*mt*f*p1[1] + 3*mt*f*f*p2[1] + f*f*f*p3[1];
      const bz = mt*mt*mt*p0[2] + 3*mt*mt*f*p1[2] + 3*mt*f*f*p2[2] + f*f*f*p3[2];
      const waveAmp = Math.max(0, f - 0.24) * 0.0060;
      const cx = s * bx + s * Math.sin(f * 8.2 + phase) * waveAmp;
      const cy = by;
      const cz = bz + Math.cos(f * 6.8 + phase) * waveAmp * 0.65;

      const envRoot = Math.min(1, Math.pow(f / 0.20, 0.55));
      const envTip = Math.pow(Math.max(0, 1 - Math.max(0, (f - 0.58) / 0.42)), 0.72);
      const w = wMax * (rootTaper + (1 - rootTaper) * envRoot) * (0.16 + 0.84 * envTip);

      const ox0 = cx, oz0 = cz + 0.008;
      const oLen = Math.hypot(ox0, oz0) || 1;
      const ox = ox0 / oLen, oz = oz0 / oLen;
      const tx = oz * s, tz = -ox * s;

      // Tuck root smoothly INSIDE the curved 3D crown dome so blunt top edges NEVER poke out at temples!
      const inset = (1 - smst(0.0, 0.24, f)) * rootInset;

      for (let j = 0; j < cols; j++) {
        const u = (j / (cols - 1)) * 2 - 1;
        const arch = (1 - u * u) * (0.0038 * smst(0.0, 0.22, f) * (0.3 + 0.7 * envTip));
        const edgeHug = u * u * 0.0026;
        pts[i][j] = [
          cx + tx * (u * w) + ox * (arch - edgeHug - inset),
          cy + (1 - f) * (1 - u * u) * 0.0012,
          cz + tz * (u * w) + oz * (arch - edgeHug - inset),
        ];
        nms[i][j] = norm3(ox + tx * u * 0.38, 0.16 * (1 - f), oz + tz * u * 0.38);
      }
    }

    for (let i = 0; i < segs; i++) {
      const v0 = uvReg[3] - (uvReg[3] - uvReg[2]) * (i / segs);
      const v1 = uvReg[3] - (uvReg[3] - uvReg[2]) * ((i + 1) / segs);
      for (let j = 0; j < cols - 1; j++) {
        const u0 = uvReg[0] + (uvReg[1] - uvReg[0]) * (0.10 + (j / (cols - 1)) * 0.80);
        const u1 = uvReg[0] + (uvReg[1] - uvReg[0]) * (0.10 + ((j + 1) / (cols - 1)) * 0.80);
        const a = pts[i + 1][j], b = pts[i + 1][j + 1], c = pts[i][j + 1], d = pts[i][j];
        const na = nms[i + 1][j], nb = nms[i + 1][j + 1], nc = nms[i][j + 1], nd = nms[i][j];
        if (s > 0) quadVerts(g, a, b, c, d, na, nb, nc, nd, [u0, v1], [u1, v1], [u1, v0], [u0, v0], tint, emi);
        else quadVerts(g, b, a, d, c, nb, na, nd, nc, [u0, v1], [u1, v1], [u1, v0], [u0, v0], tint, emi);
      }
    }
  };

  for (const s of [-1, 1]) {
    // 6 staggered, softly S-waved layered front pink money-piece strands per side
    // Every root tucks smoothly INSIDE the 3D crown dome so ZERO blunt corners poke out at temples or top!
    // 0. Delicate wispy inner forehead/cheek tendril clearing her full eyebrow & barbell!
    buildHairStrand(s, {
      ptsCtrl: [
        [0.003, 0.218, 0.088],
        [0.045, 0.184, 0.102],
        [0.080, 0.114, 0.084],
        [0.072,  0.012, 0.056],
      ],
      wMax: 0.012, uvReg: hp, tint: pinkTint, phase: s * 0.4 + 0.1, emi: 0.03, rootTaper: 0.22, rootInset: 0.006,
    });
    // 1. Main inner pink curtain money-piece sweeping smoothly outside eyebrow & framing cheek
    buildHairStrand(s, {
      ptsCtrl: [
        [0.010, 0.222, 0.078],
        [0.056, 0.188, 0.092],
        [0.088, 0.104, 0.074],
        [0.080, -0.044, 0.048],
      ],
      wMax: 0.018, uvReg: hp, tint: pinkTint, phase: s * 0.9 + 0.5, emi: 0.03, rootTaper: 0.28, rootInset: 0.008,
    });
    // 2. Mid-front layered pink wave emerging seamlessly from inside upper temple dome
    buildHairStrand(s, {
      ptsCtrl: [
        [0.034, 0.214, 0.068],
        [0.070, 0.178, 0.078],
        [0.094, 0.094, 0.058],
        [0.088, -0.078, 0.036],
      ],
      wMax: 0.020, uvReg: hp, tint: pinkTint, phase: s * 1.4 + 1.1, emi: 0.03, rootTaper: 0.45, rootInset: 0.014,
    });
    // 3. Delicate wispy outer-cheek pink tendril
    buildHairStrand(s, {
      ptsCtrl: [
        [0.052, 0.204, 0.054],
        [0.080, 0.166, 0.060],
        [0.098, 0.086, 0.042],
        [0.094, -0.052, 0.024],
      ],
      wMax: 0.014, uvReg: hp, tint: pinkTint, phase: s * 2.1 + 1.8, emi: 0.03, rootTaper: 0.45, rootInset: 0.014,
    });
    // 4. Outer pink money-piece lock emerging smoothly from inside temple dome
    buildHairStrand(s, {
      ptsCtrl: [
        [0.066, 0.194, 0.036],
        [0.088, 0.156, 0.040],
        [0.102, 0.080, 0.024],
        [0.100, -0.096, 0.012],
      ],
      wMax: 0.023, uvReg: hp, tint: pinkTint, phase: s * 1.7 + 2.4, emi: 0.03, rootTaper: 0.55, rootInset: 0.016,
    });
    // 5. Lower cheek/shoulder rose highlight lock seamlessly meeting dark brunette side waves
    buildHairStrand(s, {
      ptsCtrl: [
        [0.074, 0.186, 0.018],
        [0.092, 0.148, 0.020],
        [0.104, 0.072, 0.008],
        [0.104, -0.112, -0.002],
      ],
      wMax: 0.021, uvReg: hp, tint: [pinkTint[0] * 0.86, pinkTint[1] * 0.80, pinkTint[2] * 0.88], phase: s * 2.5 + 0.9, emi: 0.025, rootTaper: 0.60, rootInset: 0.016,
    });

    // 4 LUSH OVERLAPPING DARK CHOCOLATE-ESPRESSO WAVY SIDE CURTAINS PER SIDE
    // (roots tucked 22mm inside curved dome side — ZERO temple seam or top ridge, ZERO ear gap!)
    buildHairStrand(s, {
      ptsCtrl: [
        [0.080, 0.174,  0.000],
        [0.096, 0.136,  0.000],
        [0.108, 0.064, -0.010],
        [0.112, -0.136, -0.022],
      ],
      wMax: 0.032, uvReg: hd, tint: darkTint, phase: s * 1.8 + 2.0, emi: 0.02, rootTaper: 0.65, rootInset: 0.022,
    });
    buildHairStrand(s, {
      ptsCtrl: [
        [0.082, 0.172, -0.024],
        [0.098, 0.134, -0.026],
        [0.110, 0.060, -0.038],
        [0.116, -0.150, -0.050],
      ],
      wMax: 0.036, uvReg: hd, tint: darkTint, phase: s * 2.3 + 3.1, emi: 0.02, rootTaper: 0.68, rootInset: 0.022,
    });
    buildHairStrand(s, {
      ptsCtrl: [
        [0.078, 0.182, -0.052],
        [0.094, 0.138, -0.054],
        [0.106, 0.056, -0.066],
        [0.112, -0.162, -0.080],
      ],
      wMax: 0.040, uvReg: hd, tint: darkTint, phase: s * 2.8 + 1.4, emi: 0.02, rootTaper: 0.72, rootInset: 0.018,
    });
    buildHairStrand(s, {
      ptsCtrl: [
        [0.070, 0.178, -0.078],
        [0.086, 0.132, -0.082],
        [0.098, 0.050, -0.094],
        [0.104, -0.172, -0.108],
      ],
      wMax: 0.044, uvReg: hd, tint: darkTint, phase: s * 3.1 + 2.7, emi: 0.02, rootTaper: 0.72, rootInset: 0.018,
    });
  }
}

// Curved skin-toned eyelid shutter nestled tightly inside each orbital socket for natural eye blinks & winks.
function buildEyelid(g, side) {
  const NX = 8, NY = 5;
  const P = Array.from({ length: NY + 1 }, () => new Array(NX + 1));
  const N = Array.from({ length: NY + 1 }, () => new Array(NX + 1));
  const sk = LU.skin;
  for (let j = 0; j <= NY; j++) {
    const v = j / NY;
    for (let i = 0; i <= NX; i++) {
      const u = (i / NX) * 2 - 1;
      const a = side * 0.36 + u * 0.16;
      const arch = (1 - u * u) * 0.0026 * (1 - v * 0.55);
      const rSurf = 0.101 + Math.exp(-Math.pow((Math.abs(a) - 0.36) / 0.11, 2)) * 0.0020 - Math.pow(u, 2) * 0.0022;
      const x = Math.sin(a) * (rSurf * 0.86) - side * 0.031;
      const y = -v * 0.0175 + arch;
      const z = Math.cos(a) * rSurf + 0.0024 - 0.096;
      P[j][i] = [x, y, z];
      N[j][i] = norm3(Math.sin(a) * 0.85, 0.18 - v * 0.35, Math.cos(a));
    }
  }
  for (let j = 0; j < NY; j++) {
    const isLash = j === NY - 1;
    const col = isLash ? [0.22, 0.16, 0.18] : [0.95, 0.86, 0.82];
    const v0 = sk[2] + (sk[3] - sk[2]) * (0.2 + j * 0.12);
    const v1 = sk[2] + (sk[3] - sk[2]) * (0.2 + (j + 1) * 0.12);
    for (let i = 0; i < NX; i++) {
      const u0 = sk[0] + (sk[1] - sk[0]) * (0.2 + (i / NX) * 0.6);
      const u1 = sk[0] + (sk[1] - sk[0]) * (0.2 + ((i + 1) / NX) * 0.6);
      quadVerts(
        g,
        P[j + 1][i], P[j + 1][i + 1], P[j][i + 1], P[j][i],
        N[j + 1][i], N[j + 1][i + 1], N[j][i + 1], N[j][i],
        [u0, v1], [u1, v1], [u1, v0], [u0, v0], col, isLash ? 0.02 : 0.05
      );
    }
  }
}

// Delicate silver chain + gleaming cross or heart pendant resting flush against Lara's real subdivided torso.
function buildPendantOnTorso(g, kind, sampleZ) {
  const s = [LU.metal[0], LU.metal[1], LU.metal[2] + (LU.metal[3] - LU.metal[2]) * 0.55, LU.metal[3]];
  const col = [1.18, 1.20, 1.28];
  const yBot = 0.252, yTop = 0.294;
  const zTop = sampleZ(0, yTop) + 0.0028;
  const zBot = sampleZ(0, yBot) + 0.0028;

  // Fine silver chain hugging Lara's collarbones & upper chest down into the cleavage V-neck
  const segs = 16;
  for (let i = 0; i < segs; i++) {
    const f0 = i / segs, f1 = (i + 1) / segs;
    const pt = (f) => {
      const u = (f - 0.5) * 2; // -1..+1
      const x = u * 0.046;
      const y = yTop + Math.pow(Math.abs(u), 1.45) * 0.052;
      const z = sampleZ(x, Math.min(0.342, y)) + 0.0026;
      return [x, y, z];
    };
    const p0 = pt(f0), p1 = pt(f1), t = 0.0017;
    g.quadSmooth(
      [p0[0], p0[1] - t, p0[2] + t], [p1[0], p1[1] - t, p1[2] + t],
      [p1[0], p1[1] + t, p1[2] + t], [p0[0], p0[1] + t, p0[2] + t],
      [0, 0.2, 1], [0, 0.2, 1], [0, 0.2, 1], [0, 0.2, 1], null, col, 0.34, s
    );
  }

  const barSlope = (x0, y0, x1, y1) => {
    const zOf = (yy) => zBot + (zTop - zBot) * ((yy - yBot) / (yTop - yBot));
    const z0f = zOf(y0) + 0.003, z0b = zOf(y0) - 0.002;
    const z1f = zOf(y1) + 0.003, z1b = zOf(y1) - 0.002;
    g.quadSmooth([x0, y0, z0f], [x1, y0, z0f], [x1, y1, z1f], [x0, y1, z1f], [0, 0.15, 0.98], [0, 0.15, 0.98], [0, 0.15, 0.98], [0, 0.15, 0.98], null, col, 0.42, s);
    g.quadSmooth([x1, y0, z0f], [x1, y0, z0b], [x1, y1, z1b], [x1, y1, z1f], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0], null, col, 0.30, s);
    g.quadSmooth([x0, y0, z0b], [x0, y0, z0f], [x0, y1, z1f], [x0, y1, z1b], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], null, col, 0.30, s);
    g.quadSmooth([x0, y1, z1f], [x1, y1, z1f], [x1, y1, z1b], [x0, y1, z1b], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0], null, col, 0.34, s);
    g.quadSmooth([x0, y0, z0b], [x1, y0, z0b], [x1, y0, z0f], [x0, y0, z0f], [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0], null, col, 0.24, s);
  };
  if (kind === "cross") {
    barSlope(-0.0034, yBot, 0.0034, yTop);
    barSlope(-0.0145, yBot + 0.024, 0.0145, yBot + 0.031);
  } else {
    barSlope(-0.009, yBot + 0.024, 0.009, yTop);
    barSlope(-0.005, yBot + 0.016, 0.005, yBot + 0.026);
  }
}

// Sculpted individual 2-segment tapered finger with smooth rounded fingertip.
function addFinger(g, base, dir1, len1, dir2, len2, r0, r1, r2) {
  const N = 8;
  const d1 = norm3(dir1[0], dir1[1], dir1[2]);
  const d2 = norm3(dir2[0], dir2[1], dir2[2]);
  const mid = [base[0] + d1[0] * len1, base[1] + d1[1] * len1, base[2] + d1[2] * len1];
  const tip = [mid[0] + d2[0] * len2, mid[1] + d2[1] * len2, mid[2] + d2[2] * len2];
  const kn = [base[0] + d1[0] * (len1 * 0.55), base[1] + d1[1] * (len1 * 0.55), base[2] + d1[2] * (len1 * 0.55)];
  const p2m = [mid[0] + d2[0] * (len2 * 0.65), mid[1] + d2[1] * (len2 * 0.65), mid[2] + d2[2] * (len2 * 0.65)];

  const centers = [base, kn, mid, p2m, tip];
  const dirs = [d1, d1, norm3(d1[0] + d2[0], d1[1] + d2[1], d1[2] + d2[2]), d2, d2];
  const rads = [r0, r0 * 0.90, r1, r1 * 0.84, r2];
  const R = centers.length;
  const P = Array.from({ length: R }, () => new Array(N));
  const Norm = Array.from({ length: R }, () => new Array(N));

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let r = 0; r < R; r++) {
    const W = dirs[r];
    const ref = Math.abs(W[0]) < 0.85 ? [1, 0, 0] : [0, 0, 1];
    const U = norm3(...cross(ref, W));
    const V = norm3(...cross(W, U));
    const rad = rads[r];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rx = rad * 1.06, ry = rad * 0.94;
      P[r][k] = [
        centers[r][0] + U[0] * ca * rx + V[0] * sa * ry,
        centers[r][1] + U[1] * ca * rx + V[1] * sa * ry,
        centers[r][2] + U[2] * ca * rx + V[2] * sa * ry,
      ];
      Norm[r][k] = norm3(U[0] * ca + V[0] * sa, U[1] * ca + V[1] * sa, U[2] * ca + V[2] * sa);
    }
  }

  const uv = LU.skin;
  const uMid = (uv[0] + uv[1]) * 0.5, vMid = (uv[2] + uv[3]) * 0.5;
  for (let r = 0; r < R - 1; r++) {
    const v0 = uv[2] + (uv[3] - uv[2]) * (0.2 + 0.6 * (r / (R - 1)));
    const v1 = uv[2] + (uv[3] - uv[2]) * (0.2 + 0.6 * ((r + 1) / (R - 1)));
    for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N;
      const u0 = uv[0] + (uv[1] - uv[0]) * (0.25 + 0.5 * (k / N));
      const u1 = uv[0] + (uv[1] - uv[0]) * (0.25 + 0.5 * ((k + 1) / N));
      g.quadSmooth(
        P[r][k], P[r][k1], P[r + 1][k1], P[r + 1][k],
        Norm[r][k], Norm[r][k1], Norm[r + 1][k1], Norm[r + 1][k],
        null, [1, 1, 1], 0.05, [u0, u1, v0, v1]
      );
    }
  }
  // Rounded fingertip dome
  const tipCap = [tip[0] + d2[0] * r2 * 0.9, tip[1] + d2[1] * r2 * 0.9, tip[2] + d2[2] * r2 * 0.9];
  for (let k = 0; k < N; k += 2) {
    const k1 = (k + 1) % N, k2 = (k + 2) % N;
    g.quadSmooth(P[R - 1][k], P[R - 1][k1], P[R - 1][k2], tipCap, Norm[R - 1][k], Norm[R - 1][k1], Norm[R - 1][k2], d2, null, [1, 1, 1], 0.05, [uMid, uMid, vMid, vMid]);
  }
}

// Sculpted 5-finger feminine hand: contoured wrist, cupped palm with thumb-pad & knuckle
// ridge, and all 5 individual 2-segment fingers (relaxed curl on open hand, gripping on book hand).
function buildHand(g, sx, holdBook) {
  // Slender wrist -> sculpted metacarpal palm (palm faces slightly inward toward -sx)
  loft(g, [
    { y: -0.056, rx: 0.0115, rz: 0.029, cx: -sx * 0.002, cz: 0.002, v: 0.10 },
    { y: -0.044, rx: 0.0142, rz: 0.031, cx: -sx * 0.001, cz: 0.003, v: 0.34 },
    { y: -0.024, rx: 0.0162, rz: 0.028, cx:  0.000,      cz: 0.004, v: 0.64 },
    { y: -0.004, rx: 0.0190, rz: 0.0215, cx: 0.000,      cz: 0.001, v: 0.88 },
    { y:  0.004, rx: 0.0215, rz: 0.0205, cx: 0.000,      cz: 0.000, v: 0.95 },
    { y:  0.012, rx: 0.0212, rz: 0.0202, cx: 0.000,      cz: 0.000, v: 1.00 }, // tucked overlap inside forearm (zero wrist seam!)
  ], {
    n: 22, front: LU.skin, emi: 0.05, cap: "b",
    shape: (a, r, pt) => {
      const inward = Math.sin(a) * (-sx); // >0 is palm inner face
      const fwd = Math.cos(a);            // >0 is thumb side (+Z)
      if (r >= 1 && r <= 3 && inward > 0) {
        const thenar = Math.exp(-Math.pow(a / 0.65, 2)) * (r === 2 ? 0.0046 : 0.0026);
        pt[0] += -sx * thenar;
        if (r === 1 && fwd < 0.3) pt[0] -= -sx * 0.0020;
      }
      if (r === 0 && inward < 0) pt[0] += sx * 0.0018;
    },
    normFn: (r, _k, _pt, nm, a) => r >= 4 ? norm3(Math.sin(a), 0.0, Math.cos(a)) : nm,
  });

  // Inward curl vector (toward palm -sx)
  const inX = -sx;
  if (!holdBook) {
    // Graceful relaxed feminine open hand: 5 natural gently curled fingers
    addFinger(g,
      [inX * 0.007, -0.020, 0.023],
      [inX * 0.34, -0.78, 0.52], 0.025,
      [inX * 0.56, -0.78, 0.28], 0.020,
      0.0072, 0.0058, 0.0042
    );
    addFinger(g,
      [inX * 0.002, -0.053, 0.020],
      [inX * 0.26, -0.95, 0.12], 0.026,
      [inX * 0.62, -0.78, 0.08], 0.020,
      0.0056, 0.0046, 0.0033
    );
    addFinger(g,
      [inX * 0.002, -0.055, 0.0065],
      [inX * 0.34, -0.94, 0.03], 0.029,
      [inX * 0.72, -0.69, 0.02], 0.022,
      0.0058, 0.0048, 0.0034
    );
    addFinger(g,
      [inX * 0.003, -0.054, -0.0065],
      [inX * 0.44, -0.89, -0.04], 0.026,
      [inX * 0.80, -0.59, -0.03], 0.020,
      0.0054, 0.0044, 0.0032
    );
    addFinger(g,
      [inX * 0.004, -0.051, -0.019],
      [inX * 0.52, -0.84, -0.14], 0.020,
      [inX * 0.86, -0.49, -0.10], 0.016,
      0.0047, 0.0038, 0.0028
    );
  } else {
    // Book-holding hand: thumb pressed across cover edge, 4 fingers curled snugly around book spine!
    addFinger(g,
      [inX * 0.010, -0.022, 0.024],
      [inX * 0.22, -0.42, 0.88], 0.027,
      [inX * 0.38, -0.35, 0.86], 0.022,
      0.0074, 0.0060, 0.0044
    );
    const specs = [
      [0.020, 0.027, 0.022, 0.0058],
      [0.007, 0.030, 0.024, 0.0060],
      [-0.007, 0.028, 0.022, 0.0056],
      [-0.020, 0.022, 0.018, 0.0049],
    ];
    for (const [zOff, l1, l2, rad] of specs) {
      addFinger(g,
        [inX * 0.003, -0.052, zOff],
        [inX * 0.56, -0.78, 0.28], l1,
        [inX * 0.90, -0.25, 0.36], l2,
        rad, rad * 0.84, rad * 0.62
      );
    }
  }
}

export function makeLisa(scene, cfgOverrides = null) {
  const cfg = cfgOverrides ? { ...LISA_CFG, ...cfgOverrides } : LISA_CFG;
  const { tex, canvas } = createLisaTex(cfg);

  const matSkin = makeMat({ map: tex, ps2: true, rim: [0.68, 0.50, 0.80], spec: [0.22, 18.0] });
  const matGloss = makeMat({ map: tex, ps2: true, double: true, rim: [0.76, 0.66, 0.90], spec: [0.48, 36.0] });
  const matHair = makeMat({ map: tex, ps2: true, double: true, rim: [0.24, 0.16, 0.20], spec: [0.16, 48.0] });
  const mats = [matSkin, matGloss, matHair];

  const ws = cfg.waistScale, hs = cfg.hipScale, bs = cfg.bustScale;
  const pinkTint = [0.84 + 0.10 * cfg.pinkIntensity, 0.84, 0.86 + 0.06 * cfg.pinkIntensity];
  const P = LISA_BODY_DATA.pivots;
  const sub3 = (a, b, dy = 0) => [a[0] - b[0], a[1] - b[1] + dy, a[2] - b[2]];
  const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  const root = new THREE.Group();
  root.scale.setScalar(cfg.scale);
  scene.add(root);

  const baseBodyY = P.pelvis[1];
  const body = new THREE.Group(); body.position.y = baseBodyY; root.add(body);

  // 1. Subdivided Lara pelvis: white Victorian lace undershorts below + woven tartan plaid waistband above
  const pelvisPart = buildLaraPart("pelvis", matSkin, {
    parent: body,
    deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
      for (let i = 0; i < nv; i++) {
        const tWaist = smoothstep(0.055, 0.125, vy[i]);
        const sXZ = hs * (1 - tWaist) + ws * tWaist;
        vx[i] *= sXZ;
        vz[i] *= (0.94 + (sXZ - 1.0) * 0.75);
      }
    },
    triRegion: (_cx, cy) => (cy < 0.032 ? LU.lace : LU.skirt),
    vertUV: (x, y, z, _nx, _ny, _nz, reg) => {
      const a = Math.atan2(x, z);
      const u = reg[0] + (reg[1] - reg[0]) * (0.5 + a / (Math.PI * 2));
      const v = reg === LU.lace
        ? reg[2] + (reg[3] - reg[2]) * Math.max(0.04, Math.min(0.96, (y + 0.104) / 0.14))
        : reg[2] + (reg[3] - reg[2]) * Math.max(0.70, Math.min(0.98, 0.70 + (y - 0.030) * 2.5));
      return [u, v];
    },
  });
  const pelvis = pelvisPart.mesh;

  // 2. Subdivided Lara torso: round spherical-teardrop bust (ZERO pyramids!) + continuous soft-body vertex bounce,
  //    unbuttoned ruffled cream blouse, bare cleavage V-neck, open camel cardigan & slender neck
  const bustDome = (x, y, sx) => {
    const dx = (x - sx * 0.056) / 0.068;
    const dy = (y - 0.222) / (y >= 0.222 ? 0.098 : 0.064);
    const r2 = dx * dx + dy * dy;
    if (r2 >= 1.0) return 0;
    const u = 1.0 - r2;
    const p = dy >= 0 ? (0.48 + 0.34 * dy) : 0.44;
    return Math.pow(u, p);
  };
  const torsoOffset = sub3(P.torso, P.pelvis, -0.014); // 14mm overlap into pelvis so waist bends never separate
  const torsoPart = buildLaraPart("torso", matSkin, {
    parent: pelvis,
    pos: torsoOffset,
    dynamic: true,
    deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
      const bDelta = bs - 1.0;
      for (let i = 0; i < nv; i++) {
        const x = vx[i], y = vy[i], z = vz[i];
        // Smooth hourglass waist scaling (blending into pelvis at bottom & ribcage at y=0.17)
        const wMask = 1.0 - smoothstep(0.06, 0.19, y);
        const botTuck = 1.0 + (1.0 - smoothstep(0.0, 0.035, y)) * 0.08;
        const sw = (1.0 + (ws - 1.0) * wMask) * botTuck;
        let nx = x * sw, ny = y, nz = z * (1.0 + (ws - 1.0) * 0.65 * wMask);

        // Broad, genuinely ROUND hemispherical bust scaling (NEVER stretches into a pointy cone!)
        if (z > 0.015 && y > 0.12 && y < 0.34 && Math.abs(bDelta) > 0.001) {
          const dL = bustDome(x, y, -1), dR = bustDome(x, y, 1);
          const k = 0.28, h = Math.max(k - Math.abs(dL - dR), 0) / k;
          const dTot = Math.max(dL, dR) + h * h * k * 0.14;
          const zMask = smoothstep(0.018, 0.055, z);
          const amp = dTot * zMask * bDelta;
          nz += amp * 0.066;
          nx += (dR - dL) * zMask * bDelta * 0.016;
          ny -= amp * 0.012;
        }
        vx[i] = nx; vy[i] = ny; vz[i] = nz;
      }
    },
    bounceWeights: (rx, ry, rz, wCL, wCR, wLL, wLR, nv) => {
      for (let i = 0; i < nv; i++) {
        const x = rx[i], y = ry[i], z = rz[i];
        if (z < 0.008 || y < 0.115 || y > 0.335) continue;
        // Anchored ONLY at upper chest/collarbone & ribcage back (NOT pinned at lower/outer breast edge!)
        const topRelease = 1.0 - smoothstep(0.245, 0.328, y); // 0 at collarbone -> 1 across entire lower/mid breast!
        const bellyFade = smoothstep(0.118, 0.162, y);         // only fades smoothly below underbust crease onto stomach
        const frontMask = smoothstep(0.010, 0.052, z);         // includes the ENTIRE rounded outer side contour!
        const baseW = topRelease * bellyFade * frontMask;
        if (baseW <= 1e-4) continue;
        // Smooth left/right split with gentle sternum release (no hard vertical crease!)
        const sideL = 1.0 - smoothstep(-0.012, 0.022, x);
        const sideR = smoothstep(-0.022, 0.012, x);
        // Core pendulum weight covers the ENTIRE rounded breast volume cohesively
        wCL[i] = baseW * sideL;
        wCR[i] = baseW * sideR;
        // Secondary trailing lobe wave is strongest across the lower & outer rounded fullness
        const lowerLobe = (1.0 - smoothstep(0.205, 0.275, y)) * smoothstep(0.130, 0.175, y) * smoothstep(0.025, 0.075, z);
        wLL[i] = lowerLobe * sideL;
        wLR[i] = lowerLobe * sideR;
      }
    },
    triRegion: (cx, cy, cz, _nx, _ny, tnz) => {
      if (cy > 0.344) return LU.skin; // slender bare neck
      // Switch to LU.knit cleanly on the rear half where LU.bodice is ALREADY camel cardigan knit (ZERO sawtooth seam!)
      const a = Math.atan2(cx, cz);
      if (Math.abs(a) > 1.62 || (cz < -0.028 && tnz < -0.35)) return LU.knit;
      return LU.bodice; // unbuttoned ruffled cream blouse + cleavage + open camel cardigan side lapels
    },
    vertUV: (x, y, z, _nx, _ny, _nz, reg) => {
      if (reg === LU.bodice) {
        // Cylindrical front-to-side wrap so open camel cardigan panels frame her bust/waist cleanly and meet LU.knit seamlessly!
        const a = Math.atan2(x, Math.max(-0.04, z));
        const uNorm = Math.max(0.01, Math.min(0.99, 0.5 + (a / 1.72) * 0.50));
        const vNorm = Math.max(0.01, Math.min(0.99, (y - 0.002) / 0.340));
        return [reg[0] + (reg[1] - reg[0]) * uNorm, reg[2] + (reg[3] - reg[2]) * vNorm];
      }
      if (reg === LU.knit) {
        const uNorm = Math.max(0.02, Math.min(0.98, 0.5 + (x / 0.132) * 0.48));
        const vNorm = Math.max(0.02, Math.min(0.98, y / 0.350));
        return [reg[0] + (reg[1] - reg[0]) * uNorm, reg[2] + (reg[3] - reg[2]) * vNorm];
      }
      const a = Math.atan2(x, z);
      return [
        reg[0] + (reg[1] - reg[0]) * (0.5 + a / (Math.PI * 2)),
        reg[2] + (reg[3] - reg[2]) * Math.max(0.05, Math.min(0.95, (y - 0.340) / 0.090)),
      ];
    },
  });
  const torso = torsoPart.mesh;

  // Lightweight chest anchor group inside torso (tracks bust acceleration for spring physics & holds Charm)
  const chest = new THREE.Group();
  chest.position.set(0, 0.225, 0);
  torso.add(chest);

  // Low open-front Victorian scalloped lace collar hugging sides & back of Lara's neck base
  mesh(matSkin, (g) => {
    loft(g, [
      { y: 0.336, rx: 0.056, rz: 0.048, cz: -0.014, ruffleN: 14, ruffleA: 0.0030, v: 0.18 },
      { y: 0.356, rx: 0.040, rz: 0.039, cz: -0.015, ruffleN: 14, ruffleA: 0.0022, v: 0.85 },
    ], { n: 24, front: LU.lace, emi: 0.08, skipFn: (_r, mid) => Math.abs(mid) < 0.78 });
  }, torso);

  // Gleaming 3D silver cross (or heart) pendant on fine chain flush against Lara's real torso cleavage!
  mesh(matGloss, (g) => buildPendantOnTorso(g, cfg.pendant, torsoPart.sampleSurfaceZ), torso);

  // 3. 3x Loop-subdivided sculpted head nestled cleanly onto neck + 1024x1024 portrait face + full 3D hair crown
  const headOffset = [P.head[0] - P.torso[0], P.head[1] - P.torso[1] - 0.016, P.head[2] - P.torso[2] - 0.008];
  const headPart = buildLaraPart("head", matSkin, {
    parent: torso,
    pos: headOffset,
    deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
      // Sleek sculpted feminine chin, clean mentolabial curve & lifted submental jawline (uploaded_media_1 & 3!)
      for (let i = 0; i < nv; i++) {
        let x = vx[i], y = vy[i], z = vz[i];
        const ax = Math.abs(x);
        if (z > -0.005) {
          if (y < 0.074) {
            const jawW = 1.0 - smoothstep(0.006, 0.074, y);
            x *= (1.0 - 0.075 * jawW);
            const sideJ = smoothstep(0.018, 0.056, ax) * (1.0 - smoothstep(0.018, 0.072, y));
            z -= sideJ * 0.0070;
          }
          // Lift heavy rounded under-chin & carve crisp delicate feminine chin contour
          if (y < 0.036) {
            const liftM = (1.0 - smoothstep(-0.008, 0.034, y)) * smoothstep(0.005, 0.055, z);
            y += liftM * 0.0115;
            const underCut = (1.0 - smoothstep(0.002, 0.026, y)) * (1.0 - smoothstep(0.068, 0.098, z));
            z -= underCut * 0.0095;
            const mento = Math.exp(-Math.pow(x / 0.024, 2)) * Math.exp(-Math.pow((y - 0.034) / 0.008, 2));
            const tip = Math.exp(-Math.pow(x / 0.018, 2)) * Math.exp(-Math.pow((y - 0.021) / 0.010, 2));
            z += tip * 0.0045 - mento * 0.0038;
          }
        }
        vx[i] = x; vy[i] = y; vz[i] = z;
      }
    },
    triRegion: (cx, cy, cz) => {
      const a = Math.atan2(cx, cz);
      if (Math.abs(a) < 1.56 && cy < 0.186 && cy > -0.032 && cz > -0.052) return LU.face;
      if (cy < 0.075) return LU.skin;
      return LU.hairDark;
    },
    vertUV: (x, y, z, _nx, _ny, _nz, reg) => {
      if (reg === LU.face) {
        const a = Math.atan2(x, Math.max(0.01, z));
        // Wider span (1.18) keeps lips sleek & proportional and aligns eyes/nose/chin cleanly to Lara's landmarks!
        const fu = Math.max(0.01, Math.min(0.99, 0.50 + (a / 1.18) * 0.48));
        const fv = Math.max(0.01, Math.min(0.985, (y - 0.006) / 0.186));
        return [reg[0] + (reg[1] - reg[0]) * fu, reg[2] + (reg[3] - reg[2]) * fv];
      }
      if (reg === LU.hairDark) {
        const a = Math.atan2(x, z);
        const hu = 0.5 + a / (Math.PI * 2);
        const hv = Math.max(0.04, Math.min(0.58, (0.230 - y) / 0.24));
        return [reg[0] + (reg[1] - reg[0]) * hu, reg[3] - (reg[3] - reg[2]) * hv];
      }
      return [(reg[0] + reg[1]) * 0.5, (reg[2] + reg[3]) * 0.5];
    },
    triCol: (reg) => (reg === LU.hairDark ? [0.76, 0.72, 0.74, 0.02] : [1.0, 0.99, 0.99, 0.045]),
  });
  const head = headPart.mesh;
  head.scale.setScalar(cfg.headScale);

  // Full 28x18 center-parted 3D hair crown dome, wispy alpha-feathered pink bangs, ears, ear tunnels & silver piercings
  const hairCrown = mesh(matHair, (g) => buildHairCrownAndDetails(g, pinkTint), head);
  const lidL = mesh(matSkin, (g) => buildEyelid(g, -1), head, -0.031, 0.121, 0.096);
  const lidR = mesh(matSkin, (g) => buildEyelid(g,  1), head,  0.031, 0.121, 0.096);
  lidL.visible = lidR.visible = false;
  lidL.scale.y = lidR.scale.y = 0.001;

  // 4. Subdivided Lara arms (tailored camel cardigan sleeves, rolled 3/4 cuff + lace cuff, bare forearm w/ left tattoo)
  //    + sculpted 5-finger feminine hands blended seamlessly onto Lara's exact wrists
  const arm = (sx) => {
    const armName = sx < 0 ? "armL" : "armR";
    const foreName = sx < 0 ? "foreL" : "foreR";
    const handName = sx < 0 ? "handL" : "handR";

    // Nudge shoulder 9mm inward into torso so arm swings NEVER separate from cardigan shoulder!
    const armPos = [sx * 0.137, P[armName][1] - P.torso[1] + 0.005, P[armName][2] - P.torso[2]];
    const upPart = buildLaraPart(armName, matSkin, {
      parent: torso,
      pos: armPos,
      deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
        for (let i = 0; i < nv; i++) {
          const topW = smoothstep(-0.22, 0.01, vy[i]);
          const thick = 1.15 + 0.14 * topW; // cozy fitted knit cardigan sleeve volume
          vx[i] *= thick; vz[i] *= thick;
          if (vy[i] > -0.01) vx[i] -= sx * 0.005 * topW; // blend shoulder cap cleanly into torso!
        }
      },
      uv: LU.knit,
      vertUV: (x, y, z, _nx, _ny, _nz, reg) => [
        reg[0] + (reg[1] - reg[0]) * (0.5 + Math.atan2(x, z) / (Math.PI * 2)),
        reg[2] + (reg[3] - reg[2]) * Math.max(0.04, Math.min(0.96, (y + 0.235) / 0.265)),
      ],
    });
    const up = upPart.mesh;

    const forePos = sub3(P[foreName], P[armName], 0.012); // 12mm overlap at elbow
    const foreUV = sx > 0 ? LU.armTat : LU.skin;
    const loPart = buildLaraPart(foreName, matSkin, {
      parent: up,
      pos: forePos,
      deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
        for (let i = 0; i < nv; i++) {
          vx[i] *= 1.06; vz[i] *= 1.06;
        }
      },
      uv: foreUV,
      vertUV: (x, y, z, _nx, _ny, _nz, reg) => [
        reg[0] + (reg[1] - reg[0]) * (0.5 + Math.atan2(x, z) / (Math.PI * 2)),
        reg[2] + (reg[3] - reg[2]) * Math.max(0.03, Math.min(0.96, (y + 0.240) / 0.175)),
      ],
    });
    const lo = loPart.mesh;
    // Smooth 24-sided rolled 3/4 camel cardigan cuff + crisp scalloped white lace cuff wrapping cleanly over elbow (ZERO pinch or sawtooth!)
    mesh(matSkin, (g) => {
      loft(g, [
        { y: -0.074, rx: 0.032, rz: 0.031, v: 0.12 },
        { y: -0.030, rx: 0.033, rz: 0.032, v: 0.52 },
        { y:  0.008, rx: 0.034, rz: 0.033, v: 0.82 },
        { y:  0.026, rx: 0.028, rz: 0.027, v: 0.94 },
        { y:  0.036, rx: 0.015, rz: 0.015, v: 1.00 },
      ], { n: 24, front: LU.knit, emi: 0.06, cap: "t" });
      loft(g, [
        { y: -0.094, rx: 0.034, rz: 0.033, ruffleN: 10, ruffleA: 0.0022, v: 0.15 },
        { y: -0.070, rx: 0.032, rz: 0.031, v: 0.85 },
      ], { n: 24, front: LU.lace, emi: 0.08 });
    }, lo);

    const handPos = sub3(P[handName], P[foreName], 0.005);
    const hand = mesh(matSkin, (g) => { buildHand(g, sx, sx > 0); }, lo, handPos[0], handPos[1], handPos[2]);
    hand.scale.setScalar(0.84);
    return [up, lo, hand];
  };

  // 5. Subdivided Lara legs: bare sculpted thighs, seamless knees, slouched ribbed tan socks & brown leather brogue oxfords
  const leg = (sx) => {
    const thighName = sx < 0 ? "thighL" : "thighR";
    const calfName = sx < 0 ? "calfL" : "calfR";
    const footName = sx < 0 ? "footL" : "footR";

    const upPart = buildLaraPart(thighName, matSkin, {
      parent: pelvis,
      pos: sub3(P[thighName], P.pelvis),
      deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
        for (let i = 0; i < nv; i++) {
          const topW = smoothstep(-0.24, -0.02, vy[i]);
          const s = 1.0 + (hs - 1.0) * 0.65 * topW;
          vx[i] *= s; vz[i] *= s;
        }
      },
      uv: LU.skin,
      vertUV: (x, y, z, _nx, _ny, _nz, reg) => [
        reg[0] + (reg[1] - reg[0]) * (0.5 + Math.atan2(x, z) / (Math.PI * 2)),
        reg[2] + (reg[3] - reg[2]) * Math.max(0.04, Math.min(0.96, (y + 0.432) / 0.450)),
      ],
    });
    const up = upPart.mesh;

    if (sx > 0 && cfg.garter) {
      const darkUV = [LU.metal[0], LU.metal[1], LU.metal[2], LU.metal[2] + (LU.metal[3] - LU.metal[2]) * 0.45];
      const silvUV = [LU.metal[0], LU.metal[1], LU.metal[2] + (LU.metal[3] - LU.metal[2]) * 0.55, LU.metal[3]];
      mesh(matGloss, (g) => {
        loft(g, [
          { y: -0.340, rx: 0.058, rz: 0.062, v: 0.2 },
          { y: -0.308, rx: 0.061, rz: 0.065, v: 0.8 },
        ], { n: 24, front: darkUV, emi: 0.06 });
        addRing3D(g, 0.0, -0.338, 0.074, 0.020, 0.004, "z", silvUV, [1.12, 1.14, 1.20], 0.36, 16);
        addRing3D(g, 0.0, -0.356, 0.076, 0.024, 0.004, "z", silvUV, [1.12, 1.14, 1.20], 0.36, 16);
      }, up);
    }

    const loPart = buildLaraPart(calfName, matSkin, {
      parent: up,
      pos: sub3(P[calfName], P[thighName], 0.014), // 14mm overlap at knee for seamless bends
      deform: (vx, vy, vz, _nx, _ny, _nz, nv) => {
        for (let i = 0; i < nv; i++) {
          const y = vy[i];
          if (y < -0.102) {
            const sMask = smoothstep(-0.098, -0.125, y);
            const slouch = 1.07 + (0.042 * Math.sin(y * 74) + 0.022 * Math.cos(y * 120)) * sMask;
            vx[i] *= slouch; vz[i] *= slouch;
          } else if (y > -0.055) {
            // Smoothly widen knee top so it merges into thigh bottom with ZERO ball-joint pinch!
            const kW = smoothstep(-0.055, 0.004, y);
            vx[i] *= (1.0 + 0.16 * kW); vz[i] *= (1.0 + 0.16 * kW);
          }
        }
      },
      triRegion: (_cx, cy) => (cy > -0.105 ? LU.skin : LU.sock),
      vertUV: (x, y, z, _nx, _ny, _nz, reg) => {
        const a = Math.atan2(x, z);
        const u = reg[0] + (reg[1] - reg[0]) * (0.5 + a / (Math.PI * 2));
        const v = reg === LU.sock
          ? reg[2] + (reg[3] - reg[2]) * Math.max(0.03, Math.min(0.97, (y + 0.442) / 0.340))
          : reg[2] + (reg[3] - reg[2]) * Math.max(0.06, Math.min(0.94, (y + 0.110) / 0.120));
        return [u, v];
      },
    });
    const lo = loPart.mesh;
    // Smooth anatomical knee-joint bridge cap + clean horizontal rolled ribbed sock cuff (ZERO knee notch or sock sawtooth!)
    mesh(matSkin, (g) => {
      loft(g, [
        { y: -0.035, rx: 0.044, rz: 0.046, cz: 0.002, v: 0.2 },
        { y:  0.002, rx: 0.045, rz: 0.047, cz: 0.003, v: 0.55 },
        { y:  0.026, rx: 0.039, rz: 0.041, cz: 0.002, v: 0.85 },
        { y:  0.040, rx: 0.020, rz: 0.022, cz: 0.000, v: 1.00 },
      ], { n: 22, front: LU.skin, emi: 0.05, cap: "t" });
      loft(g, [
        { y: -0.128, rx: 0.055, rz: 0.059, cz: -0.008, v: 0.72 },
        { y: -0.110, rx: 0.057, rz: 0.061, cz: -0.007, ruffleN: 10, ruffleA: 0.0014, v: 0.88 },
        { y: -0.095, rx: 0.049, rz: 0.053, cz: -0.005, v: 0.98 },
      ], { n: 24, front: LU.sock, emi: 0.055 });
    }, lo);

    const footPart = buildLaraPart(footName, matGloss, {
      parent: lo,
      pos: sub3(P[footName], P[calfName], 0.005),
      uv: LU.shoe,
      vertUV: (x, y, z, _nx, _ny, _nz, reg) => {
        // Map brogue wingtip, laces, and welt outsole cleanly onto Lara's sculpted shoe
        const uNorm = Math.max(0.03, Math.min(0.97, 0.5 + (x / 0.048) * 0.46));
        const vNorm = Math.max(0.03, Math.min(0.97, (y + 0.115) / 0.128));
        return [reg[0] + (reg[1] - reg[0]) * uNorm, reg[2] + (reg[3] - reg[2]) * vNorm];
      },
      triCol: () => [0.98, 0.96, 0.94, 0.05],
    });
    const foot = footPart.mesh;
    return [up, lo, foot];
  };

  const [armL, elbL, handL] = arm(-1), [armR, elbR, handR] = arm(1);
  const [legL, kneeL, footL] = leg(-1), [legR, kneeR, footR] = leg(1);

  // Embossed leather hardcover library tome cradled cleanly in her right hand OUTSIDE the skirt arc (zero clipping!)
  const book = mesh(matSkin, (g) => {
    const r = LU.book;
    const pg = uvBox(512, 944, 128, 80);
    const w = 0.022, h = 0.116, d = 0.088;
    g.quad([-w, -h,  d], [ w, -h,  d], [ w,  h,  d], [-w,  h,  d], null, [1, 1, 1], 0.08, r);
    g.quad([ w, -h, -d], [-w, -h, -d], [-w,  h, -d], [ w,  h, -d], null, [1, 1, 1], 0.08, r);
    g.quad([ w, -h,  d], [ w, -h, -d], [ w,  h, -d], [ w,  h,  d], null, [1, 1, 1], 0.08, r);
    g.quad([-w, -h, -d], [-w, -h,  d], [-w,  h,  d], [-w,  h, -d], null, [1, 1, 1], 0.08, r);
    g.quad([-w * 0.88,  h,  d * 0.96], [ w * 0.88,  h,  d * 0.96], [ w * 0.88,  h, -d * 0.96], [-w * 0.88,  h, -d * 0.96], null, [1, 1, 1], 0.10, pg);
    g.quad([-w * 0.88, -h, -d * 0.96], [ w * 0.88, -h, -d * 0.96], [ w * 0.88, -h,  d * 0.96], [-w * 0.88, -h,  d * 0.96], null, [0.94, 0.92, 0.90], 0.08, pg);
    const goldUV = [LU.metal[0], LU.metal[1], LU.metal[2] + (LU.metal[3] - LU.metal[2]) * 0.55, LU.metal[3]];
    for (const ry of [-0.070, -0.023, 0.023, 0.070]) {
      g.quad([-w * 1.04, ry - 0.005, d + 0.003], [w * 1.04, ry - 0.005, d + 0.003], [w * 1.04, ry + 0.005, d + 0.003], [-w * 1.04, ry + 0.005, d + 0.003], null, [1.05, 0.88, 0.48], 0.22, goldUV);
    }
  }, handR, 0.014, -0.044, 0.042);
  book.rotation.set(0.14, 0.22, -0.14);

  // Tag hitZones for direct interactive raycasting in Studio
  head.userData.hitZone = hairCrown.userData.hitZone = lidL.userData.hitZone = lidR.userData.hitZone = "head";
  chest.userData.hitZone = torso.userData.hitZone = "bust";
  pelvis.userData.hitZone = "skirt";
  armL.userData.hitZone = armR.userData.hitZone = legL.userData.hitZone = legR.userData.hitZone = "body";

  // Charm of the Apocrypha glowing red above her neckline when collected
  const charm = mesh(GLOW, (g) => {
    g.quad([-0.036, 0.165, 0.120], [0.036, 0.165, 0.120], [0.036, 0.236, 0.120], [-0.036, 0.236, 0.120], T.sigil, [1, 0.18, 0.18], 1);
  }, chest);
  const palms = mesh(GLOW, (g) => g.card(0, -0.3, 0, 0.65, 0.65, T.glow, [0.85, 0.35, 1]), root, 0, 1.24, 0.5);

  // Curved 3D slash ribbon for melee book swings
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

  const shadow = mesh(SHADOW, (g) => g.quad([-0.60, 0, 0.60], [0.60, 0, 0.60], [0.60, 0, -0.60], [-0.60, 0, -0.60], T.glow, [0.74, 0.74, 0.74], 1), scene);

  // 6. High-waisted 32-pleat blue/amber plaid librarian skater skirt fitted cleanly to Lara's pelvis with 6-capsule collision
  const skirt = new Cloth({
    cols: 32, rows: 9, ring: true, anchor: pelvis, uv: LU.skirt, col: [1.04, 1.03, 1.05], stiff: 0.38, len: cfg.skirtLen / 7.2, mat: matHair,
    rest: (c, r, o) => {
      const frac = r / 8;
      const a = c / 32 * Math.PI * 2;
      const ca = Math.cos(a);
      const pleat = Math.cos(c * Math.PI) * 0.013 * frac;
      const hipW = Math.max(0.95, hs);
      const waistR = 0.118 * Math.max(0.92, ws * 0.94);
      const hipClear = Math.sin(Math.min(1, frac * 2.2) * Math.PI * 0.5) * 0.042 * hipW;
      const rx = waistR + hipClear + frac * cfg.skirtFlare + pleat;
      const rzBase = (waistR * 0.80) + hipClear * 0.88 + frac * (cfg.skirtFlare * 0.92) + pleat;
      const rz = ca < 0 ? rzBase + Math.pow(-ca, 1.4) * (0.028 * hipW + Math.sin(frac * Math.PI * 0.8) * 0.016) : rzBase;
      o.set(Math.sin(a) * rx, 0.082 - frac * cfg.skirtLen, ca * rz - 0.008 * frac);
    },
  });

  // 7. Two-tone 4-part Tekken hair emerging smoothly from upper back crown (ZERO back-of-head ridge or step!)
  const hairMain = new Cloth({
    cols: 20, rows: 12, ring: false, anchor: head, uv: LU.hairDark, col: [0.76, 0.72, 0.74], stiff: 0.17, len: cfg.hairLen / 10.2, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 19 - 0.5, frac = r / 11;
      const emerge = smoothstep(0.0, 0.20, frac);
      const vTaper = 1 - Math.pow(frac, 1.45) * 0.34;
      const a = f * (2.28 + frac * 0.52) * vTaper;
      const wave = Math.sin(frac * 8.4 + Math.abs(f) * 4.4) * 0.015 * Math.min(1, frac * 2.5);
      const R = 0.088 + emerge * 0.022 + frac * 0.082 + wave;
      const vDrop = (1 - Math.abs(f) * 0.36) * cfg.hairLen * frac;
      o.set(Math.sin(a) * R, 0.192 - vDrop - frac * 0.056, -Math.cos(a) * R - 0.008 - emerge * 0.022 - frac * 0.080);
    },
  });
  const hairTop = new Cloth({
    cols: 14, rows: 9, ring: false, anchor: head, uv: LU.hairDark, col: [0.78, 0.74, 0.76], stiff: 0.20, len: (cfg.hairLen * 0.84) / 8.0, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 13 - 0.5, frac = r / 8;
      const emerge = smoothstep(0.0, 0.22, frac);
      const a = f * (2.00 + frac * 0.42) * (1 - frac * 0.24);
      const wave = Math.sin(frac * 6.8 + f * 4.0) * 0.013 * Math.min(1, frac * 2.5);
      const R = 0.086 + emerge * 0.024 + frac * 0.078 + wave;
      const vDrop = (1 - Math.abs(f) * 0.44) * (cfg.hairLen * 0.84) * frac;
      o.set(Math.sin(a) * R, 0.204 - vDrop - frac * 0.038, -Math.cos(a) * R - 0.006 - emerge * 0.026 - frac * 0.076);
    },
  });
  const makePinkLock = (sx) => new Cloth({
    cols: 5, rows: 7, ring: false, anchor: head, uv: LU.hairPink, col: pinkTint, stiff: 0.22, len: 0.044, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 4, frac = r / 6, taper = Math.pow(1 - frac, 0.78) + 0.10;
      const x = sx * (0.088 + frac * 0.036 + (f - 0.5) * 0.022 * taper);
      const z = 0.036 - f * 0.024 + Math.sin(frac * 6.2) * 0.008;
      o.set(x, 0.096 - frac * 0.245, z);
    },
  });
  const hairL = makePinkLock(-1), hairR = makePinkLock(1);

  // 8. Sleek split starry Cloak of Darkness streamers framing her waist and plaid skirt
  const makeCloakWing = (sx) => new Cloth({
    cols: 6, rows: 8, ring: false, anchor: torso, uv: LU.cloak, col: [0.88, 0.82, 1.12], stiff: 0.15, len: 0.138, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 5, frac = r / 7;
      const spread = 0.056 + frac * 0.195;
      const x = sx * (spread + f * (0.145 + frac * 0.105));
      o.set(x, 0.340 - frac * 0.86, -0.105 - frac * 0.148 - f * 0.018);
    },
  });
  const cloakL = makeCloakWing(-1), cloakR = makeCloakWing(1);

  const cloths = [skirt, hairMain, hairTop, hairL, hairR, cloakL, cloakR];
  skirt.mesh.userData.hitZone = "skirt";
  hairMain.mesh.userData.hitZone = hairTop.mesh.userData.hitZone = hairL.mesh.userData.hitZone = hairR.mesh.userData.hitZone = "head";
  scene.add(skirt.mesh, hairMain.mesh, hairTop.mesh, hairL.mesh, hairR.mesh, cloakL.mesh, cloakR.mesh);

  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  const _cw = new THREE.Vector3(), _prevCw = new THREE.Vector3(), _velW = new THREE.Vector3(), _prevVelW = new THREE.Vector3();
  const _accLocal = new THREE.Vector3(), _invQ = new THREE.Quaternion();
  // 6 world-space skirt capsules (pelvis glute bar + pelvis core + 4 leg segments) + 4 hair capsules (back spine + 2 shoulders + lower back)
  const skirtCaps = Array.from({ length: 6 }, () => new Float32Array(7));
  const hairCaps = Array.from({ length: 4 }, () => new Float32Array(7));
  function writeCap(arr, a, b, rad) { arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z; arr[6] = rad; }

  // 2-stage coupled multi-node pendulum soft-body bounce state for left & right bust:
  // Node A = whole-breast pendulum anchored at upper chest; Node B = lower/outer trailing lobe wave coupled to Node A!
  const mkBustSide = () => ({ yA: 0, vyA: 0, xA: 0, vxA: 0, yB: 0, vyB: 0, xB: 0, vxB: 0 });
  const bustPhys = {
    fresh: true, prevOnGround: true, prevFlip: false,
    L: mkBustSide(), R: mkBustSide(),
  };
  function resetBust() {
    bustPhys.fresh = true;
    Object.assign(bustPhys.L, mkBustSide());
    Object.assign(bustPhys.R, mkBustSide());
  }
  function pokeBust(vy = -0.45, vx = 0.18) {
    const bb = Math.min(2.0, cfg.bustBounce);
    bustPhys.L.vyA += vy * 0.52 * bb; bustPhys.L.vyB += vy * 0.72 * bb;
    bustPhys.R.vyA += vy * 0.48 * bb; bustPhys.R.vyB += vy * 0.66 * bb;
    bustPhys.L.vxA -= vx * 0.45 * bb; bustPhys.L.vxB -= vx * 0.65 * bb;
    bustPhys.R.vxA += vx * 0.45 * bb; bustPhys.R.vxB += vx * 0.65 * bb;
  }

  // Natural periodic eye blink + interactive Studio click reaction state
  const blinkSt = { wait: 3.8, prog: -1, dur: 0.14, winkSide: 0 };
  const react = { headT: 0, headDir: 1, bustT: 0, skirtT: 0 };
  function triggerBlink(winkSide = 0, dur = 0.14) {
    blinkSt.prog = 0;
    blinkSt.dur = dur;
    blinkSt.winkSide = winkSide;
  }
  function reactZone(zone) {
    if (zone === "head") {
      react.headT = 0.90;
      react.headDir = -react.headDir;
      triggerBlink(0, 0.15);
    } else if (zone === "bust") {
      react.bustT = 0.55;
      pokeBust(-0.68, 0.28);
      triggerBlink(0, 0.14);
    } else if (zone === "skirt") {
      react.skirtT = 0.95;
      pokeBust(-0.24, 0.10);
      triggerBlink(0, 0.14);
    } else {
      pokeBust(-0.36, 0.14);
      triggerBlink(0, 0.14);
    }
  }

  const J = {
    legL: 0, legR: 0, kneeL: 0, kneeR: 0, footL: 0, footR: 0, armL: 0, armR: 0, elbL: 0, elbR: 0, handL: 0, handR: 0, armLz: 0, armRz: 0,
    lean: 0, spread: 0, twist: 0, spine: 0, chestR: 0, hipY: 0, hipR: 0, headX: 0, headY: 0, headR: 0, drop: 0, sway: 0, roll: 0,
  };
  const K = { ...J };
  let yaw = Math.PI / 2, yawInit = false, phase = 0, idle = 0;

  const FIDGET = [
    [3.4, (p, t, f) => { f("twist", 0.58); f("headY", 0.98); f("headR", -0.14); f("hipR", 0.16); f("sway", 0.044); f("armL", 0.18); f("armLz", 0.52); f("elbL", -1.28); }],
    [2.4, (p, t, f) => { f("armL", -0.45); f("elbL", -2.4 + Math.sin(t * 9) * 0.08); f("armLz", 0.28); f("headR", -0.16); f("headY", -0.22); f("hipR", -0.10); }],
    [3.8, (p, t, f) => { f("armR", -0.75); f("elbR", -1.75); f("handR", 0.3); f("headX", 0.38); f("headY", 0.22); f("spine", 0.08); if (p > 0.45 && p < 0.65) { f("armL", -0.7); f("elbL", -1.7); f("armLz", -0.25); } }],
    [2.6, (p, t, f) => { f("armL", -2.9); f("armLz", 0.25); f("elbL", -0.25); f("spine", -0.26); f("headX", -0.22); f("footL", 0.5); f("footR", 0.5); f("drop", -0.05); }],
    [3.0, (p, t, f) => { f("armL", 0.2); f("armLz", 0.58); f("elbL", -1.35); f("hipR", 0.15); f("sway", 0.038); f("legL", -0.22); f("kneeL", 0.12); f("footL", -0.12 - Math.max(0, Math.sin(t * 10)) * 0.4); }],
  ];
  const REST = 2.8, EVERY = 6.2;

  function update(e, has, dt, t, wind, camQ, hide, groundY = e.y) {
    if (!yawInit) { yaw = e.dir || 0; yawInit = true; }
    const sp = Math.hypot(e.vx, e.vz);
    let turn = e.dead ? 0 : (e.dir - yaw) % 6.2832;
    if (turn > 3.1416) turn -= 6.2832; else if (turn < -3.1416) turn += 6.2832;
    yaw += turn * Math.min(1, dt * 14);

    for (const k in K) K[k] = 0;
    let still = false, flipAngle = 0, spinYaw = 0, skirtFlare = 0, fightBounce = 0, victoryWink = false;
    if (e.dead) {
      K.lean = -1.45; K.drop = 0.6; K.spread = 1.1; K.kneeL = 0.5; K.headX = -0.3; K.footL = K.footR = 0.5;
    } else if (e.studioAnim === "fight") {
      // Tekken fighting ready bounce: athletic knees, 3/4 guard twist, rhythmic bounce driving lively bust & hair!
      const b = Math.sin(t * 15.2), b2 = Math.cos(t * 7.6);
      fightBounce = b;
      K.drop = 0.085 + (0.5 + 0.5 * b) * 0.048;
      K.lean = 0.12 + b * 0.025;
      K.hipY = -0.44 + b2 * 0.05; K.twist = 0.34 - b2 * 0.04; K.hipR = 0.06; K.sway = b2 * 0.022;
      K.legL = -0.36 - b * 0.06; K.kneeL = 0.62 + b * 0.10; K.footL = -0.20;
      K.legR =  0.22 - b * 0.04; K.kneeR = 0.44 + b * 0.08; K.footR = -0.18;
      K.armL = -1.18 + b * 0.09; K.elbL = -1.55 - b * 0.08; K.armLz = 0.24; K.handL = -0.15;
      K.armR = -0.92 - b * 0.08; K.elbR = -1.68 + b * 0.06; K.armRz = 0.22; K.handR = 0.10;
      K.spine = 0.06 - b * 0.03; K.headY = 0.18; K.headX = -0.06; K.headR = -0.04;
      skirtFlare = 0.12 + Math.max(0, b) * 0.08;
    } else if (e.studioAnim === "kick") {
      // Stylish Christie-style Tekken crescent high kick: smooth hip whip (zero discontinuity!) + organic leg-driven skirt lift
      const kt = e.studioAnimT ?? t;
      const cyc = (kt % 1.45) / 1.45;
      if (cyc < 0.22) {
        const p = cyc / 0.22;
        K.drop = 0.08 * p; K.hipY = -0.45 * p; K.twist = -0.32 * p; K.lean = 0.12 * p;
        K.legL = -0.30 * p; K.kneeL = 0.54 * p; K.legR = 0.24 * p; K.kneeR = 0.38 * p;
        K.armL = -0.82 * p; K.elbL = -1.30 * p; K.armR = -0.58 * p; K.elbR = -1.20 * p;
      } else if (cyc < 0.74) {
        const p = (cyc - 0.22) / 0.52;
        const arc = Math.sin(p * Math.PI);
        const hold = Math.min(1, arc * 1.40);
        spinYaw = arc * 0.42;
        K.drop = -0.03 * hold + 0.04;
        K.lean = -0.28 * hold; K.roll = -0.20 * hold; K.spine = -0.12 * hold;
        K.hipY = 0.38 * hold; K.twist = -0.40 * hold;
        K.legL = 0.14 * hold; K.kneeL = 0.16 * hold; K.footL = 0.20 * hold;
        K.legR = -1.88 * hold; K.kneeR = 0.14 + (1 - hold) * 0.78; K.footR = 0.44 * hold;
        K.armL = -1.05 * hold; K.armLz = 0.70 * hold; K.elbL = -0.52;
        K.armR = -0.32 * hold; K.armRz = 0.42 * hold; K.elbR = -1.16;
        K.headY = -0.30 * hold; K.headX = 0.08 * hold; K.headR = 0.08 * hold;
        skirtFlare = 0.08 + hold * 0.14;
      } else {
        const p = 1 - (cyc - 0.74) / 0.26;
        K.drop = 0.06 * p; K.hipY = -0.20 * p; K.twist = 0.18 * p;
        K.legL = -0.22 * p; K.kneeL = 0.38 * p; K.legR = 0.14 * p; K.kneeR = 0.26 * p;
        K.armL = -0.65 * p; K.elbL = -1.05 * p; K.armR = -0.38 * p; K.elbR = -1.18 * p;
        skirtFlare = 0.06 * p;
      }
    } else if (e.studioAnim === "victory") {
      // Playful Tekken victory pose: confident hip pop, tucked book, playful glance & wink + hair toss!
      const sw = Math.sin(t * 2.2), toss = Math.sin(t * 3.1);
      victoryWink = Math.sin(t * 1.4) > 0.15;
      K.hipR = 0.19 + sw * 0.025; K.sway = 0.048 + sw * 0.008; K.chestR = -0.13;
      K.hipY = 0.34; K.twist = 0.26; K.spine = -0.09; K.drop = 0.018;
      K.legL = -0.26; K.kneeL = 0.36; K.footL = 0.24;
      K.legR = 0.06; K.kneeR = 0.08;
      // Book arm tucked proudly at hip; free hand brushes pink bangs with a playful toss
      K.armR = 0.18; K.elbR = -1.32; K.armRz = 0.22; K.handR = 0.16;
      K.armL = -1.58 + toss * 0.14; K.elbL = -1.62 - toss * 0.12; K.armLz = 0.48 + toss * 0.08; K.handL = -0.22;
      K.headY = -0.38 + sw * 0.06; K.headR = -0.16 + sw * 0.03; K.headX = -0.04;
      skirtFlare = 0.10;
    } else if (e.studioAnim === "windhold") {
      // Playful wind gust reaction: skirt billowing up while she holds front hem down with her free hand!
      const g = Math.sin(t * 5.2), g2 = Math.cos(t * 3.4);
      K.lean = 0.16 + g * 0.03; K.spine = 0.12; K.drop = 0.055 + Math.abs(g) * 0.015;
      K.hipR = -0.10 + g2 * 0.04; K.sway = -0.024 + g2 * 0.012; K.chestR = 0.08;
      K.legL = -0.22; K.kneeL = 0.40; K.footL = 0.12;
      K.legR = -0.18; K.kneeR = 0.34; K.footR = 0.10;
      // Free left hand reaches down & across to press the front billowing plaid skirt hem down!
      K.armL = -0.52 + g * 0.06; K.armLz = -0.28; K.elbL = -0.58; K.handL = 0.32;
      // Book hand hugs tome tighter to her hip/ribs
      K.armR = 0.10; K.armRz = 0.14; K.elbR = -1.28; K.handR = 0.15;
      K.headY = 0.30 + g2 * 0.10; K.headR = 0.12; K.headX = 0.10;
      skirtFlare = 0.72 + Math.sin(t * 6.5) * 0.16;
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
      skirtFlare = 0.25;
    } else if (e.flipT > 0 && !e.onGround) {
      const p = 1 - e.flipT / 0.52;
      flipAngle = p * Math.PI * 2;
      skirtFlare = Math.sin(p * Math.PI) * 1.32;
      K.legL = -1.35; K.legR = -1.05; K.kneeL = 1.75; K.kneeR = 1.55;
      K.armL = -1.4; K.armR = -1.2; K.spread = 0.7; K.elbL = K.elbR = -0.9;
      K.footL = K.footR = 0.7; K.spine = 0.35; K.headX = 0.25;
    } else if (!e.onGround) {
      if (e.vy > 0) { K.legL = -1.1; K.kneeL = 1.4; K.legR = 0.25; K.kneeR = 0.5; K.armL = -2.5; K.armR = -0.6; K.lean = 0.12; K.footL = K.footR = 0.5; K.spine = -0.1; }
      else { K.legL = -0.35; K.legR = 0.3; K.kneeL = 0.3; K.kneeR = 0.6; K.spread = 1.2; K.lean = -0.08; K.footL = K.footR = 0.3; K.headX = 0.2; K.elbL = K.elbR = -0.5; skirtFlare = 0.14; }
    } else if (sp > 0.6) {
      const a = Math.min(1, sp / 7), s = Math.sin(phase += sp * dt * 1.52), c = Math.cos(phase), c2 = Math.cos(phase * 2);
      K.legL = -s * 0.88 * a; K.legR = s * 0.88 * a;
      K.kneeL = (0.12 + Math.max(0, c) * 1.18) * a; K.kneeR = (0.12 + Math.max(0, -c) * 1.18) * a;
      K.footL = -(K.legL + K.kneeL) * 0.45 + Math.max(0, c) * 0.52 * a; K.footR = -(K.legR + K.kneeR) * 0.45 + Math.max(0, -c) * 0.52 * a;
      K.hipY = s * 0.32 * a; K.hipR = c * 0.15 * a; K.twist = -s * 0.42 * a; K.sway = s * 0.036 * a; K.chestR = -c * 0.09 * a;
      K.armL = s * 0.88 * a; K.elbL = -0.58 - Math.max(0, -s) * 0.74 * a; K.handL = -0.25; K.armLz = 0.22;
      K.armR = -s * 0.34 * a; K.elbR = -1.05 + s * 0.16; K.armRz = 0.24;
      K.lean = 0.08 + 0.09 * a; K.spine = 0.04 * a + c2 * 0.035; K.headY = s * 0.18 * a; K.headX = -c2 * 0.03;
      K.drop = (0.5 - 0.5 * c2) * 0.050 * a;
      K.roll = Math.max(-0.22, Math.min(0.22, -turn * 0.5));
    } else {
      still = true;
      const br = Math.sin(t * 1.7), w = Math.sin(t * 0.42) * 0.60 + 0.40;
      const wl = Math.max(0, w), wr = Math.max(0, -w);
      K.spine = -0.05 + br * 0.024; K.drop = 0.010 + br * 0.006; K.armLz = 0.20 + br * 0.018; K.armRz = 0.22;
      K.hipR = w * 0.12; K.sway = w * 0.032; K.chestR = -w * 0.08; K.headR = w * 0.06;
      K.legL = -wl * 0.18; K.kneeL = wl * 0.30; K.footL = wl * 0.14; K.legR = -wr * 0.18; K.kneeR = wr * 0.30; K.footR = wr * 0.14;
      K.elbR = -1.08; K.armR = 0.06; K.elbL = -0.26 - br * 0.04;
      K.headY = Math.sin(t * 0.31) * 0.24 + Math.sin(t * 0.83 + 1) * 0.08; K.headX = Math.sin(t * 0.5) * 0.04;
    }
    if (e.stun > 0 && !e.dead) { K.lean = -0.4; K.spread = 0.9; K.headX = -0.3; }
    if (e.castT > 0) { K.armL = -1.55; K.armR = -1.55; K.elbL = 0; K.elbR = 0; K.spread = 0; K.armLz = K.armRz = 0; K.spine = -0.08; }
    if (e.atkT > 0) {
      const dur = e.atkDur || ATK_TIME, p = Math.max(0, Math.min(1, 1 - e.atkT / dur)), q = p < 0.45 ? p / 0.45 : 1;
      const kind = e.atkKind || 0;
      if (kind === 0) {
        K.armR = -1.6 + q * 0.3; K.armRz = 1.2 - q * 2.1; K.elbR = -0.35; K.handR = -0.3 + q * 0.6;
        K.twist = 0.58 - q * 1.22; K.hipY = -0.20 + q * 0.40; K.lean += 0.16;
      } else if (kind === 1) {
        K.armR = -1.45 - q * 0.2; K.armRz = -0.9 + q * 2.2; K.elbR = -0.25; K.handR = 0.3 - q * 0.6;
        K.twist = -0.68 + q * 1.36; K.hipY = 0.24 - q * 0.48; K.lean += 0.2;
      } else if (kind === 2) {
        K.armR = -3.1 + q * 3.9; K.armL = -2.4 + q * 2.6; K.elbR = -0.15; K.handR = -0.5 + q * 1.1;
        K.spine = -0.28 + q * 0.55; K.lean += 0.26 * q; K.drop += 0.08 * q;
      } else {
        K.armR = -2.5 + q * 3.1; K.armRz = 0.7 - q * 1.3; K.elbR = -0.2;
        K.twist = 0.7 - q * 1.5; K.lean += 0.22;
      }
    }
    // Optional studio fidget override (e.forceFidget = 0..4)
    if (e.forceFidget >= 0 && e.forceFidget < FIDGET.length) {
      const f = FIDGET[e.forceFidget];
      f[1]((t % f[0]) / f[0], t, (k, v) => { K[k] = v; });
      still = false;
    } else {
      still = still && e.atkT <= 0 && e.castT <= 0 && e.stun <= 0;
      idle = still ? idle + dt : 0;
      if (idle > REST) {
        const u = idle - REST, f = FIDGET[Math.floor(u / EVERY) % FIDGET.length], q = u % EVERY;
        if (q < f[0]) {
          let w = Math.min(1, q / 0.35, (f[0] - q) / 0.35); w = w * w * (3 - 2 * w);
          f[1](q / f[0], t, (k, v) => { K[k] += (v - K[k]) * w; });
        }
      }
    }
    // Direct Studio click reactions overlay (head glance/sway, bust recoil, skirt startle)
    if (react.headT > 0) {
      react.headT = Math.max(0, react.headT - dt);
      const w = Math.sin((react.headT / 0.90) * Math.PI);
      K.headY += react.headDir * 0.44 * w;
      K.headR += react.headDir * 0.16 * w;
      K.headX -= 0.08 * w;
    }
    if (react.bustT > 0) {
      react.bustT = Math.max(0, react.bustT - dt);
      const w = Math.sin((react.bustT / 0.55) * Math.PI);
      K.spine -= 0.16 * w; K.chestR += 0.08 * w; K.headX += 0.08 * w;
      K.armLz += 0.14 * w;
    }
    if (react.skirtT > 0) {
      react.skirtT = Math.max(0, react.skirtT - dt);
      const w = Math.sin((react.skirtT / 0.95) * Math.PI);
      skirtFlare = Math.max(skirtFlare, 0.85 * w);
      K.drop += 0.035 * w; K.armL -= 0.40 * w; K.armLz -= 0.22 * w; K.elbL -= 0.45 * w;
      K.headX += 0.14 * w; K.headR -= 0.10 * w;
    }

    const rate = Math.min(1, dt * (e.atkT > 0 || e.hang || e.flipT > 0 || e.studioAnim === "kick" ? 36 : 18));
    for (const k in J) J[k] += (K[k] - J[k]) * rate;

    root.position.set(e.x, e.y, e.z);
    root.rotation.y = yaw + spinYaw;
    body.position.set(J.sway, baseBodyY - J.drop, 0);
    body.rotation.x = J.lean + flipAngle; body.rotation.z = J.roll;
    pelvis.rotation.y = J.hipY; pelvis.rotation.z = J.hipR;
    torso.rotation.y = J.twist; torso.rotation.x = J.spine; torso.rotation.z = J.chestR - J.hipR * 0.45;
    head.rotation.set(J.headX - (J.lean + J.spine) * 0.5, J.headY, J.headR - J.roll * 0.6);
    legL.rotation.x = J.legL; legR.rotation.x = J.legR; kneeL.rotation.x = J.kneeL; kneeR.rotation.x = J.kneeR; footL.rotation.x = J.footL; footR.rotation.x = J.footR;
    armL.rotation.x = J.armL; armR.rotation.x = J.armR; elbL.rotation.x = J.elbL; elbR.rotation.x = J.elbR; handL.rotation.x = J.handL; handR.rotation.x = J.handR;
    armL.rotation.z = -J.spread - J.armLz; armR.rotation.z = J.spread + J.armRz;

    // Periodic natural eye blink (every 3.5-5.5s, plus jump, poke, click reactions & victory wink)
    if (dt > 0 && !e.dead) {
      if (blinkSt.prog >= 0) {
        blinkSt.prog += dt / blinkSt.dur;
        if (blinkSt.prog >= 1) {
          blinkSt.prog = -1;
          blinkSt.winkSide = 0;
          blinkSt.wait = 3.5 + ((Math.sin(t * 17.3) * 0.5 + 0.5) * 2.0);
        }
      } else {
        blinkSt.wait -= dt;
        if (blinkSt.wait <= 0) triggerBlink(0, 0.14);
      }
    }
    const blinkAmt = blinkSt.prog >= 0 ? Math.sin(Math.min(1, blinkSt.prog) * Math.PI) : 0;
    const closeL = e.dead ? 0.92 : (blinkSt.winkSide >= 0 ? blinkAmt : 0);
    const closeR = e.dead ? 0.92 : Math.max(victoryWink ? 0.92 : 0, blinkSt.winkSide <= 0 ? blinkAmt : 0);
    lidL.visible = closeL > 0.04; lidL.scale.y = Math.max(0.001, closeL);
    lidR.visible = closeR > 0.04; lidR.scale.y = Math.max(0.001, closeR);

    const shroud = e.cloakT > 0, blink = hide || (e.inv > 0 && !shroud && ((t * 22) | 0) % 2 === 0);
    const tint = shroud ? 0.16 + 0.06 * Math.sin(t * 30) : 1;
    for (const m of mats) m.uniforms.uTint.value.setRGB(tint, tint * (shroud ? 0.8 : 1), shroud ? tint * 2.2 : 1);
    root.visible = skirt.mesh.visible = hairMain.mesh.visible = hairTop.mesh.visible = hairL.mesh.visible = hairR.mesh.visible = !blink;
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
      const s = Math.max(0.35, 1.08 - h * 0.08);
      shadow.scale.set(s, 1, s);
    }

    root.updateMatrixWorld(true);
    if (palms.visible) palms.quaternion.copy(root.quaternion).invert().multiply(camQ);

    // Damped spring-physics bust bounce
    chest.getWorldPosition(_cw);
    if (bustPhys.fresh || dt <= 0.0001 || _cw.distanceTo(_prevCw) > 1.3) {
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

      const bb = cfg.bustBounce;
      const ay = Math.max(-30, Math.min(30, _accLocal.y));
      const ax = Math.max(-24, Math.min(24, _accLocal.x));
      let kickY = 0;
      if (e.onGround && !bustPhys.prevOnGround) { kickY -= 0.46 * bb; triggerBlink(0, 0.12); }
      if (!e.onGround && bustPhys.prevOnGround && e.vy > 2) { kickY += 0.32 * bb; triggerBlink(0, 0.12); }
      const inFlip = e.flipT > 0 && !e.onGround;
      if (inFlip && !bustPhys.prevFlip) kickY += 0.40 * bb;
      const runAmp = e.onGround && sp > 0.6 ? Math.min(1, sp / 7) : 0;
      const breath = Math.sin(t * 1.7) * 0.0024;

      const stepSide = (st, sign) => {
        const fightForceY = fightBounce * 2.8 * bb;
        const fightForceX = Math.cos(t * 7.6 + sign * 0.4) * 0.9 * bb * (e.studioAnim === "fight" ? 1 : 0);
        const strideForceY = runAmp * Math.sin(phase * 2 + sign * 0.36) * 3.1 * bb + fightForceY;
        const strideForceX = (runAmp * Math.cos(phase + sign * 0.28) * 1.3 + (e.atkT > 0 ? sign * 1.4 : 0)) * bb + fightForceX;
        // Stage 1 (Node A): cohesive whole-breast pendulum driven by chest acceleration + stride
        const kAY = 215, cAY = 8.2, kAX = 185, cAX = 8.8;
        st.vyA += (-ay * 0.034 * bb + strideForceY - kAY * st.yA - cAY * st.vyA) * sdt + kickY * 0.48;
        st.vxA += (-ax * 0.026 * bb + strideForceX - kAX * st.xA - cAX * st.vxA) * sdt;
        st.yA = Math.max(-0.017, Math.min(0.017, st.yA + st.vyA * sdt));
        st.xA = Math.max(-0.011, Math.min(0.011, st.xA + st.vxA * sdt));
        // Stage 2 (Node B): lower/outer rounded lobe coupled to Node A with organic phase lag!
        const kBY = 135, cBY = 5.8, kBX = 120, cBX = 6.2;
        st.vyB += (kBY * (st.yA - st.yB) + cBY * (st.vyA - st.vyB) * 0.45 - 32 * st.yB - 4.2 * st.vyB - ay * 0.014 * bb) * sdt + kickY * 0.32;
        st.vxB += (kBX * (st.xA - st.xB) + cBX * (st.vxA - st.vxB) * 0.45 - 28 * st.xB - 4.6 * st.vxB - ax * 0.010 * bb) * sdt;
        st.yB = Math.max(-0.021, Math.min(0.021, st.yB + st.vyB * sdt));
        st.xB = Math.max(-0.014, Math.min(0.014, st.xB + st.vxB * sdt));
      };
      stepSide(bustPhys.L, -1);
      stepSide(bustPhys.R, 1);
      bustPhys.prevOnGround = !!e.onGround;
      bustPhys.prevFlip = inFlip;

      // Real-time organic soft-body vertex deformation + smooth normal recomputation on Lara's round torso bust
      torsoPart.updateBounce(bustPhys.L, bustPhys.R, breath);
    }

    const capScale = cfg.scale / 1.06;
    // 6 skirt capsules strictly BELOW the waistband (ZERO saucer inversion!) and snugly guarding glutes, thighs & knees!
    _p0.set(-0.068 * hs, -0.048, -0.022).applyMatrix4(pelvis.matrixWorld);
    _p1.set( 0.068 * hs, -0.048, -0.022).applyMatrix4(pelvis.matrixWorld);
    writeCap(skirtCaps[0], _p0, _p1, 0.088 * capScale * Math.max(0.88, hs));
    _p0.set(0, -0.095, -0.006).applyMatrix4(pelvis.matrixWorld);
    _p1.set(0, -0.035, -0.002).applyMatrix4(pelvis.matrixWorld);
    writeCap(skirtCaps[1], _p0, _p1, 0.086 * capScale * Math.max(0.88, hs));
    // Upper thighs start 7cm below hip socket so row 1 waist NEVER collides, while mid/lower thighs & knees push skirt cleanly!
    _p0.set(0, -0.075, 0).applyMatrix4(legL.matrixWorld); kneeL.getWorldPosition(_p1); footL.getWorldPosition(_p2);
    writeCap(skirtCaps[2], _p0, _p1, 0.086 * capScale); writeCap(skirtCaps[3], _p1, _p2, 0.074 * capScale);
    _p0.set(0, -0.075, 0).applyMatrix4(legR.matrixWorld); kneeR.getWorldPosition(_p1); footR.getWorldPosition(_p2);
    writeCap(skirtCaps[4], _p0, _p1, 0.086 * capScale); writeCap(skirtCaps[5], _p1, _p2, 0.074 * capScale);

    // 4 hair capsules: upper back spine + left/right cardigan shoulders + lower back/pelvis (ZERO hair-through-back clipping!)
    _p0.set(0, 0.08, -0.018).applyMatrix4(torso.matrixWorld);
    _p1.set(0, 0.33, -0.024).applyMatrix4(torso.matrixWorld);
    writeCap(hairCaps[0], _p0, _p1, 0.132 * capScale);
    _p0.set(-0.11, 0.29, -0.015).applyMatrix4(torso.matrixWorld);
    _p1.set(0, -0.07, -0.01).applyMatrix4(armL.matrixWorld);
    writeCap(hairCaps[1], _p0, _p1, 0.095 * capScale);
    _p0.set( 0.11, 0.29, -0.015).applyMatrix4(torso.matrixWorld);
    _p1.set(0, -0.07, -0.01).applyMatrix4(armR.matrixWorld);
    writeCap(hairCaps[2], _p0, _p1, 0.095 * capScale);
    _p0.set(0, -0.03, -0.025).applyMatrix4(pelvis.matrixWorld);
    _p1.set(0,  0.12, -0.020).applyMatrix4(pelvis.matrixWorld);
    writeCap(hairCaps[3], _p0, _p1, 0.145 * capScale * Math.max(0.92, hs));

    skirt.update(dt, wind, skirtCaps, skirtFlare);
    hairMain.update(dt, wind, hairCaps);
    hairTop.update(dt, wind * 0.9, hairCaps);
    hairL.update(dt, wind * 0.8);
    hairR.update(dt, wind * 0.8);
    if (has.cloak) { cloakL.update(dt, wind, hairCaps); cloakR.update(dt, wind, hairCaps); }
  }

  function dispose() {
    scene.remove(root, shadow, ...cloths.map((c) => c.mesh));
    root.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    for (const c of cloths) c.mesh.geometry.dispose();
    shadow.geometry.dispose();
    for (const m of mats) m.dispose();
    slashMat.dispose();
    tex.dispose();
  }

  return {
    root, cloths, mats, tex, canvas, update, pokeBust, triggerBlink, reactZone, dispose,
    reset() { for (const c of cloths) c.reset(); resetBust(); yawInit = false; idle = 0; },
    shift(dx, dy, dz) { for (const c of cloths) c.shift(dx, dy, dz); _prevCw.x += dx; _prevCw.y += dy; _prevCw.z += dz; },
  };
}
