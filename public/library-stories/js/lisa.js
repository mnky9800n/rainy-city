// Lisa. High-craft PS2 / Tekken-era heroine rig (~6,200 triangles, 1.10x
// heroic scale) modeled directly from Lisa's reference photography with clean
// PS2 studio lighting, skin subsurface wrap, and glossy leather/metal sheen:
// dark chestnut-espresso wavy hair with electric neon-pink front money-piece
// bangs, fair freckled face with grey-green eyes, winged eyeliner, silver nose
// hoop, eyebrow barbell, and dark ear tunnels, purple beaded choker, plunging
// black velvet lace-trimmed camisole with silver Gothic cross pendant and
// spring-physics bouncy cleavage, bare arms with blackwork left-forearm tattoo,
// fitted glossy black leather mini-skirt with zero-clip leg collision, black
// leather thigh garter with twin silver O-rings, short black socks, and chunky
// New Rock-style platform goth boots with silver buckles and metal sole plates.

import { THREE, T, mesh, makeMat, Cloth, GLOW, SHADOW } from "./gfx.js";

export const ATK_TIME = 0.28;

// Dedicated 1024x1024 UV regions on Lisa's character texture sheet.
const uvBox = (x, y, w, h) => [(x + 2) / 1024, (x + w - 2) / 1024, 1 - (y + h - 2) / 1024, 1 - (y + 2) / 1024];
const LU = {
  face: uvBox(0, 0, 512, 512),         // Crisp 512x512 freckled face + grey-green eyes + piercings
  hairDark: uvBox(512, 0, 256, 512),   // Glossy dark chestnut/espresso wavy hair
  hairPink: uvBox(768, 0, 256, 512),   // Electric neon-pink money-piece front strands
  bodice: uvBox(0, 512, 256, 256),     // Plunging black velvet lace camisole + bare cleavage
  velvet: uvBox(256, 512, 256, 256),   // Crushed black velvet camisole back & torso
  leather: uvBox(512, 512, 256, 256),  // Glossy black leather mini-skirt + lace hem peek
  boot: uvBox(768, 512, 256, 256),     // Chunky black New Rock platform boot + silver hardware
  skin: uvBox(0, 768, 128, 256),       // Fair luminous porcelain-warm Tekken skin
  armTat: uvBox(128, 768, 128, 256),   // Fair skin + blackwork left forearm tattoo
  sock: uvBox(256, 768, 128, 256),     // Ribbed short black ankle sock
  silver: uvBox(384, 768, 128, 128),   // Gleaming chrome silver (cross, O-rings, buckles, piercings)
  book: uvBox(384, 896, 128, 128),     // Gilt-trimmed hardcover library tome
  laceBlk: uvBox(512, 768, 128, 256),  // Delicate black floral lace (shorts & cami trim)
  choker: uvBox(640, 768, 128, 256),   // Purple beaded chain choker
  cloak: uvBox(768, 768, 256, 256),    // Twilight violet starry mantle fabric
};

