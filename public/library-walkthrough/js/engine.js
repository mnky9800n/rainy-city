"use strict";
// The engine: where you are, which way you face, how a view gets drawn, and
// the windows that open over it. world.js says what's in each view and
// story.js says what happens when you click it.

// ---------------------------------------------------------------------------
// State. Saved to localStorage so a reload doesn't send you back to the rain.

const SAVE_KEY = "rcpl-open-late-3";
const FRESH = { spot: "plaza", face: "n" };
let S = Object.assign({}, FRESH, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"));
const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(S));
const val = (x) => (typeof x === "function" ? x() : x);

const FACES = ["n", "e", "s", "w"];
const viewKey = () => (SPOTS[S.spot].fixed ? S.spot : `${S.spot}_${S.face}`);
const view = () => VIEWS[viewKey()];

// ---------------------------------------------------------------------------
// Frames load as you reach them; there are forty of them and most people
// won't see all forty.

const stage = document.getElementById("stage");
const canvas = document.getElementById("view");
const g = canvas.getContext("2d");
const imgs = {};
function loadImg(name) {
  if (!imgs[name]) {
    imgs[name] = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => { console.warn("missing frame", name); res(null); };
      im.src = `img/${name}.png`;
    });
  }
  return imgs[name];
}
// Warm the cache with the four facings here and wherever the hotspots lead.
function preloadAround() {
  const sp = SPOTS[S.spot];
  if (!sp.fixed) FACES.forEach((f) => loadImg(val(VIEWS[`${S.spot}_${f}`].img)));
  for (const h of val(view().hot)) if (h.go) { const [s, f] = h.go; loadImg(val(VIEWS[SPOTS[s].fixed ? s : `${s}_${f}`].img)); }
}

let busy = false;

