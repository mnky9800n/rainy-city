// Start-up, input and the screens around the game: title, story, pause,
// dialogs, the puzzle view and the HUD.

import { RW, RH, initTextures, initMaterials, makeRenderer } from "./gfx.js";
import { G, DT, MAXHP, MAXMANA, CLOAK_CD, REW_CD, initGame, newGame, continueGame, loadSave, loadLevel, tick, frame, solved, canRewind } from "./game.js";
import { audioStart, sfx, setMuted, isMuted, setMood } from "./audio.js";
import { PUZZLES, openPuzzle, puzzleClick, puzzleKey } from "./puzzles.js";
import { LEVELS, SPELLS } from "./world.js";
import { tr, fmt, setLang, savedLang } from "./i18n.js";
import { repaint } from "./gfx.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage"), pz = $("pz");
const STORY = [
  "Rainy City Public Library, after closing. It is raining, the way it has been since the first day.",
  "The Followers of Baal came back tonight, and this time they brought what they pray to.\n\nThey took the three things Lisa was sworn to keep: the charm of the apocrypha, the book of magic spells and the cloak of darkness.",
  "Lisa got one hex off before they reached the vault. Every way out of the building is sealed. Nothing leaves, and that includes her.",
  "Her puzzles are still where she hid them, but something has been at them, and her white Monsters are locked up behind them.\n\nShe has a library book and good shoes. That will have to do.",
];

let state = "title", storyAt = 0, renderer = null, acc = 0, last = 0;

// ---------------------------------------------------------------- input

const KEY = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyZ: "jump", KeyX: "atk", KeyJ: "atk", KeyC: "cast", KeyK: "cast",
  ShiftLeft: "dash", ShiftRight: "dash", KeyL: "dash", KeyV: "cloak", KeyI: "cloak", KeyR: "rew", KeyU: "rew",
  KeyF: "use", Enter: "use", KeyQ: "camL", KeyE: "camR",
};
const HELD = { left: 1, right: 1, up: 1, down: 1, jump: 1, camL: 1, camR: 1 };
// mx and mz are the stick the game reads: right and forward, as the camera sees them.
const I = { left: false, right: false, up: false, down: false, camL: false, camR: false, mx: 0, mz: 0, jump: false, jumpP: false, atkP: false, castP: false, dashP: false, cloakP: false, rewP: false, useP: false };
function press(k) { if (HELD[k]) I[k] = true; if (k + "P" in I) I[k + "P"] = true; }
function release(k) { if (HELD[k]) I[k] = false; }
function clearEdges() { I.jumpP = I.atkP = I.castP = I.dashP = I.cloakP = I.rewP = I.useP = false; }
function clearAll() { I.left = I.right = I.up = I.down = I.camL = I.camR = I.jump = false; clearEdges(); }

function show(id, on) { $(id).hidden = !on; }
function setState(s) {
  state = s;
  show("lang", s === "lang"); show("title", s === "title"); show("story", s === "story"); show("pause", s === "pause"); show("end", s === "end");
  show("dialog", s === "dialog"); show("pz", s === "puzzle"); show("pzbar", s === "puzzle");
  show("hud", s === "play" || s === "dialog" || s === "pause");
  show("touch", touch && s === "play");
  if (s !== "play" && document.pointerLockElement) document.exitPointerLock();
  clearAll();
}

function begin(fresh) {
  audioStart();
  const s = loadSave();
  if (fresh || !s) { storyAt = 0; $("story-p").textContent = tr(STORY[0]); setState("story"); }
  else { continueGame(s); setState("play"); }
}
function storyNext() {
  if (++storyAt < STORY.length) { $("story-p").textContent = tr(STORY[storyAt]); sfx("click"); }
  else { newGame(); setState("play"); }
}
// The language is asked for once, before anything else, and can be changed from the title.
function chooseLang(l) {
  setLang(l); repaint();
  hud.hint = hud.prompt = null; hud.sp = "";
  toTitle();
}
function toTitle() { show("b-cont", !!loadSave()); setState("title"); }

addEventListener("keydown", (ev) => {
  const c = ev.code;
  if (c === "Space" || c.startsWith("Arrow")) ev.preventDefault();
  if (ev.repeat) return;
  if (c === "KeyM") { setMuted(!isMuted()); return; }
  if (state === "play") {
    if (c === "Escape" || c === "KeyP") setState("pause");
    else if (KEY[c]) press(KEY[c]);
  } else if (state === "lang") { if (c === "Digit1" || c === "KeyE") chooseLang("en"); else if (c === "Digit2" || c === "KeyR") chooseLang("ru"); }
  else if (state === "title") { if (c === "Enter" || c === "Space") begin(false); else if (c === "KeyN") begin(true); }
  else if (state === "story") { if (c === "Enter" || c === "Space") storyNext(); }
  else if (state === "dialog") { if (c === "Enter" || c === "Space" || c === "KeyF" || c === "Escape" || c === "KeyX") setState("play"); }
  else if (state === "puzzle") puzzleKey(c);
  else if (state === "pause") { if (c === "Escape" || c === "KeyP" || c === "Enter") setState("play"); }
  else if (state === "end") { if (c === "Enter") toTitle(); }
});
addEventListener("keyup", (ev) => { if (KEY[ev.code]) release(KEY[ev.code]); });
addEventListener("blur", () => { clearAll(); if (state === "play") setState("pause"); });