// Paints Lisa's crisp PS2 face aligned directly to buildHead() UV landmarks:
// fair freckled skin, grey-green eyes with winged black liner, rose-nude lips,
// silver left-nostril hoop, silver left-eyebrow barbell, dark hairline with
// electric hot-pink front money-piece roots.
function paintFace(g) {
  g.save();
  g.beginPath(); g.rect(0, 0, 512, 512); g.clip();

  // Rich porcelain-peach studio skin base (balanced so facial shading & freckles stay crisp!)
  const bg = g.createRadialGradient(256, 248, 26, 256, 265, 315);
  bg.addColorStop(0, "#efd0c4");
  bg.addColorStop(0.55, "#e2b8aa");
  bg.addColorStop(0.84, "#cc9b8c");
  bg.addColorStop(1, "#b48274");
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512);

  const glow = (cx, cy, rx, ry, col) => {
    g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, 2, 0, 0, rx);
    rg.addColorStop(0, col); rg.addColorStop(1, "rgba(255,220,210,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  glow(256, 134, 108, 46, "rgba(255,238,230,0.40)"); // forehead highlight
  glow(160, 286, 76, 48, "rgba(220,104,118,0.34)");  // left cheek blush
  glow(352, 286, 76, 48, "rgba(220,104,118,0.34)");  // right cheek blush
  glow(256, 294, 38, 26, "rgba(224,116,126,0.26)");  // cute rosy nose tip
  glow(256, 434, 52, 34, "rgba(255,234,228,0.34)");  // chin highlight
  glow(256, 268, 16, 52, "rgba(255,240,234,0.42)");  // nose bridge highlight
  // Cheekbone hollow & jaw contour shading for sculpted PS2 Tekken look
  glow(104, 340, 54, 72, "rgba(128,74,68,0.30)");
  glow(408, 340, 54, 72, "rgba(128,74,68,0.30)");

  // Nose shadow & defined nostrils (landmark: y = 290)
  g.fillStyle = "rgba(130,72,66,0.34)";
  g.beginPath(); g.ellipse(256, 306, 28, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(92,48,44,0.62)";
  g.beginPath(); g.ellipse(242, 304, 8, 4.4, -0.25, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(270, 304, 8, 4.4, 0.25, 0, Math.PI * 2); g.fill();

  // Signature scatter of freckles across nose bridge & upper cheeks (photos 1, 2, 4)
  const freck = [
    [220, 278, 3.0], [232, 272, 2.7], [244, 282, 2.9], [256, 276, 2.5], [268, 280, 3.0],
    [280, 274, 2.8], [292, 283, 2.9], [208, 286, 3.0], [196, 278, 2.6], [186, 288, 2.8],
    [304, 286, 3.0], [316, 279, 2.6], [328, 290, 2.8], [218, 296, 2.4], [296, 298, 2.5],
    [248, 266, 2.3], [264, 268, 2.4], [178, 274, 2.4], [336, 276, 2.5], [236, 294, 2.2],
    [276, 296, 2.3], [204, 268, 2.2], [310, 270, 2.3],
  ];
  for (const [fx, fy, fr] of freck) {
    g.fillStyle = "rgba(138,76,62,0.44)";
    g.beginPath(); g.arc(fx, fy, fr, 0, Math.PI * 2); g.fill();
  }

  // Large expressive cool grey-green / hazel eyes with winged black eyeliner (x = 172, 340, y = 218)
  for (const s of [-1, 1]) {
    const ex = 256 + s * 84, ey = 218;
    // Smoky plum-charcoal eyeshadow
    glow(ex + s * 10, ey - 10, 56, 30, "rgba(95,46,70,0.42)");
    glow(ex, ey + 17, 42, 15, "rgba(110,64,78,0.28)");

    g.save();
    g.beginPath();
    g.moveTo(ex - s * 44, ey + 6);
    g.quadraticCurveTo(ex, ey - 31, ex + s * 47, ey - 3);
    g.quadraticCurveTo(ex + s * 4, ey + 26, ex - s * 44, ey + 6);
    g.closePath();
    const scg = g.createLinearGradient(ex, ey - 24, ex, ey + 22);
    scg.addColorStop(0, "#cbc4ce"); scg.addColorStop(0.32, "#f4f0f4"); scg.addColorStop(1, "#e4dce2");
    g.fillStyle = scg; g.fill();
    g.clip();

    // Rich cool grey-green / hazel iris (matches photo 2!)
    const ix = ex - s * 1.5, iy = ey + 2, ir = 22.5;
    const ig = g.createRadialGradient(ix, iy + 2, 2, ix, iy, ir);
    ig.addColorStop(0, "#141a18");
    ig.addColorStop(0.36, "#485d52");
    ig.addColorStop(0.72, "#788d7c");
    ig.addColorStop(0.88, "#2e3c36");
    ig.addColorStop(1, "#141a18");
    g.fillStyle = ig; g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(155,148,104,0.38)";
    g.beginPath(); g.arc(ix, iy + 5, 11.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#0c0e10";
    g.beginPath(); g.arc(ix, iy, 9.2, 0, Math.PI * 2); g.fill();
    // Crisp twin specular catchlights
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(ix - 7, iy - 7, 5.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,250,255,0.88)";
    g.beginPath(); g.arc(ix + 7, iy + 6, 2.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(22,12,18,0.36)";
    g.fillRect(ex - 52, ey - 28, 104, 14);
    g.restore();

    // Bold winged black eyeliner (photos 2 & 3!)
    g.strokeStyle = "#10080e"; g.lineCap = "round"; g.lineWidth = 8.4;
    g.beginPath();
    g.moveTo(ex - s * 43, ey + 5);
    g.quadraticCurveTo(ex, ey - 30, ex + s * 56, ey - 12);
    g.stroke();
    g.strokeStyle = "rgba(28,16,24,0.72)"; g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(ex - s * 34, ey + 10);
    g.quadraticCurveTo(ex + s * 4, ey + 24, ex + s * 41, ey + 4);
    g.stroke();
    g.strokeStyle = "rgba(104,58,56,0.56)"; g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(ex - s * 36, ey - 12);
    g.quadraticCurveTo(ex + s * 4, ey - 39, ex + s * 44, ey - 17);
    g.stroke();

    // Defined brunette eyebrows
    g.strokeStyle = "#48302c"; g.lineWidth = 10.0; g.lineCap = "round";
    g.beginPath();
    g.moveTo(ex - s * 42, ey - 46);
    g.quadraticCurveTo(ex + s * 10, ey - 64, ex + s * 52, ey - 44);
    g.stroke();
  }

  // Signature left-eyebrow barbell piercing (viewer's right = +X side = x ~ 384, y ~ 170, photos 1-4!)
  g.strokeStyle = "#dce6f2"; g.lineWidth = 4.0;
  g.beginPath(); g.moveTo(382, 154); g.lineTo(387, 188); g.stroke();
  g.fillStyle = "#14161c"; g.beginPath(); g.arc(382, 153, 5.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(380, 151, 2.0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#14161c"; g.beginPath(); g.arc(387, 189, 5.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(385, 187, 2.0, 0, Math.PI * 2); g.fill();

  // Signature silver nostril hoop ring on her left nostril (viewer's right = x ~ 282, y ~ 302, photos 1-4!)
  g.strokeStyle = "#525c6c"; g.lineWidth = 7.0;
  g.beginPath(); g.arc(284, 302, 14.0, -0.6, Math.PI * 1.15); g.stroke();
  g.strokeStyle = "#eef4fc"; g.lineWidth = 4.2;
  g.beginPath(); g.arc(284, 302, 14.0, -0.6, Math.PI * 1.15); g.stroke();

  // Full sculpted rose-nude lips (landmark: y = 370)
  const ly = 370;
  glow(256, ly + 26, 40, 12, "rgba(116,64,60,0.40)");
  g.fillStyle = "#b05662";
  g.beginPath();
  g.moveTo(198, ly + 2);
  g.quadraticCurveTo(230, ly - 20, 256, ly - 9);
  g.quadraticCurveTo(282, ly - 20, 314, ly + 2);
  g.quadraticCurveTo(256, ly + 8, 198, ly + 2);
  g.closePath(); g.fill();
  const lpg = g.createLinearGradient(256, ly, 256, ly + 28);
  lpg.addColorStop(0, "#c26470"); lpg.addColorStop(0.62, "#d67a86"); lpg.addColorStop(1, "#9a4654");
  g.fillStyle = lpg;
  g.beginPath();
  g.moveTo(202, ly + 3);
  g.quadraticCurveTo(256, ly + 35, 310, ly + 3);
  g.quadraticCurveTo(256, ly + 7, 202, ly + 3);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(80,30,38,0.68)"; g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(204, ly + 3); g.quadraticCurveTo(256, ly + 9, 308, ly + 3); g.stroke();
  g.fillStyle = "rgba(255,236,242,0.68)";
  g.beginPath(); g.ellipse(248, ly + 15, 18, 5.0, -0.05, 0, Math.PI * 2); g.fill();

  // Dark brunette temple hairline + electric hot-pink center-part front money-piece roots!
  const hlg = g.createLinearGradient(0, 0, 0, 102);
  hlg.addColorStop(0, "#241414"); hlg.addColorStop(0.55, "rgba(42,24,22,0.88)"); hlg.addColorStop(1, "rgba(42,24,22,0)");
  g.fillStyle = hlg; g.fillRect(0, 0, 512, 102);
  const plg = g.createLinearGradient(0, 0, 0, 108);
  plg.addColorStop(0, "#ff388e"); plg.addColorStop(0.58, "rgba(255,86,158,0.88)"); plg.addColorStop(1, "rgba(255,112,175,0)");
  g.fillStyle = plg; g.fillRect(118, 0, 276, 108);
  g.restore();
}

// Paints Photo 0's black velvet spaghetti-strap camisole with delicate black floral
// lace V-neckline over fair luminous bare décolletage & natural cleavage shadow.
function paintBodice(g) {
  g.save();
  g.beginPath(); g.rect(0, 512, 256, 256); g.clip();

  // 1. Fair warm bare skin across upper chest / plunging V-neckline (rich mid-tone so shadows sculpt cleanly)
  const sg = g.createLinearGradient(54, 512, 202, 768);
  sg.addColorStop(0, "#efd0c4"); sg.addColorStop(0.5, "#e3b9ab"); sg.addColorStop(1, "#cfa092");
  g.fillStyle = sg; g.fillRect(0, 512, 256, 256);

  // Soft warm cleavage shadow down center (x = 128)
  const clv = g.createLinearGradient(104, 512, 152, 512);
  clv.addColorStop(0, "rgba(155,96,92,0)");
  clv.addColorStop(0.38, "rgba(148,88,84,0.24)");
  clv.addColorStop(0.5, "rgba(112,58,56,0.48)");
  clv.addColorStop(0.62, "rgba(148,88,84,0.24)");
  clv.addColorStop(1, "rgba(155,96,92,0)");
  g.fillStyle = clv; g.fillRect(104, 562, 48, 128);

  // Collarbone highlight
  const cb = g.createRadialGradient(128, 534, 8, 128, 534, 86);
  cb.addColorStop(0, "rgba(255,248,244,0.45)"); cb.addColorStop(1, "rgba(255,248,244,0)");
  g.fillStyle = cb; g.fillRect(24, 512, 208, 56);

  // 2. Plunging black velvet sweetheart/V-neck camisole (matches photo 0!)
  // Sweetheart curve dips down to y = 668 at center (x=128), rises to y = 602 over outer bust
  const camiY = (x) => {
    const d = Math.abs(x - 128) / 128; // 0 center -> 1 outer edge
    return 668 - Math.sin(Math.min(1, d * 1.15) * Math.PI * 0.5) * 62 + Math.pow(d, 3) * 14;
  };
  g.save();
  g.beginPath();
  g.moveTo(0, 768); g.lineTo(0, camiY(0));
  for (let x = 0; x <= 256; x += 4) g.lineTo(x, camiY(x));
  g.lineTo(256, 768); g.closePath();
  const vg = g.createLinearGradient(0, 595, 256, 768);
  vg.addColorStop(0, "#14101a"); vg.addColorStop(0.32, "#241d2c");
  vg.addColorStop(0.5, "#110d16"); vg.addColorStop(0.72, "#221b2a"); vg.addColorStop(1, "#100c14");
  g.fillStyle = vg; g.fill();
  g.clip();
  // Crushed velvet subtle sheen folds
  for (let x = 6; x < 256; x += 14) {
    g.fillStyle = (x % 28 === 0) ? "rgba(120,105,148,0.10)" : "rgba(0,0,0,0.22)";
    g.fillRect(x, 590, 5, 180);
  }
  g.restore();

  // Delicate black floral scalloped lace trim rising up above the velvet sweetheart edge (photo 0!)
  g.fillStyle = "rgba(18,14,24,0.88)";
  for (let x = 4; x < 254; x += 10) {
    const ey = camiY(x);
    g.beginPath(); g.arc(x, ey - 4, 6.2, Math.PI, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x + 5, ey - 11, 3.2, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "rgba(24,18,32,0.92)"; g.lineWidth = 2.4;
  for (let x = 8; x < 250; x += 16) {
    const ey = camiY(x);
    g.beginPath(); g.arc(x, ey - 8, 8, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  }

  // Thin black velvet spaghetti straps climbing over her shoulders
  g.fillStyle = "#18131f";
  g.fillRect(42, 512, 9, 108);
  g.fillRect(205, 512, 9, 108);
  g.restore();
}

// Paints bold blackwork botanical/dragon-creature forearm tattoo matching photos 1, 3, 4.
function paintArmTattoo(g) {
  g.save();
  g.beginPath(); g.rect(128, 768, 128, 256); g.clip();
  // Matching fair luminous skin base
  const sg = g.createLinearGradient(128, 768, 256, 768);
  sg.addColorStop(0, "#cc9f92"); sg.addColorStop(0.35, "#e8c2b6"); sg.addColorStop(0.52, "#f0cfc4");
  sg.addColorStop(0.72, "#dfb5a8"); sg.addColorStop(1, "#c49688");
  g.fillStyle = sg; g.fillRect(128, 768, 128, 256);

  // Dark charcoal-ink blackwork forearm piece (wrapping outer/front forearm, photos 1, 3, 4)
  g.strokeStyle = "rgba(32,38,44,0.78)"; g.fillStyle = "rgba(32,38,44,0.62)"; g.lineCap = "round";
  // Sweeping gothic crescent/wing & botanical leaves
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(154, 800); g.bezierCurveTo(140, 845, 220, 885, 192, 965);
  g.moveTo(222, 815); g.bezierCurveTo(234, 865, 152, 910, 178, 982);
  g.stroke();
  // Stippled blackwork botanical leaves / scales along forearm
  for (let i = 0; i < 8; i++) {
    const y = 808 + i * 21, x = 186 + Math.sin(i * 1.1) * 20, s = i & 1 ? 1 : -1;
    g.beginPath();
    g.ellipse(x + s * 10, y, 14, 5.5, s * 0.55, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(22,26,32,0.85)"; g.lineWidth = 2; g.stroke();
  }
  // Fine geometric lines & small wrist mark (photo 1 & 3)
  g.strokeStyle = "rgba(28,34,40,0.75)"; g.lineWidth = 2.2;
  g.beginPath(); g.arc(192, 875, 24, 0.3, Math.PI * 1.6); g.stroke();
  g.beginPath(); g.arc(184, 992, 7, 0, Math.PI * 2); g.stroke();
  g.restore();
}

// Paints Lisa's dedicated 1024x1024 texture sheet.
let lisaTex = null;
function getLisaTex() {
  if (lisaTex) return lisaTex;
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");

  paintFace(g);

  // 1. Glossy dark chestnut/espresso brunette wavy hair (512, 0, 256, 512)
  const dhg = g.createLinearGradient(512, 0, 512, 512);
  dhg.addColorStop(0, "#1c1010"); dhg.addColorStop(0.24, "#3b221e");
  dhg.addColorStop(0.50, "#4c2d26"); dhg.addColorStop(0.78, "#2e1a18"); dhg.addColorStop(1, "#180e0e");
  g.fillStyle = dhg; g.fillRect(512, 0, 256, 512);
  for (let x = 514; x < 768; x += 5) {
    g.fillStyle = (x % 15 === 0) ? "rgba(130,86,70,0.22)" : (x % 10 === 0) ? "rgba(14,6,8,0.28)" : "rgba(88,54,44,0.16)";
    g.fillRect(x, 0, 2.5, 512);
  }
  // Silky Tekken angel-ring gloss highlight across dark hair
  const dsh = g.createLinearGradient(512, 0, 512, 512);
  dsh.addColorStop(0, "rgba(255,220,210,0)");
  dsh.addColorStop(0.20, "rgba(255,220,215,0.26)");
  dsh.addColorStop(0.28, "rgba(255,235,230,0.34)");
  dsh.addColorStop(0.38, "rgba(255,210,205,0.04)");
  dsh.addColorStop(0.68, "rgba(255,210,220,0.14)");
  dsh.addColorStop(1, "rgba(10,5,8,0.22)");
  g.fillStyle = dsh; g.fillRect(512, 0, 256, 512);

  // 2. Electric hot-pink / neon rose-pink money-piece front strands (768, 0, 256, 512, photos 0-4!)
  const phg = g.createLinearGradient(768, 0, 768, 512);
  phg.addColorStop(0, "#5e1232"); phg.addColorStop(0.12, "#e82678");
  phg.addColorStop(0.45, "#f44e96"); phg.addColorStop(0.82, "#ea68a2"); phg.addColorStop(1, "#c2447e");
  g.fillStyle = phg; g.fillRect(768, 0, 256, 512);
  for (let x = 770; x < 1024; x += 5) {
    g.fillStyle = (x % 15 === 0) ? "rgba(255,215,235,0.28)" : (x % 10 === 0) ? "rgba(135,18,68,0.26)" : "rgba(245,115,172,0.18)";
    g.fillRect(x, 0, 2.5, 512);
  }
  const psh = g.createLinearGradient(768, 0, 768, 512);
  psh.addColorStop(0, "rgba(255,255,255,0)");
  psh.addColorStop(0.22, "rgba(255,228,242,0.28)");
  psh.addColorStop(0.32, "rgba(255,238,248,0.34)");
  psh.addColorStop(0.46, "rgba(255,190,220,0.05)");
  psh.addColorStop(1, "rgba(96,14,48,0.22)");
  g.fillStyle = psh; g.fillRect(768, 0, 256, 512);

  // 3. Plunging black velvet camisole bodice (0, 512, 256, 256)
  paintBodice(g);

  // 4. Crushed black velvet back & torso (256, 512, 256, 256)
  const kv = g.createLinearGradient(256, 512, 512, 768);
  kv.addColorStop(0, "#120e18"); kv.addColorStop(0.35, "#221b2c"); kv.addColorStop(0.65, "#15101d"); kv.addColorStop(1, "#0e0a14");
  g.fillStyle = kv; g.fillRect(256, 512, 256, 256);
  for (let x = 262; x < 512; x += 12) {
    g.fillStyle = (x % 24 === 0) ? "rgba(130,115,165,0.09)" : "rgba(0,0,0,0.24)";
    g.fillRect(x, 512, 4, 256);
  }

  // 5. Glossy black leather mini-skirt + subtle stitched seam & black lace hem peek (512, 512, 256, 256, photo 0!)
  const lg = g.createLinearGradient(512, 512, 768, 768);
  lg.addColorStop(0, "#121218"); lg.addColorStop(0.28, "#2c2c38"); lg.addColorStop(0.48, "#181822");
  lg.addColorStop(0.72, "#323240"); lg.addColorStop(1, "#101016");
  g.fillStyle = lg; g.fillRect(512, 512, 256, 256);
  // Subtle leather sheen highlights & horizontal hip seam
  const lsh = g.createLinearGradient(512, 512, 768, 512);
  lsh.addColorStop(0, "rgba(255,255,255,0)"); lsh.addColorStop(0.25, "rgba(215,220,245,0.16)");
  lsh.addColorStop(0.5, "rgba(0,0,0,0.14)"); lsh.addColorStop(0.75, "rgba(215,220,245,0.14)"); lsh.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = lsh; g.fillRect(512, 512, 256, 256);
  g.fillStyle = "rgba(8,8,12,0.75)"; g.fillRect(512, 540, 256, 4);
  g.fillStyle = "rgba(175,180,205,0.24)";
  for (let x = 516; x < 768; x += 10) g.fillRect(x, 546, 5, 2);
  // Delicate black floral lace trim peeking along top waistband edge (photo 0!)
  g.fillStyle = "rgba(20,16,28,0.90)";
  for (let x = 514; x < 768; x += 12) { g.beginPath(); g.arc(x + 6, 518, 6, 0, Math.PI * 2); g.fill(); }

  // 6. Chunky New Rock goth platform boot leather + silver metallic buckles & sole plates (768, 512, 256, 256, photo 0!)
  const bg2 = g.createLinearGradient(768, 512, 768, 768);
  bg2.addColorStop(0, "#24242c"); bg2.addColorStop(0.55, "#15151c"); bg2.addColorStop(0.76, "#2c2c36"); bg2.addColorStop(1, "#0d0d12");
  g.fillStyle = bg2; g.fillRect(768, 512, 256, 256);
  // Criss-cross black laces & silver eyelets + metallic buckle clasps
  g.strokeStyle = "#08080c"; g.lineWidth = 5;
  for (let y = 540; y < 650; y += 22) {
    g.beginPath(); g.moveTo(855, y); g.lineTo(935, y + 14); g.moveTo(935, y); g.lineTo(855, y + 14); g.stroke();
    g.fillStyle = "#dce4f0";
    g.beginPath(); g.arc(852, y, 4.5, 0, Math.PI * 2); g.arc(938, y, 4.5, 0, Math.PI * 2); g.fill();
  }
  // Silver metallic New Rock sole plates along the chunky platform base (y = 706..754)
  for (let x = 782; x < 1010; x += 36) {
    const mg = g.createLinearGradient(x, 706, x + 22, 752);
    mg.addColorStop(0, "#eef4ff"); mg.addColorStop(0.5, "#8c96a8"); mg.addColorStop(1, "#cfd8e8");
    g.fillStyle = mg; g.fillRect(x, 710, 22, 38);
    g.fillStyle = "#181a22"; g.fillRect(x + 5, 718, 12, 22);
  }

  // 7. Fair porcelain-warm studio skin (0, 768, 128, 256)
  const sg = g.createLinearGradient(0, 768, 128, 768);
  sg.addColorStop(0, "#cc9f92"); sg.addColorStop(0.35, "#e8c2b6"); sg.addColorStop(0.52, "#f0cfc4");
  sg.addColorStop(0.72, "#dfb5a8"); sg.addColorStop(1, "#c49688");
  g.fillStyle = sg; g.fillRect(0, 768, 128, 256);

  // 8. Left forearm blackwork tattoo skin (128, 768, 128, 256)
  paintArmTattoo(g);

  // 9. Short ribbed black ankle socks (256, 768, 128, 256, photo 0!)
  g.fillStyle = "#181820"; g.fillRect(256, 768, 128, 256);
  for (let x = 260; x < 384; x += 8) { g.fillStyle = "rgba(95,95,120,0.16)"; g.fillRect(x, 768, 2, 256); }

  // 10. Gleaming chrome silver metal (384, 768, 128, 128)
  const smg = g.createLinearGradient(384, 768, 512, 896);
  smg.addColorStop(0, "#ffffff"); smg.addColorStop(0.35, "#c4cedc"); smg.addColorStop(0.65, "#f4f8ff"); smg.addColorStop(1, "#8490a4");
  g.fillStyle = smg; g.fillRect(384, 768, 128, 128);

  // 11. Gilt hardcover library tome (384, 896, 128, 128)
  g.fillStyle = "#263c66"; g.fillRect(384, 896, 128, 128);
  g.strokeStyle = "#e6c470"; g.lineWidth = 5; g.strokeRect(394, 906, 108, 108);

  // 12. Delicate black floral lace (512, 768, 128, 256)
  g.fillStyle = "#14101c"; g.fillRect(512, 768, 128, 256);
  g.fillStyle = "#2e243e";
  for (let y = 780; y < 1024; y += 20) for (let x = 520; x < 640; x += 20) {
    g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#0c0812";
  for (let x = 512; x < 640; x += 16) { g.beginPath(); g.arc(x + 8, 1018, 7.5, 0, Math.PI * 2); g.fill(); }

  // 13. Vibrant purple beaded chain choker (640, 768, 128, 256, photo 0!)
  g.fillStyle = "#6e248a"; g.fillRect(640, 768, 128, 256);
  for (let x = 648; x < 768; x += 16) for (let y = 784; y < 1024; y += 26) {
    const bgc = g.createRadialGradient(x - 2, y - 2, 1, x, y, 8);
    bgc.addColorStop(0, "#f0a6ff"); bgc.addColorStop(0.55, "#b640e0"); bgc.addColorStop(1, "#50146e");
    g.fillStyle = bgc; g.beginPath(); g.arc(x, y, 7.5, 0, Math.PI * 2); g.fill();
  }

  // 14. Twilight violet starry Cloak of Darkness (768, 768, 256, 256)
  const cg = g.createLinearGradient(768, 768, 768, 1024);
  cg.addColorStop(0, "#3e2674"); cg.addColorStop(0.6, "#261654"); cg.addColorStop(1, "#160c36");
  g.fillStyle = cg; g.fillRect(768, 768, 256, 256);
  g.fillStyle = "#f2ecff";
  for (let i = 0; i < 96; i++) {
    const sx = 776 + ((i * 89) % 240), sy = 776 + ((i * 59) % 240), r = (i % 4 === 0) ? 3 : 2;
    g.fillRect(sx, sy, r, r);
  }
  g.strokeStyle = "rgba(218,196,255,0.45)"; g.lineWidth = 4; g.strokeRect(774, 774, 244, 244);

  lisaTex = new THREE.CanvasTexture(c);
  lisaTex.magFilter = THREE.LinearFilter;
  lisaTex.minFilter = THREE.LinearMipmapLinearFilter;
  lisaTex.generateMipmaps = true;

  const img = new Image();
  img.onload = () => {
    g.drawImage(img, 216, 322, 56, 70, 384, 896, 128, 128);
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
// Rings MUST be ordered bottom-to-top (ascending y).
function loft(g, rings, { n = 24, front = LU.skin, back = null, col = [1, 1, 1], emi = 0, cap = "" } = {}) {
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
      if (rg.glute && c < 0) {
        const lobeL = Math.exp(-Math.pow((a + Math.PI - 0.50) / 0.48, 2));
        const lobeR = Math.exp(-Math.pow((a - Math.PI + 0.50) / 0.48, 2));
        const cleft = Math.exp(-Math.pow((Math.abs(a) - Math.PI) / 0.15, 2));
        z -= (lobeL + lobeR) * rg.glute - cleft * rg.glute * 0.30;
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
      N[r][k] = norm3(ty * vz - tz * vy, tz * vx - tx * vz, tx * vy - ty * vx);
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

// Helper for 3D metallic rings (twin thigh-garter O-rings, nose hoop, ear tunnels)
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

// Sculpted 24-sided teardrop bilateral bust (bare luminous cleavage above black lace camisole cup).
function buildBust(g, side) {
  const N = 24;
  const rings = [
    { z: -0.026, rx: 0.078, ry: 0.077, cy: 0.010, cx: -side * 0.006 },
    { z: 0.002,  rx: 0.080, ry: 0.075, cy: 0.004, cx: -side * 0.003 },
    { z: 0.028,  rx: 0.076, ry: 0.069, cy: -0.003, cx: 0.000 },
    { z: 0.052,  rx: 0.068, ry: 0.060, cy: -0.010, cx: side * 0.002 },
    { z: 0.074,  rx: 0.055, ry: 0.048, cy: -0.017, cx: side * 0.003 },
    { z: 0.090,  rx: 0.036, ry: 0.031, cy: -0.022, cx: side * 0.004 },
    { z: 0.100,  rx: 0.016, ry: 0.014, cy: -0.024, cx: side * 0.004 },
    { z: 0.104,  rx: 0.003, ry: 0.003, cy: -0.025, cx: side * 0.004 },
  ];
  const R = rings.length;
  const P = Array.from({ length: R }, () => new Array(N));
  const Norm = Array.from({ length: R }, () => new Array(N));

  for (let r = 0; r < R; r++) {
    const rg = rings[r];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const yScale = sa > 0 ? 0.88 : 1.10;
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
      Norm[r][k] = r === R - 1 ? norm3(side * 0.08, -0.08, 1) : norm3(ty * vz - tz * vy, tz * vx - tx * vz, tx * vy - ty * vx);
    }
  }

  const uv = LU.bodice;
  const mapU = (x) => {
    const chestX = side * 0.064 + x;
    const f = Math.max(0.05, Math.min(0.95, 0.5 + (chestX / 0.148) * 0.48));
    return uv[0] + (uv[1] - uv[0]) * f;
  };
  const mapV = (y) => {
    const chestY = 0.084 + y;
    const f = Math.max(0.18, Math.min(0.96, 0.22 + (chestY / 0.21) * 0.66));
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
        null, [1.0, 0.99, 1.0], 0.07, [u0, u1, v0, v1]
      );
    }
  }
}

// Sculpted 28-sided head with dark brunette hair crown, electric hot-pink
// cheek-framing money-piece bangs, ears with dark gauges/tunnels, and 3D nose hoop.
function buildHead(g) {
  const N = 28, fr = LU.face, hd = LU.hairDark, hp = LU.hairPink;
  const rings = [
    [0.000, 0.032, 0.042, 0.00],
    [0.024, 0.056, 0.068, 0.10],
    [0.055, 0.076, 0.086, 0.24],
    [0.095, 0.088, 0.098, 0.42],
    [0.135, 0.092, 0.102, 0.58],
    [0.172, 0.090, 0.099, 0.72],
    [0.208, 0.086, 0.094, 0.85],
    [0.238, 0.075, 0.084, 0.93],
    [0.262, 0.056, 0.064, 0.98],
    [0.278, 0.024, 0.028, 1.00],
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
      if (ca > 0.15) {
        if (r <= 2) {
          z += Math.exp(-Math.pow(a / 0.32, 2)) * (r === 1 ? 0.011 : 0.006);
          if (r === 2) z += Math.exp(-Math.pow(a / 0.22, 2)) * 0.005;
        }
        if (r === 3 || r === 4) z += Math.exp(-Math.pow(a / 0.13, 2)) * (r === 3 ? 0.013 : 0.007);
        if (r === 4) z -= Math.exp(-Math.pow((Math.abs(a) - 0.32) / 0.14, 2)) * 0.004;
        if (r === 3) {
          const chk = Math.exp(-Math.pow((Math.abs(a) - 0.48) / 0.20, 2));
          z += chk * 0.006; x += Math.sign(sa) * chk * 0.004;
        }
        if (r === 5) z += Math.exp(-Math.pow(a / 0.56, 2)) * 0.005;
      } else {
        if (r >= 4 && r <= 8) z -= 0.012 * Math.max(0, -ca);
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
      const isFace = Math.abs(mid) < FACE_SPAN && r < 7;
      if (isFace) {
        const fu0 = Math.max(0, Math.min(1, 0.50 + (a0 / FACE_SPAN) * 0.44));
        const fu1 = Math.max(0, Math.min(1, 0.50 + (a1 / FACE_SPAN) * 0.44));
        const u0 = fr[0] + (fr[1] - fr[0]) * fu0, u1 = fr[0] + (fr[1] - fr[0]) * fu1;
        const tv0 = fr[2] + (fr[3] - fr[2]) * (0.04 + v0 * 0.94);
        const tv1 = fr[2] + (fr[3] - fr[2]) * (0.04 + v1 * 0.94);
        g.quadSmooth(
          P[r][k], P[r][k1], P[r + 1][k1], P[r + 1][k],
          Norm[r][k], Norm[r][k1], Norm[r + 1][k1], Norm[r + 1][k],
          null, [1.0, 0.99, 0.99], 0.04, [u0, u1, tv0, tv1]
        );
      } else {
        // Front top forehead roots get electric pink money-piece, back/sides get glossy dark brunette!
        const isPinkRoot = Math.abs(mid) < 1.05 && r >= 6;
        const hr = isPinkRoot ? hp : hd;
        const u0 = hr[0] + (hr[1] - hr[0]) * (k / N), u1 = hr[0] + (hr[1] - hr[0]) * ((k + 1) / N);
        const tv0 = hr[2] + (hr[3] - hr[2]) * v0, tv1 = hr[2] + (hr[3] - hr[2]) * v1;
        g.quadSmooth(
          P[r][k], P[r][k1], P[r + 1][k1], P[r + 1][k],
          Norm[r][k], Norm[r][k1], Norm[r + 1][k1], Norm[r + 1][k],
          null, isPinkRoot ? [1.14, 1.02, 1.08] : [1.06, 1.02, 1.04], 0.08, [u0, u1, tv0, tv1]
        );
      }
    }
  }

  // Smooth crown & chin caps
  const crown = [0, 0.285, -0.005], chin = [0, -0.004, 0.005];
  const hcu = (hd[0] + hd[1]) * 0.5, hcv = (hd[2] + hd[3]) * 0.5;
  const scu = (LU.skin[0] + LU.skin[1]) * 0.5, scv = (LU.skin[2] + LU.skin[3]) * 0.5;
  for (let k = 0; k < N; k += 2) {
    const k1 = (k + 1) % N, k2 = (k + 2) % N;
    g.quadSmooth(P[R - 1][k], P[R - 1][k1], P[R - 1][k2], crown, Norm[R - 1][k], Norm[R - 1][k1], Norm[R - 1][k2], [0, 1, 0], null, [1.05, 1.0, 1.02], 0.08, [hcu, hcu, hcv, hcv]);
    g.quadSmooth(P[0][k2], P[0][k1], P[0][k], chin, Norm[0][k2], Norm[0][k1], Norm[0][k], [0, -1, 0], null, [1, 1, 1], 0.1, [scu, scu, scv, scv]);
  }

  // Sculpted ears + dark stretched ear gauges/tunnels with silver rim (photos 1 & 3!)
  for (const s of [-1, 1]) {
    loft(g, [
      { y: 0.095, rx: 0.010, rz: 0.014, cx: s * 0.090, cz: -0.006, v: 0.2 },
      { y: 0.125, rx: 0.015, rz: 0.020, cx: s * 0.094, cz: -0.008, v: 0.55 },
      { y: 0.155, rx: 0.011, rz: 0.016, cx: s * 0.090, cz: -0.006, v: 0.9 },
    ], { n: 8, front: LU.skin, emi: 0.12, cap: "tb" });
    // Stretched dark gauge tunnel in earlobe
    addRing3D(g, s * 0.095, 0.096, -0.004, 0.013, 0.0045, "x", LU.silver, [0.55, 0.58, 0.65], 0.18, 12);
  }

  // Electric neon-pink 3D sweeping front money-piece bangs hugging her forehead, temples & cheeks (photos 0, 2, 3, 4!)
  for (const s of [-1, 1]) {
    // Two layered curved face-hugging pink locks per side (inner cheek lock + outer temple lock)
    for (const [layer, xOff, zOff, drop, wBase] of [[0, 0.056, 0.064, 0.255, 0.024], [1, 0.074, 0.040, 0.285, 0.022]]) {
      const segs = 8;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const y = 0.256 - f * drop;
        const sweep = Math.sin(f * Math.PI * 0.85);
        const wave = Math.sin(f * 7.5 + layer * 1.4) * 0.005;
        const w = wBase * Math.pow(1 - f, 0.65) + 0.0025;
        // Hugs tightly to forehead at f=0, sweeps gently over temple & curves softly inward along jawline
        const cx = s * (xOff + sweep * 0.028 - Math.pow(f, 2) * 0.014 + wave);
        const cz = zOff + sweep * 0.016 - f * 0.012 + Math.cos(f * 5.0) * 0.004;
        pts.push([
          [cx - s * w * 0.55, y, cz + w * 0.55],
          [cx + s * w * 0.20, y, cz + w * 0.20],
          [cx + s * w * 0.78, y, cz - w * 0.65],
        ]);
      }
      for (let i = 0; i < segs; i++) {
        const v0 = hp[3] - (hp[3] - hp[2]) * (i / segs);
        const v1 = hp[3] - (hp[3] - hp[2]) * ((i + 1) / segs);
        for (let j = 0; j < 2; j++) {
          const u0 = hp[0] + (hp[1] - hp[0]) * (0.15 + j * 0.35);
          const u1 = hp[0] + (hp[1] - hp[0]) * (0.50 + j * 0.35);
          const a = pts[i + 1][j], b = pts[i + 1][j + 1], c = pts[i][j + 1], d = pts[i][j];
          const nOut = norm3(s * (0.45 + j * 0.4), 0.14, 0.72 - j * 0.38);
          if (s > 0) g.quadSmooth(a, b, c, d, nOut, nOut, nOut, nOut, null, [1.06, 0.96, 1.02], 0.06, [u0, u1, v1, v0]);
          else g.quadSmooth(b, a, d, c, nOut, nOut, nOut, nOut, null, [1.06, 0.96, 1.02], 0.06, [u0, u1, v1, v0]);
        }
      }
    }
  }
}

// Gleaming 3D silver Gothic cross pendant resting clearly right between her cleavage (photo 0!).
function buildSilverCross(g) {
  const s = LU.silver, col = [1.14, 1.16, 1.22];
  const bar = (x0, y0, x1, y1, z0, z1) => {
    g.quadSmooth([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1], null, col, 0.42, s);
    g.quadSmooth([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0], null, col, 0.34, s);
    g.quadSmooth([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], null, col, 0.34, s);
  };
  bar(-0.0055, 0.044, 0.0055, 0.098, 0.122, 0.132); // vertical gothic stem
  bar(-0.022,  0.072, 0.022,  0.082, 0.122, 0.132); // horizontal cross-arm
  bar(-0.010,  0.040, 0.010,  0.050, 0.123, 0.133); // flared gothic base
  bar(-0.009,  0.092, 0.009,  0.101, 0.123, 0.133); // flared gothic top
}

export function makeLisa(scene) {
  const tex = getLisaTex();
  // 3 specialized clean PS2 materials sharing Lisa's single 1024x1024 texture:
  // 1. Warm satin skin & plush black velvet
  const matSkin = makeMat({ map: tex, ps2: true, rim: [0.68, 0.50, 0.80], spec: [0.22, 18.0] });
  // 2. High-gloss black leather (mini-skirt, New Rock boots, thigh garter) + gleaming silver hardware
  const matGloss = makeMat({ map: tex, ps2: true, double: true, rim: [0.80, 0.72, 0.96], spec: [0.62, 42.0] });
  // 3. Silky glossy two-tone hair (dark brunette mane + electric neon-pink money-piece bangs)
  const matHair = makeMat({ map: tex, ps2: true, double: true, rim: [0.86, 0.42, 0.74], spec: [0.42, 30.0] });
  const mats = [matSkin, matGloss, matHair];

  const root = new THREE.Group();
  root.scale.setScalar(1.10); // 10% larger heroic PS2 heroine presence!
  scene.add(root);

  const body = new THREE.Group(); body.position.y = 0.94; root.add(body);

  // 1. Sculpted feminine hips with bilateral glutes, cheeky black lace shorts, and fitted glossy leather skirt yoke
  const pelvis = mesh(matSkin, (g) => {
    loft(g, [
      { y: -0.105, rx: 0.120, rz: 0.088, bp: 0.010, glute: 0.014, v: 0.0 },
      { y: -0.068, rx: 0.148, rz: 0.106, bp: 0.014, glute: 0.024, v: 0.35 },
      { y: -0.026, rx: 0.156, rz: 0.112, bp: 0.014, glute: 0.024, v: 0.72 },
      { y: 0.014,  rx: 0.144, rz: 0.100, bp: 0.008, glute: 0.010, v: 1.0 },
    ], { n: 26, front: LU.laceBlk, emi: 0.06, cap: "b" });
  }, body);
  // Fitted glossy leather high-hip waistband
  mesh(matGloss, (g) => {
    loft(g, [
      { y: 0.008, rx: 0.150, rz: 0.108, bp: 0.010, v: 0.0 },
      { y: 0.044, rx: 0.130, rz: 0.094, cz: 0.004, v: 0.12 },
      { y: 0.076, rx: 0.110, rz: 0.079, cz: 0.007, v: 0.22 },
    ], { n: 26, front: LU.leather, emi: 0.06 });
  }, pelvis);

  // 2. Fitted black velvet camisole waist hugging her hourglass torso (photo 0!)
  const torso = mesh(matSkin, (g) => {
    loft(g, [
      { y: -0.004, rx: 0.108, rz: 0.077, cz: 0.007, v: 0.0 },
      { y: 0.046,  rx: 0.090, rz: 0.068, cz: 0.013, v: 0.18 },
      { y: 0.096,  rx: 0.092, rz: 0.070, cz: 0.013, v: 0.36 },
      { y: 0.148,  rx: 0.106, rz: 0.079, cz: 0.009, v: 0.56 },
      { y: 0.196,  rx: 0.122, rz: 0.088, cz: 0.005, v: 0.78 },
      { y: 0.240,  rx: 0.134, rz: 0.094, cz: 0.002, v: 1.0 },
    ], { n: 26, front: LU.velvet, emi: 0.06 });
  }, body, 0, 0.068, 0);

  // 3. Sculpted ribcage: plunging black velvet lace neckline, bare collarbones & shoulders, purple beaded choker, slender neck
  const chest = mesh(matSkin, (g) => {
    loft(g, [
      { y: -0.010, rx: 0.134, rz: 0.092, v: 0.16 },
      { y: 0.040,  rx: 0.146, rz: 0.095, fp: 0.008, glute: 0.008, v: 0.36 },
      { y: 0.094,  rx: 0.154, rz: 0.095, fp: 0.010, glute: 0.012, v: 0.58 },
      { y: 0.148,  rx: 0.148, rz: 0.085, fp: 0.006, glute: 0.008, v: 0.80 },
      { y: 0.186,  rx: 0.134, rz: 0.069, v: 0.98 },
    ], { n: 26, front: LU.bodice, back: LU.velvet, emi: 0.08, cap: "t" });
    // Bare luminous collarbones & rounded sloping shoulders (no boxy shoulder ledge!)
    loft(g, [
      { y: 0.174, rx: 0.132, rz: 0.068, v: 0.08 },
      { y: 0.194, rx: 0.108, rz: 0.060, v: 0.36 },
      { y: 0.214, rx: 0.062, rz: 0.048, v: 0.72 },
      { y: 0.236, rx: 0.039, rz: 0.039, v: 1.0 },
    ], { n: 24, front: LU.skin, emi: 0.05 });
    // Signature purple beaded chain choker around her throat (photo 0!)
    loft(g, [
      { y: 0.228, rx: 0.042, rz: 0.042, ruffleN: 12, ruffleA: 0.0025, v: 0.15 },
      { y: 0.248, rx: 0.041, rz: 0.041, ruffleN: 12, ruffleA: 0.0025, v: 0.85 },
    ], { n: 24, front: LU.choker, emi: 0.12 });
    // Slender smooth neck
    loft(g, [
      { y: 0.244, rx: 0.036, rz: 0.036, v: 0.2 },
      { y: 0.285, rx: 0.034, rz: 0.035, v: 0.6 },
      { y: 0.320, rx: 0.033, rz: 0.034, v: 0.95 },
    ], { n: 20, front: LU.skin, emi: 0.05 });
  }, torso, 0, 0.23, 0);

  // Gleaming 3D silver Gothic cross pendant right between her cleavage (photo 0!)
  mesh(matGloss, buildSilverCross, chest);

  // 3b. Independent bilateral spring-physics bust meshes (lush bare cleavage above black lace camisole!)
  const bustL = mesh(matSkin, (g) => buildBust(g, -1), chest, -0.064, 0.082, 0.066);
  const bustR = mesh(matSkin, (g) => buildBust(g, 1), chest, 0.064, 0.082, 0.066);
  bustL.rotation.set(0.08, -0.16, 0);
  bustR.rotation.set(0.08, 0.16, 0);

  // Heroic Tekken head proportion (0.96) with two-tone dark brunette + electric pink front bangs
  const head = mesh(matHair, buildHead, chest, 0, 0.295, 0);
  head.scale.setScalar(0.96);

  // 4. Bare sculpted athletic arms: smooth spherical deltoid caps, smooth elbow overlap, blackwork tattoo on LEFT forearm (sx = +1)
  const arm = (sx) => {
    const up = mesh(matSkin, (g) => {
      loft(g, [
        { y: -0.270, rx: 0.032, rz: 0.032, v: 0.08 },
        { y: -0.220, rx: 0.035, rz: 0.035, v: 0.24 },
        { y: -0.140, rx: 0.040, rz: 0.040, v: 0.48 },
        { y: -0.055, rx: 0.045, rz: 0.044, v: 0.72 },
        { y: -0.008, rx: 0.048, rz: 0.046, cx: -sx * 0.004, v: 0.84 },
        { y: 0.018,  rx: 0.043, rz: 0.041, cx: -sx * 0.010, v: 0.92 },
        { y: 0.036,  rx: 0.030, rz: 0.029, cx: -sx * 0.016, v: 0.97 },
        { y: 0.046,  rx: 0.012, rz: 0.012, cx: -sx * 0.020, v: 1.00 },
      ], { n: 20, front: LU.skin, emi: 0.05, cap: "tb" });
    }, chest, sx * 0.156, 0.156, 0);
    const lo = mesh(matSkin, (g) => {
      // Left forearm (sx > 0) carries Lisa's real blackwork forearm tattoo (photos 1, 3, 4)!
      const foreUV = sx > 0 ? LU.armTat : LU.skin;
      loft(g, [
        { y: -0.238, rx: 0.024, rz: 0.024, v: 0.06 },
        { y: -0.165, rx: 0.030, rz: 0.030, v: 0.40 },
        { y: -0.080, rx: 0.034, rz: 0.034, v: 0.70 },
        { y: -0.005, rx: 0.035, rz: 0.035, v: 0.90 },
        { y: 0.018,  rx: 0.029, rz: 0.029, v: 0.96 },
        { y: 0.028,  rx: 0.014, rz: 0.014, v: 1.00 },
      ], { n: 20, front: foreUV, emi: 0.05, cap: "t" });
      // Cute pink beaded bracelet on her right wrist (sx < 0, photo 0!)
      if (sx < 0) {
        loft(g, [
          { y: -0.232, rx: 0.028, rz: 0.028, ruffleN: 10, ruffleA: 0.002, v: 0.2 },
          { y: -0.214, rx: 0.028, rz: 0.028, ruffleN: 10, ruffleA: 0.002, v: 0.8 },
        ], { n: 16, front: LU.choker, emi: 0.12 });
      }
    }, up, 0, -0.262, 0);
    const hand = mesh(matSkin, (g) => {
      loft(g, [
        { y: -0.086, rx: 0.013, rz: 0.009, v: 0.04 },
        { y: -0.056, rx: 0.023, rz: 0.014, v: 0.36 },
        { y: -0.026, rx: 0.027, rz: 0.018, v: 0.72 },
        { y: 0.004,  rx: 0.024, rz: 0.020, v: 0.98 },
      ], { n: 14, front: LU.skin, emi: 0.05, cap: "b" });
      loft(g, [
        { y: -0.056, rx: 0.007, rz: 0.007, cx: -sx * 0.025, cz: 0.012, v: 0.2 },
        { y: -0.024, rx: 0.010, rz: 0.010, cx: -sx * 0.019, cz: 0.006, v: 0.8 },
      ], { n: 10, front: LU.skin, emi: 0.05, cap: "b" });
    }, lo, 0, -0.240, 0);
    return [up, lo, hand];
  };

  // 5. Long athletic bare legs + twin-ring black leather thigh garter (left thigh, photo 0!) + short black socks + chunky New Rock platform boots
  const leg = (sx) => {
    const up = mesh(matSkin, (g) => {
      loft(g, [
        { y: -0.450, rx: 0.048, rz: 0.050, v: 0.04 },
        { y: -0.365, rx: 0.058, rz: 0.062, fp: 0.008, v: 0.24 },
        { y: -0.255, rx: 0.070, rz: 0.076, fp: 0.014, bp: 0.008, v: 0.50 },
        { y: -0.130, rx: 0.080, rz: 0.086, fp: 0.010, bp: 0.016, v: 0.78 },
        { y: 0.005,  rx: 0.085, rz: 0.090, bp: 0.018, v: 1.0 },
      ], { n: 24, front: LU.skin, emi: 0.05 });
    }, pelvis, sx * 0.086, -0.040, 0);

    // Iconic black leather thigh garter strap with twin silver O-rings on her left thigh (sx > 0, photo 0!)
    if (sx > 0) {
      mesh(matGloss, (g) => {
        loft(g, [
          { y: -0.358, rx: 0.062, rz: 0.066, fp: 0.009, v: 0.2 },
          { y: -0.324, rx: 0.065, rz: 0.069, fp: 0.010, v: 0.8 },
        ], { n: 24, front: LU.leather, emi: 0.08 });
        // Twin hanging silver O-rings clearly visible on front of thigh garter!
        addRing3D(g, 0.0, -0.356, 0.082, 0.023, 0.0042, "z", LU.silver, [1.14, 1.16, 1.22], 0.40, 16);
        addRing3D(g, 0.0, -0.376, 0.084, 0.028, 0.0042, "z", LU.silver, [1.14, 1.16, 1.22], 0.40, 16);
      }, up);
    }

    const lo = mesh(matSkin, (g) => {
      // Bare sculpted athletic knee (with smooth rounded knee-cap overlap dome) & calf down to short black ankle socks
      loft(g, [
        { y: -0.320, rx: 0.038, rz: 0.042, bp: 0.008, v: 0.08 },
        { y: -0.235, rx: 0.051, rz: 0.057, bp: 0.022, v: 0.34 },
        { y: -0.145, rx: 0.055, rz: 0.060, bp: 0.020, v: 0.60 },
        { y: -0.055, rx: 0.049, rz: 0.053, fp: 0.006, v: 0.78 },
        { y: 0.002,  rx: 0.049, rz: 0.052, fp: 0.006, v: 0.88 },
        { y: 0.026,  rx: 0.043, rz: 0.045, v: 0.95 },
        { y: 0.042,  rx: 0.024, rz: 0.026, v: 1.00 },
      ], { n: 24, front: LU.skin, emi: 0.05, cap: "t" });
      // Short ribbed black ankle socks peeking just above her chunky New Rock boots (photo 0!)
      loft(g, [
        { y: -0.390, rx: 0.034, rz: 0.037, v: 0.05 },
        { y: -0.345, rx: 0.037, rz: 0.040, v: 0.55 },
        { y: -0.305, rx: 0.040, rz: 0.044, v: 0.96 },
      ], { n: 20, front: LU.sock, emi: 0.06 });
    }, up, 0, -0.450, 0);

    const foot = mesh(matGloss, (g) => {
      // Chunky sculpted New Rock goth platform sole (thick lug sole with metallic silver plates, y = -0.060..0.005)
      loft(g, [
        { y: -0.060, rx: 0.054, rz: 0.108, cz: 0.044, v: 0.02 },
        { y: -0.034, rx: 0.056, rz: 0.112, cz: 0.046, v: 0.18 },
        { y: -0.012, rx: 0.052, rz: 0.104, cz: 0.042, v: 0.32 },
        { y: 0.012,  rx: 0.048, rz: 0.090, cz: 0.032, v: 0.56 },
        { y: 0.036,  rx: 0.044, rz: 0.062, cz: 0.004, v: 0.78 },
        { y: 0.064,  rx: 0.042, rz: 0.048, cz: -0.006, v: 0.98 },
      ], { n: 20, front: LU.boot, emi: 0.08, cap: "tb" });
      // Gleaming silver buckle clasps across the front vamp & ankle collar of her platform boots!
      for (const [by, bz, bw] of [[0.018, 0.082, 0.022], [0.044, 0.048, 0.020]]) {
        g.quadSmooth([-bw, by - 0.006, bz], [bw, by - 0.006, bz], [bw, by + 0.006, bz], [-bw, by + 0.006, bz], [0, 0.4, 0.9], [0, 0.4, 0.9], [0, 0.4, 0.9], [0, 0.4, 0.9], null, [1.1, 1.12, 1.18], 0.30, LU.silver);
      }
    }, lo, 0, -0.390, 0);
    return [up, lo, foot];
  };

  const [armL, elbL, handL] = arm(-1), [armR, elbR, handR] = arm(1);
  const [legL, kneeL, footL] = leg(-1), [legR, kneeR, footR] = leg(1);

  // Hardcover library tome carried in her right hand
  mesh(matSkin, (g) => {
    const r = LU.book;
    g.quad([-0.028, -0.135, 0.105], [0.028, -0.135, 0.105], [0.028, 0.125, 0.105], [-0.028, 0.125, 0.105], null, [1, 1, 1], 0.1, r);
    g.quad([0.028, -0.135, -0.105], [-0.028, -0.135, -0.105], [-0.028, 0.125, -0.105], [0.028, 0.125, -0.105], null, [1, 1, 1], 0.1, r);
    g.quad([0.028, -0.135, 0.105], [0.028, -0.135, -0.105], [0.028, 0.125, -0.105], [0.028, 0.125, 0.105], null, [1, 1, 1], 0.1, r);
    g.quad([-0.028, -0.135, -0.105], [-0.028, -0.135, 0.105], [-0.028, 0.125, 0.105], [-0.028, 0.125, -0.105], null, [1, 1, 1], 0.1, r);
    g.quad([-0.028, 0.125, 0.105], [0.028, 0.125, 0.105], [0.028, 0.125, -0.105], [-0.028, 0.125, -0.105], null, [1, 1, 1], 0.12, LU.silver);
  }, handR, 0, -0.06, 0.05);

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

  // 6. Fitted glossy black leather mini-skirt (32x8 = 512 tris) flowing cleanly over hips & glutes with zero clipping!
  const skirt = new Cloth({
    cols: 32, rows: 8, ring: true, anchor: pelvis, uv: LU.leather, col: [1.06, 1.06, 1.12], stiff: 0.44, len: 0.044, mat: matGloss,
    rest: (c, r, o) => {
      const frac = r / 7;
      const a = c / 32 * Math.PI * 2;
      const ca = Math.cos(a);
      const rx = 0.156 + Math.sin(frac * Math.PI * 0.58) * 0.048 + frac * 0.042;
      const rzBase = 0.122 + Math.sin(frac * Math.PI * 0.62) * 0.056 + frac * 0.040;
      // Extra smooth rear curvature so the glossy leather wraps cleanly over her sculpted glutes
      const rz = ca < 0 ? rzBase + Math.pow(-ca, 1.4) * (0.032 + Math.sin(frac * Math.PI * 0.85) * 0.024) : rzBase;
      o.set(Math.sin(a) * rx, 0.026 - frac * 0.264, ca * rz - 0.006 * frac);
    },
  });

  // 7. Two-tone 4-part Tekken hair: lush DARK BRUNETTE flowing mane + tapered ELECTRIC NEON-PINK front shoulder locks!
  const hairMain = new Cloth({
    cols: 18, rows: 10, ring: false, anchor: head, uv: LU.hairDark, col: [1.08, 1.04, 1.06], stiff: 0.16, len: 0.072, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 17 - 0.5, frac = r / 9;
      const vTaper = 1 - Math.pow(frac, 1.45) * 0.34;
      const a = f * 3.35 * vTaper;
      const wave = Math.sin(frac * 7.8 + Math.abs(f) * 4.2) * 0.015;
      const R = 0.096 + frac * 0.088 + wave;
      const vDrop = (1 - Math.abs(f) * 0.48) * 0.615 * frac;
      o.set(Math.sin(a) * R, 0.224 - vDrop - frac * 0.068, -Math.cos(a) * R - frac * 0.074);
    },
  });
  const hairTop = new Cloth({
    cols: 12, rows: 7, ring: false, anchor: head, uv: LU.hairDark, col: [1.14, 1.08, 1.10], stiff: 0.20, len: 0.068, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 11 - 0.5, frac = r / 6;
      const a = f * 2.85 * (1 - frac * 0.24);
      const wave = Math.sin(frac * 5.8 + f * 4.0) * 0.012;
      const R = 0.104 + frac * 0.072 + wave;
      o.set(Math.sin(a) * R, 0.252 - frac * 0.365, -Math.cos(a) * R - frac * 0.056);
    },
  });
  // Softly tapered electric hot-pink front money-piece locks framing her collarbones (photos 0, 2, 4!)
  const makePinkLock = (sx) => new Cloth({
    cols: 6, rows: 8, ring: false, anchor: head, uv: LU.hairPink, col: [1.06, 0.98, 1.04], stiff: 0.21, len: 0.056, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 5, frac = r / 7, taper = Math.pow(1 - frac, 0.72) + 0.12;
      const x = sx * (0.088 + frac * 0.050 + (f - 0.5) * 0.032 * taper);
      const z = 0.044 - f * 0.048 + Math.sin(frac * 5.6) * 0.012;
      o.set(x, 0.220 - frac * 0.345, z);
    },
  });
  const hairL = makePinkLock(-1), hairR = makePinkLock(1);

  // 8. Sleek split starry Cloak of Darkness streamers framing her waist and glossy leather mini-skirt
  const makeCloakWing = (sx) => new Cloth({
    cols: 6, rows: 8, ring: false, anchor: chest, uv: LU.cloak, col: [0.88, 0.82, 1.12], stiff: 0.15, len: 0.138, mat: matHair,
    rest: (c, r, o) => {
      const f = c / 5, frac = r / 7;
      const spread = 0.056 + frac * 0.195;
      const x = sx * (spread + f * (0.145 + frac * 0.105));
      o.set(x, 0.184 - frac * 0.86, -0.118 - frac * 0.148 - f * 0.018);
    },
  });
  const cloakL = makeCloakWing(-1), cloakR = makeCloakWing(1);

  const cloths = [skirt, hairMain, hairTop, hairL, hairR, cloakL, cloakR];
  scene.add(skirt.mesh, hairMain.mesh, hairTop.mesh, hairL.mesh, hairR.mesh, cloakL.mesh, cloakR.mesh);

  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  const _cw = new THREE.Vector3(), _prevCw = new THREE.Vector3(), _velW = new THREE.Vector3(), _prevVelW = new THREE.Vector3();
  const _accLocal = new THREE.Vector3(), _invQ = new THREE.Quaternion();
  const legCaps = [new Float32Array(7), new Float32Array(7), new Float32Array(7), new Float32Array(7)];
  function writeCap(arr, a, b, rad) { arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z; arr[6] = rad; }

  // Lively damped harmonic spring-mass bounce state for left & right bust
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

  // Confident Tekken-heroine idle animations
  const FIDGET = [
    [3.4, (p, t, f) => { f("twist", 0.58); f("headY", 0.98); f("headR", -0.14); f("hipR", 0.16); f("sway", 0.044); f("armL", 0.18); f("armLz", 0.52); f("elbL", -1.28); }],
    [2.4, (p, t, f) => { f("armL", -0.45); f("elbL", -2.4 + Math.sin(t * 9) * 0.08); f("armLz", 0.28); f("headR", -0.16); f("headY", -0.22); f("hipR", -0.10); }],
    [3.8, (p, t, f) => { f("armR", -0.75); f("elbR", -1.75); f("handR", 0.3); f("headX", 0.38); f("headY", 0.22); f("spine", 0.08); if (p > 0.45 && p < 0.65) { f("armL", -0.7); f("elbL", -1.7); f("armLz", -0.25); } }],
    [2.6, (p, t, f) => { f("armL", -2.9); f("armLz", 0.25); f("elbL", -0.25); f("spine", -0.26); f("headX", -0.22); f("footL", 0.5); f("footR", 0.5); f("drop", -0.05); }],
    [3.0, (p, t, f) => { f("armL", 0.2); f("armLz", 0.58); f("elbL", -1.35); f("hipR", 0.15); f("sway", 0.038); f("legL", -0.22); f("kneeL", 0.12); f("footL", -0.12 - Math.max(0, Math.sin(t * 10)) * 0.4); }],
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
      K.armL = s * 0.88 * a; K.elbL = -0.58 - Math.max(0, -s) * 0.74 * a; K.handL = -0.25; K.armLz = 0.09;
      K.armR = -s * 0.34 * a; K.elbR = -1.05 + s * 0.16; K.armRz = 0.10;
      K.lean = 0.08 + 0.09 * a; K.spine = 0.04 * a + c2 * 0.035; K.headY = s * 0.18 * a; K.headX = -c2 * 0.03;
      K.drop = (0.5 - 0.5 * c2) * 0.050 * a;
      K.roll = Math.max(-0.22, Math.min(0.22, -turn * 0.5));
    } else {
      still = true;
      const br = Math.sin(t * 1.7), w = Math.sin(t * 0.42) * 0.60 + 0.40;
      const wl = Math.max(0, w), wr = Math.max(0, -w);
      K.spine = -0.06 + br * 0.028; K.drop = 0.010 + br * 0.006; K.armLz = 0.10 + br * 0.018; K.armRz = 0.09;
      K.hipR = w * 0.14; K.sway = w * 0.036; K.chestR = -w * 0.10; K.headR = w * 0.06;
      K.legL = -wl * 0.20; K.kneeL = wl * 0.34; K.footL = wl * 0.15; K.legR = -wr * 0.20; K.kneeR = wr * 0.34; K.footR = wr * 0.15;
      K.elbR = -1.12; K.armR = 0.12; K.elbL = -0.28 - br * 0.04;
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
    body.position.set(J.sway, 0.94 - J.drop, 0);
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

    // Lively bilateral spring-physics bust bounce responding to chest acceleration, stride, jumps, landings & flips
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

      const ay = Math.max(-30, Math.min(30, _accLocal.y));
      const ax = Math.max(-24, Math.min(24, _accLocal.x));
      let kickY = 0;
      if (e.onGround && !bustPhys.prevOnGround) kickY -= 0.48;
      if (!e.onGround && bustPhys.prevOnGround && e.vy > 2) kickY += 0.34;
      const inFlip = e.flipT > 0 && !e.onGround;
      if (inFlip && !bustPhys.prevFlip) kickY += 0.42;
      const runAmp = e.onGround && sp > 0.6 ? Math.min(1, sp / 7) : 0;
      const breath = Math.sin(t * 1.7) * 0.0026;

      const stepSide = (st, sign) => {
        const strideForceY = runAmp * Math.sin(phase * 2 + sign * 0.36) * 4.4;
        const strideForceX = runAmp * Math.cos(phase + sign * 0.28) * 1.9 + (e.atkT > 0 ? sign * 2.2 : 0);
        const kY = 225, cY = 6.8;
        const kX = 185, cX = 7.6;
        st.vy += (-ay * 0.052 + strideForceY - kY * st.y - cY * st.vy) * sdt + kickY;
        st.vx += (-ax * 0.040 + strideForceX - kX * st.x - cX * st.vx) * sdt;
        st.y = Math.max(-0.023, Math.min(0.023, st.y + st.vy * sdt));
        st.x = Math.max(-0.015, Math.min(0.015, st.x + st.vx * sdt));
      };
      stepSide(bustPhys.L, -1);
      stepSide(bustPhys.R, 1);
      bustPhys.prevOnGround = !!e.onGround;
      bustPhys.prevFlip = inFlip;

      const applyBust = (bm, st, sign) => {
        const dy = st.y + breath;
        const dx = st.x;
        bm.position.set(sign * 0.064 + dx * 0.85, 0.082 + dy, 0.066 + Math.abs(dy) * 0.14);
        bm.rotation.set(0.08 - dy * 14.5, sign * 0.16 + dx * 10.0, -dx * 10.5);
        bm.scale.set(1 - dy * 2.4, 1 + dy * 3.6, 1 - dy * 1.5);
      };
      applyBust(bustL, bustPhys.L, -1);
      applyBust(bustR, bustPhys.R, 1);
      bustL.updateMatrixWorld(true);
      bustR.updateMatrixWorld(true);
    }

    // Dynamic leg capsules keep the glossy leather mini-skirt wrapping cleanly with zero clipping
    legL.getWorldPosition(_p0); kneeL.getWorldPosition(_p1); footL.getWorldPosition(_p2);
    writeCap(legCaps[0], _p0, _p1, 0.108); writeCap(legCaps[1], _p1, _p2, 0.090);
    legR.getWorldPosition(_p0); kneeR.getWorldPosition(_p1); footR.getWorldPosition(_p2);
    writeCap(legCaps[2], _p0, _p1, 0.108); writeCap(legCaps[3], _p1, _p2, 0.090);

    skirt.update(dt, wind, legCaps, skirtFlare);
    hairMain.update(dt, wind);
    hairTop.update(dt, wind * 0.9);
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