// A HyperCard-style dissolve, for walking somewhere new.
function dissolve(im, ms = 420) {
  if (!im) return Promise.resolve();
  const B = 12, cols = 576 / B, rows = 384 / B;
  const order = [...Array(cols * rows).keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [order[i], order[j]] = [order[j], order[i]];
  }
  return new Promise((done) => {
    const t0 = performance.now();
    let drawn = 0;
    const step = (t) => {
      const want = Math.min(order.length, Math.ceil(((t - t0) / ms) * order.length));
      for (; drawn < want; drawn++) {
        const k = order[drawn], x = (k % cols) * B, y = ((k / cols) | 0) * B;
        g.drawImage(im, x, y, B, B, x, y, B, B);
      }
      if (drawn < order.length) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}

// A sideways pan, for turning on the spot. dir is +1 for right, -1 for left.
function pan(im, dir, ms = 380) {
  if (!im) return Promise.resolve();
  const old = document.createElement("canvas");
  old.width = 576; old.height = 384;
  old.getContext("2d").drawImage(canvas, 0, 0);
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const x = Math.round(e * 576) * dir;
      g.drawImage(old, -x, 0);
      g.drawImage(im, 576 * dir - x, 0);
      if (p < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}

async function arrive(how, dir) {
  save();
  closeAll();
  mixTo(SPOTS[S.spot].mix);
  const im = await loadImg(val(view().img));
  if (how === "pan") await pan(im, dir);
  else if (how === "cut") { if (im) g.drawImage(im, 0, 0); }
  else await dissolve(im, how === "slow" ? 900 : 420);
  const say = val(view().say);
  if (say) caption(say);
  preloadAround();
}

async function go(spot, face, how) {
  if (busy) return;
  busy = true;
  S.spot = spot;
  if (face) S.face = face;
  if (!how) sfx.steps(SPOTS[spot].mix === "outside" || SPOTS[spot].mix === "porch");
  try { await arrive(how); } finally { busy = false; }
}

async function turn(dir) {
  if (busy || SPOTS[S.spot].fixed) return;
  busy = true;
  S.face = FACES[(FACES.indexOf(S.face) + dir + 4) % 4];
  sfx.turn();
  try { await arrive("pan", dir); } finally { busy = false; }
}

// Redraw the current view in place, e.g. when the bookcase swings open.
const redraw = (how = "slow") => arrive(how);

// ---------------------------------------------------------------------------
// Hotspots. Rotating spots always turn at the edges; everything else comes
// from the view. Rectangles are [x0, y0, x1, y1] in percent of the frame.

const EDGE = 7;
function hotAt(e) {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 100;
  const y = ((e.clientY - r.top) / r.height) * 100;
  if (!SPOTS[S.spot].fixed) {
    if (x < EDGE) return { c: "left", turn: -1 };
    if (x > 100 - EDGE) return { c: "right", turn: 1 };
  }
  return val(view().hot).find((h) => (!h.if || h.if()) && x >= h.r[0] && x <= h.r[2] && y >= h.r[1] && y <= h.r[3]);
}

const arrow = (pts) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><polygon points="${pts}" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>`;
const SVG = {
  fwd: [arrow("16,2 28,15 20,15 20,30 12,30 12,15 4,15"), 16, 2],
  back: [arrow("16,30 28,17 20,17 20,2 12,2 12,17 4,17"), 16, 30],
  left: [arrow("2,16 15,4 15,12 30,12 30,20 15,20 15,28"), 2, 16],
  right: [arrow("30,16 17,4 17,12 2,12 2,20 17,20 17,28"), 30, 16],
  hand: [`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M11 2h4v12h2v-3h3v3h2v-2h3v3h2v10l-3 6H12l-7-9 2-2 4 3z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>`, 13, 2],
  look: [`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="13" cy="13" r="9" fill="#fff" stroke="#000" stroke-width="2"/><circle cx="13" cy="13" r="4" fill="#000"/><path d="M20 20l9 9" stroke="#000" stroke-width="4"/><path d="M20 20l9 9" stroke="#fff" stroke-width="2"/></svg>`, 13, 13],
};
const CURSOR = {};
for (const [k, [svg, x, y]] of Object.entries(SVG)) {
  CURSOR[k] = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, pointer`;
}

canvas.addEventListener("mousemove", (e) => {
  const h = hotAt(e);
  canvas.style.cursor = h ? CURSOR[h.c || (h.go ? "fwd" : h.say ? "look" : "hand")] : "default";
});
canvas.addEventListener("click", (e) => {
  const h = hotAt(e);
  if (!h || busy) return;
  if (h.turn) turn(h.turn);
  else if (h.go) go(...h.go);
  else if (h.say) caption(val(h.say), 6000);
  if (h.act) ACTIONS[h.act]();
  if (h.sfx) sfx[h.sfx]();
});

// Up walks forward, down turns around, left and right turn.
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  if (e.key === "Escape") { closeAll(); return; }
  if (stage.querySelector(".closeup, .dialog") || document.querySelector(".modal-bg")) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); turn(-1); }
  if (e.key === "ArrowRight") { e.preventDefault(); turn(1); }
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    const want = e.key === "ArrowUp" ? "fwd" : "back";
    const h = val(view().hot).find((x) => x.go && (!x.if || x.if()) && (x.c || "fwd") === want);
    if (h) go(...h.go);
    else if (want === "back" && !SPOTS[S.spot].fixed) { turn(1); setTimeout(() => turn(1), 420); }
  }
});

let capTimer;
function caption(text, ms = 5500) {
  const el = document.getElementById("caption");
  el.textContent = text;
  el.style.opacity = 1;
  clearTimeout(capTimer);
  capTimer = setTimeout(() => (el.style.opacity = 0), ms);
}

// ---------------------------------------------------------------------------
// Windows over the view.

function closeAll() {
  stage.querySelectorAll(".closeup, .dialog").forEach((n) => n.remove());
}
function closeup(html, onClose, cls = "") {
  closeAll();
  const el = document.createElement("div");
  el.className = "closeup " + cls;
  el.innerHTML = html + `<button class="os9-button x">Close</button>`;
  const shut = () => { el.remove(); onClose && onClose(); };
  el.querySelector(".x").onclick = shut;
  el.addEventListener("click", (e) => { if (e.target === el) shut(); });
  stage.appendChild(el);
  return el;
}