$("b-new").onclick = () => begin(true);
$("b-en").onclick = () => chooseLang("en"); $("b-ru").onclick = () => chooseLang("ru"); $("b-lang").onclick = () => setState("lang");
$("b-cont").onclick = () => begin(false);
$("b-resume").onclick = () => setState("play");
$("b-quit").onclick = $("b-again").onclick = toTitle;
$("dialog").onclick = () => state === "dialog" && setState("play");
$("story").onclick = () => state === "story" && storyNext();
pz.addEventListener("pointerdown", (ev) => {
  const r = pz.getBoundingClientRect();
  puzzleClick((ev.clientX - r.left) / r.width * 384, (ev.clientY - r.top) / r.height * 216);
});

const touch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
for (const b of document.querySelectorAll("#touch b")) {
  const k = b.dataset.k;
  b.addEventListener("pointerdown", (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); press(k); });
  for (const up of ["pointerup", "pointercancel"]) b.addEventListener(up, () => release(k));
}

function fit() {
  const s = Math.min(innerWidth / RW, innerHeight / RH);
  stage.style.fontSize = (s >= 2 ? Math.floor(s) : s) * 8 + "px";
}
addEventListener("resize", fit);

// Looking around. With a mouse, clicking the picture captures the pointer and
// moving it aims the camera, as in any modern third-person game; Escape lets
// go and pauses. With a finger, dragging across the picture does the same.
const aim = (dx, dy) => { G.cyaw -= dx * 0.0026; G.cpitch += dy * 0.002; G.camHold = 1.2; };
let dragId = -1, dragX = 0, dragY = 0;
stage.addEventListener("pointerdown", (ev) => {
  if (state !== "play" || ev.target.id !== "gl") return;
  if (ev.pointerType === "mouse") { if (stage.requestPointerLock) stage.requestPointerLock(); return; }
  dragId = ev.pointerId; dragX = ev.clientX; dragY = ev.clientY;
});
addEventListener("pointermove", (ev) => {
  if (state !== "play") return;
  if (document.pointerLockElement === stage) aim(ev.movementX, ev.movementY);
  else if (ev.pointerId === dragId) { aim((ev.clientX - dragX) * 2.2, (ev.clientY - dragY) * 2.2); dragX = ev.clientX; dragY = ev.clientY; }
});
for (const up of ["pointerup", "pointercancel"]) addEventListener(up, (ev) => { if (ev.pointerId === dragId) dragId = -1; });
document.addEventListener("pointerlockchange", () => { if (document.pointerLockElement !== stage && state === "play" && !touch) setState("pause"); });

// ---------------------------------------------------------------- game hooks

function toast(text) { const t = $("toast"); t.textContent = tr(text); t.classList.remove("go"); void t.offsetWidth; t.classList.add("go"); }

G.ui = {
  dialog(text) { $("dialog").firstElementChild.textContent = tr(text); setState("dialog"); },
  toast,
  puzzle(id) {
    const p = PUZZLES[id];
    $("pzbar").querySelector("h2").textContent = tr(p.title);
    $("pzbar").querySelector("p").textContent = tr(p.intro);
    setState("puzzle");
    openPuzzle(id, pz, (ok) => { setState("play"); if (ok) { solved(id); toast(p.done); } });
  },
  level(name, i) {
    const l = $("lvl"); l.textContent = tr(name); l.classList.remove("go"); void l.offsetWidth; l.classList.add("go");
    setMood(i === LEVELS.length - 1 ? 1 : 0);
  },
  ending() {
    $("end-p").textContent = G.treasure ? fmt("Gilt bookmarks recovered: {0}.", G.treasure) : "";
    setTimeout(() => setState("end"), 1200);
  },
};

// ---------------------------------------------------------------- HUD

const hud = { hp: -1, mp: -2, tr: -1, hint: null, prompt: null, boss: -2, rew: null, dead: null, items: "", sp: "" };
function pips(id, n) { const el = $(id); for (let i = 0; i < n; i++) el.appendChild(document.createElement("i")); }
function setPips(id, v) { const k = $(id).children; for (let i = 0; i < k.length; i++) k[i].className = i < v ? "on" : ""; }

function drawHud() {
  const L = G.lisa, has = G.has;
  if (L.hp !== hud.hp) setPips("hp", hud.hp = L.hp);
  const mp = has.book ? Math.floor(L.mana) : -1;
  if (mp !== hud.mp) { hud.mp = mp; $("mp").hidden = mp < 0; setPips("mp", mp); }
  const cd = (v, max) => Math.ceil(Math.max(0, v) / max * 8);
  const items = `${+has.book}${+has.charm}${+has.cloak}${cd(L.rewCd, REW_CD)}${cd(L.cloakCd, CLOAK_CD)}${L.cloakT > 0 ? 1 : 0}`;
  if (items !== hud.items) {
    hud.items = items;
    $("i-book").hidden = !has.book; $("i-charm").hidden = !has.charm; $("i-cloak").hidden = !has.cloak;
    $("i-charm").lastElementChild.style.height = cd(L.rewCd, REW_CD) * 12.5 + "%";
    $("i-cloak").lastElementChild.style.height = cd(L.cloakCd, CLOAK_CD) * 12.5 + "%";
    $("i-cloak").className = L.cloakT > 0 ? "live" : "";
  }
  const sp = L.charges > 0 ? L.spell + L.charges : "";
  if (sp !== hud.sp) {
    hud.sp = sp;
    const el = $("sp"), d = SPELLS[L.spell];
    el.hidden = !sp;
    if (sp) { el.textContent = `C  ${tr(d.name)}  ${"\u25AE".repeat(L.charges)}`; el.style.color = `rgb(${d.col.map((v) => Math.round(v * 255)).join(",")})`; }
  }
  if (G.treasure !== hud.tr) { hud.tr = G.treasure; $("tr").textContent = G.treasure ? "❖ " + G.treasure : ""; }
  if (G.hint !== hud.hint) $("hint").textContent = tr(hud.hint = G.hint);
  const pr = G.prompt ? "F: " + tr(G.prompt) : "";
  if (pr !== hud.prompt) $("prompt").textContent = hud.prompt = pr;
  const b = G.boss && !G.boss.dead ? Math.ceil(G.boss.hp / 70 * 100) : -1;
  if (b !== hud.boss) { hud.boss = b; $("boss").hidden = b < 0; $("boss").firstElementChild.style.width = Math.max(0, b) + "%"; }
  const rew = !!G.rew;
  if (rew !== hud.rew) { hud.rew = rew; $("rew").className = rew ? "on" : ""; }
  const dead = L.dead && !rew && canRewind();
  if (dead !== hud.dead) { hud.dead = dead; $("dead").hidden = !dead; }
}

// ---------------------------------------------------------------- loop

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === "title" || state === "story" || !G.lisa) return;
  if (state === "play") {
    I.mx = (I.right ? 1 : 0) - (I.left ? 1 : 0); I.mz = (I.up ? 1 : 0) - (I.down ? 1 : 0);
    if (I.camL || I.camR) { G.cyaw += ((I.camL ? 1 : 0) - (I.camR ? 1 : 0)) * 2.4 * dt; G.camHold = 1; }
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 5 && state === "play") { tick(I); clearEdges(); acc -= DT; n++; }
    if (n === 5) acc = 0;
  }
  if (state === "puzzle") return;
  frame(state === "play" ? dt : 0);
  renderer.render(G.scene, G.cam);
  drawHud();
}

function boot() {
  fit();
  pips("hp", MAXHP); pips("mp", MAXMANA);
  try {
    initMaterials(); initTextures();
    renderer = makeRenderer($("gl"));
    initGame();
  } catch (err) {
    console.error(err);
    $("title").querySelector("p").textContent = tr("This needs WebGL, and your browser would not start it.");
    $("b-new").hidden = true;
    return;
  }
  const q = new URLSearchParams(location.search), lg = q.get("lang") || savedLang();
  if (lg) chooseLang(lg); else setState("lang");
  // Test hooks: ?lang=ru sets the language, ?lvl=2 starts on that floor, ?all=1 hands over the three items, ?god=1 stops damage.
  if (q.has("lvl")) {
    if (!lg) setLang("en");
    if (q.has("all")) { G.has.book = G.has.charm = G.has.cloak = true; for (const k of ["has_book", "has_charm", "has_cloak"]) G.flags.add(k); }
    G.god = q.has("god");
    loadLevel(Math.max(0, Math.min(LEVELS.length - 1, +q.get("lvl"))));
    setState("play");
  }
  window.hex = { G, I, press, release, tick, puzzleClick, state: () => state };
  requestAnimationFrame((t) => { last = t; loop(t); });
}
boot();