// One line at a time; each option is [label, next].
function dialog(text, opts, who = "Lisa") {
  closeAll();
  const el = document.createElement("div");
  el.className = "dialog";
  el.innerHTML = `<div class="who">${who}</div><div class="text"></div><div class="opts"></div>`;
  stage.appendChild(el);
  const t = el.querySelector(".text"), o = el.querySelector(".opts");
  let i = 0;
  const typer = setInterval(() => {
    t.textContent = text.slice(0, ++i);
    if (i % 3 === 0) sfx.blip();
    if (i >= text.length) { clearInterval(typer); addOpts(); }
  }, 22);
  t.onclick = () => { if (i < text.length) { i = text.length; t.textContent = text; clearInterval(typer); addOpts(); } };
  function addOpts() {
    if (o.childElementCount) return;
    for (const [label, next] of opts) {
      const b = document.createElement("button");
      b.className = "os9-button";
      b.textContent = label;
      b.onclick = () => next();
      o.appendChild(b);
    }
  }
}

// ---------------------------------------------------------------------------
// What you're carrying. Items come from story.js.

function setInv() {
  const box = document.getElementById("inv");
  const have = ITEMS.filter((it) => it.has());
  box.innerHTML = "";
  for (const it of have) {
    const slot = document.createElement("button");
    slot.className = "inv-slot";
    slot.title = it.name;
    slot.innerHTML = `<div class="${it.icon}"></div>`;
    slot.onclick = it.use;
    box.appendChild(slot);
  }
  document.getElementById("inv-label").textContent = have.length ? have.map((i) => i.name).join(", ") : "Empty-handed";
}

// ---------------------------------------------------------------------------
// The floor plan, with a dot for you and an arrow for the way you face.

function openMap() {
  if (!S.map) { caption("You haven't found a map yet. Libraries usually keep one near the front door."); return; }
  const here = MAP.dots[S.spot] || MAP.dots[SPOTS[S.spot].mapAs];
  const upstairs = here && here.floor === "up";
  const rot = { n: 0, e: 90, s: 180, w: 270 }[S.face];
  const rooms = (floor) => MAP.rooms.filter((r) => r.floor === floor).map((r) => {
    const known = !r.hidden || r.hidden();
    return known ? `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="room${r.outside ? " out" : ""}"/>
      <text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + 0.35}" class="rl">${r.name}</text>` : "";
  }).join("");
  const dot = here ? `<g transform="translate(${here.x} ${here.y}) rotate(${rot})"><path d="M0,-1.1 L0.8,0.8 L0,0.4 L-0.8,0.8 Z" class="you"/></g>` : "";
  closeup(`<div class="mapcard">
    <div class="maptitle">RAINY CITY PUBLIC LIBRARY &middot; FLOOR DIRECTORY</div>
    <div class="maps">
      <div><div class="floor">GROUND FLOOR</div>
        <svg viewBox="${MAP.view}">${rooms("ground")}${upstairs ? "" : dot}<text x="28" y="19.5" class="n">N &uarr;</text></svg></div>
      <div><div class="floor">UPPER FLOOR</div>
        <svg viewBox="${MAP.view}">${rooms("up")}${upstairs ? dot : ""}</svg></div>
    </div>
    <div class="here">&#9650; You are here, facing ${{ n: "north", e: "east", s: "south", w: "west" }[S.face]}.</div>
  </div>`);
}

// ---------------------------------------------------------------------------
// Reader survey. Answers stay in this browser; Save as Text gives you a file.

const SURVEY_KEY = "rcpl-after-hours-survey";
function openSurvey() {
  const prev = JSON.parse(localStorage.getItem(SURVEY_KEY) || "{}");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const field = (x) => {
    let body = "";
    if (x.type === "radio" || x.type === "check") {
      const t = x.type === "radio" ? "radio" : "checkbox";
      body = x.opts.map((o) => {
        const on = x.type === "radio" ? prev[x.id] === o : (prev[x.id] || []).includes(o);
        return `<label><input type="${t}" name="${x.id}" value="${esc(o)}"${on ? " checked" : ""}> ${esc(o)}</label>`;
      }).join("");
    } else if (x.type === "scale") {
      body = `<div class="scale"><span>${x.lo}</span>` + [1, 2, 3, 4, 5].map((n) =>
        `<label><input type="radio" name="${x.id}" value="${n}"${prev[x.id] == n ? " checked" : ""}>${n}</label>`).join("") + `<span>${x.hi}</span></div>`;
    } else {
      body = `<textarea name="${x.id}">${esc(prev[x.id] || "")}</textarea>`;
    }
    return `<fieldset><legend>${esc(x.q)}</legend>${body}</fieldset>`;
  };
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="os9-window"><div class="os9-titlebar"><span class="os9-title-text">Reader Survey</span></div>
    <div class="os9-content"><form class="survey">
      <h2>Rainy City Public Library: Reader Survey</h2>
      <p class="intro">${SURVEY_INTRO}</p>
      ${SURVEY.map(field).join("")}
      <div class="actions"><span class="saved" id="saved"></span>
        <button type="button" class="os9-button" id="sv-cancel">Cancel</button>
        <button type="button" class="os9-button" id="sv-copy">Copy</button>
        <button type="button" class="os9-button" id="sv-text">Save as Text</button>
        <span class="default-ring"><button type="submit" class="os9-button">Leave at the Desk</button></span>
      </div></form></div></div>`;
  document.body.appendChild(bg);
  const form = bg.querySelector("form");
  const collect = () => {
    const out = {};
    for (const x of SURVEY) {
      if (x.type === "check") out[x.id] = [...form.querySelectorAll(`[name="${x.id}"]:checked`)].map((i) => i.value);
      else if (x.type === "text") out[x.id] = form.elements[x.id].value.trim();
      else out[x.id] = (form.querySelector(`[name="${x.id}"]:checked`) || {}).value || "";
    }
    localStorage.setItem(SURVEY_KEY, JSON.stringify(out));
    return out;
  };
  const asText = (a) => "Rainy City Public Library: Open Late. Reader survey\n" + new Date().toISOString().slice(0, 10) + "\n\n" +
    SURVEY.map((x) => `${x.q}\n  ${Array.isArray(a[x.id]) ? a[x.id].join(", ") || "(none)" : a[x.id] || "(no answer)"}`).join("\n\n") + "\n";
  const note = (t) => (bg.querySelector("#saved").textContent = t);
  bg.querySelector("#sv-cancel").onclick = () => bg.remove();
  bg.querySelector("#sv-copy").onclick = () => navigator.clipboard.writeText(asText(collect())).then(() => note("Copied."), () => note("Couldn't copy. Try Save as Text."));
  bg.querySelector("#sv-text").onclick = () => {
    const url = URL.createObjectURL(new Blob([asText(collect())], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "library-survey.txt" });
    a.click(); URL.revokeObjectURL(url); note("Saved.");
  };
  form.onsubmit = (e) => { e.preventDefault(); collect(); sfx.stamp(1); note("Stamped and filed. Thank you."); setTimeout(() => bg.remove(), 1400); };
}

// ---------------------------------------------------------------------------
// Start: draw where you left off, then wait for a click so the browser allows
// sound.

function boot() {
  document.getElementById("btn-sound").onclick = (e) => { setSound(!A.on); e.target.textContent = A.on ? "Sound: On" : "Sound: Off"; };
  document.getElementById("btn-map").onclick = openMap;
  document.getElementById("btn-survey").onclick = openSurvey;
  document.getElementById("btn-restart").onclick = () => {
    S = Object.assign({}, FRESH); save(); setInv(); stopMusic(); go("plaza", "n", "slow");
  };
  if (!VIEWS[viewKey()]) Object.assign(S, FRESH);
  if (SPOTS[S.spot].fixed && SPOTS[S.spot].leave) [S.spot, S.face] = SPOTS[S.spot].leave;
  loadImg(val(view().img)).then((im) => im && g.drawImage(im, 0, 0));
  setInv();
  mixTo(SPOTS[S.spot].mix);
  document.getElementById("title").onclick = (e) => {
    e.currentTarget.remove();
    audioStart();
    caption(val(view().say) || "");
    preloadAround();
  };
}
