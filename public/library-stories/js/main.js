// Start-up, input, save/load screens, dialogs, puzzle view, and HUD.

import { RW, RH, initTextures, initMaterials, makeRenderer, repaint } from "./gfx.js";
import { G, DT, MAXHP, MAXMANA, CLOAK_CD, REW_CD, initGame, newGame, continueGame, loadSave, loadLevel, tick, frame, solved, canRewind, saveToSlot, applySaveState, captureSaveState, canManualSave } from "./game.js";
import { listSlots, deleteSlot, writeSlot, encodeSaveCode, decodeSaveCode, exportJsonFile, importJsonFile, formatPlayTime } from "./save.js";
import { audioStart, sfx, setMuted, isMuted, setMood } from "./audio.js";
import { PUZZLES, openPuzzle, puzzleClick, puzzleKey } from "./puzzles.js";
import { LEVELS, SPELLS } from "./world.js";
import { tr, fmt, setLang, savedLang } from "./i18n.js";
import { startIntro, stepIntro, advanceIntro, finishIntro, seekIntro } from "./intro.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage"), pz = $("pz");
const STORY = [
  "Rainy City Public Library, after closing. It is raining, the way it has been since the first day.",
  "The Followers of Baal came back tonight, and this time they brought what they pray to.\n\nThey took the three things Lisa was sworn to keep: the charm of the apocrypha, the book of magic spells and the cloak of darkness.",
  "Lisa got one hex off before they reached the vault. Every way out of the building is sealed. Nothing leaves, and that includes her.",
  "Her puzzles are still where she hid them, but something has been at them, and her white Monsters are locked up behind them.\n\nShe has a library book and good shoes. That will have to do.",
];

const LEVEL_NAMES = ["The Main Library", "The Burnt Wing", "The Drowned Wing", "The Overgrown Archive", "The Roof"];

let state = "title", prevSaveReturn = "title", storyAt = 0, renderer = null, acc = 0, last = 0;

// ---------------------------------------------------------------- input

const KEY = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyZ: "jump", KeyX: "atk", KeyJ: "atk", KeyC: "cast", KeyK: "cast",
  ShiftLeft: "dash", ShiftRight: "dash", KeyL: "dash", KeyV: "cloak", KeyI: "cloak", KeyR: "rew", KeyU: "rew",
  KeyF: "use", Enter: "use", KeyQ: "camL", KeyE: "camR",
};
const HELD = { left: 1, right: 1, up: 1, down: 1, jump: 1, camL: 1, camR: 1 };
const I = { left: false, right: false, up: false, down: false, camL: false, camR: false, mx: 0, mz: 0, jump: false, jumpP: false, atkP: false, castP: false, dashP: false, cloakP: false, rewP: false, useP: false };
function press(k) { if (HELD[k]) I[k] = true; if (k + "P" in I) I[k + "P"] = true; }
function release(k) { if (HELD[k]) I[k] = false; }
function clearEdges() { I.jumpP = I.atkP = I.castP = I.dashP = I.cloakP = I.rewP = I.useP = false; }
function clearAll() { I.left = I.right = I.up = I.down = I.camL = I.camR = I.jump = false; clearEdges(); }

function show(id, on) { $(id).hidden = !on; }
function setState(s) {
  state = s;
  show("lang", s === "lang"); show("title", s === "title"); show("story", s === "story"); show("cine", s === "intro");
  show("pause", s === "pause"); show("saves", s === "saves"); show("end", s === "end");
  show("dialog", s === "dialog"); show("pz", s === "puzzle"); show("pzbar", s === "puzzle");
  show("hud", s === "play" || s === "dialog" || s === "pause");
  show("touch", touch && s === "play");
  if (s !== "play" && document.pointerLockElement) document.exitPointerLock();
  clearAll();
}

function begin(fresh) {
  audioStart();
  const s = loadSave();
  if (fresh || !s) {
    setState("intro");
    startIntro(() => setState("play"));
  } else { continueGame(s); setState("play"); }
}
function storyNext() {
  if (++storyAt < STORY.length) { $("story-p").textContent = tr(STORY[storyAt]); sfx("click"); }
  else { newGame(); setState("play"); }
}
function chooseLang(l) {
  setLang(l); repaint();
  hud.hint = hud.prompt = null; hud.sp = "";
  toTitle();
}
function toTitle() { show("b-cont", !!loadSave()); setState("title"); }

// ---------------------------------------------------------------- saves UI

function slotLabel(slot) {
  return slot === "auto" ? tr("Autosave") : fmt("Slot {0}", slot);
}

function saveMsg(text) { $("save-msg").textContent = tr(text); }

function openSaves(from) {
  prevSaveReturn = from;
  $("save-code-box").hidden = true;
  $("save-msg").textContent = "";
  renderSlots();
  setState("saves");
}

function renderSlots() {
  const wrap = $("save-slots");
  wrap.textContent = "";
  const inGame = prevSaveReturn === "pause" && canManualSave();
  for (const { slot, data } of listSlots()) {
    const row = document.createElement("div"); row.className = "slot";
    const info = document.createElement("div"); info.className = "info";
    const nm = document.createElement("span"); nm.className = "sname"; nm.textContent = slotLabel(slot);
    const meta = document.createElement("span"); meta.className = "smeta";
    if (data) {
      const place = tr(LEVEL_NAMES[data.level] || LEVEL_NAMES[0]);
      const t = formatPlayTime(data.stats && data.stats.playSec);
      const items = [data.has.book && "B", data.has.charm && "C", data.has.cloak && "K"].filter(Boolean).length;
      meta.textContent = `${place} · ${t} · ❖${data.treasure || 0} · ${items}/3`;
    } else {
      meta.textContent = tr("Empty");
    }
    info.append(nm, meta);
    const acts = document.createElement("div"); acts.className = "sacts";
    if (inGame) {
      const bs = document.createElement("button"); bs.textContent = tr("Save");
      bs.onclick = () => {
        const res = saveToSlot(slot);
        saveMsg(res.ok ? "Saved." : res.error);
        renderSlots();
      };
      acts.append(bs);
    }
    if (data) {
      const bl = document.createElement("button"); bl.textContent = tr("Load");
      bl.onclick = () => {
        audioStart();
        applySaveState(data);
        setState("play");
        toast("Save loaded.");
      };
      const bd = document.createElement("button"); bd.textContent = "×";
      bd.title = tr("Delete");
      bd.onclick = () => { deleteSlot(slot); saveMsg("Slot cleared."); renderSlots(); };
      acts.append(bl, bd);
    }
    row.append(info, acts);
    wrap.append(row);
  }
}

function activeSaveData() {
  if (prevSaveReturn === "pause" && canManualSave()) return captureSaveState();
  return loadSave();
}

$("b-saves-title").onclick = () => openSaves("title");
$("b-saves-pause").onclick = () => openSaves("pause");
$("b-saves-back").onclick = () => { if (prevSaveReturn === "title") toTitle(); else setState("pause"); };
$("b-qsave").onclick = () => {
  const res = saveToSlot("auto");
  setState("play");
  toast(res.ok ? "Progress saved." : res.error);
};
$("b-exp-json").onclick = () => {
  const d = activeSaveData();
  if (!d) { saveMsg("No save to export yet."); return; }
  exportJsonFile(d);
  saveMsg("Save file downloaded.");
};
$("b-imp-json").onclick = () => { $("save-file-in").value = ""; $("save-file-in").click(); };
$("save-file-in").onchange = async (ev) => {
  const res = await importJsonFile(ev.target.files && ev.target.files[0]);
  if (!res.ok) { saveMsg(res.error); return; }
  writeSlot("auto", res.data);
  audioStart();
  applySaveState(res.data);
  setState("play");
  toast("Save imported.");
};
$("b-exp-code").onclick = async () => {
  const d = activeSaveData();
  if (!d) { saveMsg("No save to export yet."); return; }
  const code = encodeSaveCode(d);
  $("save-code-in").value = code;
  $("save-code-box").hidden = false;
  $("save-code-in").select();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(code);
      saveMsg("Save code copied to clipboard.");
      return;
    }
  } catch (e) { /* fallback to visible selected input */ }
  saveMsg("Copy the code below.");
};
$("b-imp-code").onclick = () => {
  $("save-code-in").value = "";
  $("save-code-box").hidden = false;
  $("save-code-in").focus();
  saveMsg("Paste a save code and click Load code.");
};
$("b-code-apply").onclick = () => {
  const res = decodeSaveCode($("save-code-in").value);
  if (!res.ok) { saveMsg(res.error); return; }
  writeSlot("auto", res.data);
  audioStart();
  applySaveState(res.data);
  setState("play");
  toast("Save imported.");
};

// ---------------------------------------------------------------- key & pointer handlers

addEventListener("keydown", (ev) => {
  const c = ev.code;
  if (ev.target && ev.target.tagName === "INPUT") {
    if (c === "Escape") $("b-saves-back").click();
    return;
  }
  if (c === "Space" || c.startsWith("Arrow")) ev.preventDefault();
  if (ev.repeat) return;
  if (c === "KeyM") { setMuted(!isMuted()); return; }
  if (state === "play") {
    if (c === "Escape" || c === "KeyP") setState("pause");
    else if (KEY[c]) press(KEY[c]);
  } else if (state === "lang") { if (c === "Digit1" || c === "KeyE") chooseLang("en"); else if (c === "Digit2" || c === "KeyR") chooseLang("ru"); }
  else if (state === "title") { if (c === "Enter" || c === "Space") begin(false); else if (c === "KeyN") begin(true); }
  else if (state === "intro") { if (c === "Escape" || c === "Enter") finishIntro(); else if (c === "Space") advanceIntro(); }
  else if (state === "story") { if (c === "Enter" || c === "Space") storyNext(); }
  else if (state === "dialog") { if (c === "Enter" || c === "Space" || c === "KeyF" || c === "Escape" || c === "KeyX") setState("play"); }
  else if (state === "puzzle") puzzleKey(c);
  else if (state === "pause") { if (c === "Escape" || c === "KeyP" || c === "Enter") setState("play"); }
  else if (state === "saves") { if (c === "Escape") $("b-saves-back").click(); }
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
$("cine").onclick = () => state === "intro" && advanceIntro();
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

// Keep HUD/UI layout on the 384x216 (48em x 27em) coordinate grid while the 3D WebGL canvas renders at crisp 640x360.
function fit() {
  const s = Math.min(innerWidth / 384, innerHeight / 216);
  stage.style.fontSize = s * 8 + "px";
}
addEventListener("resize", fit);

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
  const b = G.boss && !G.boss.dead ? Math.ceil(G.boss.hp / 75 * 100) : -1;
  if (b !== hud.boss) { hud.boss = b; $("boss").hidden = b < 0; $("boss").firstElementChild.style.width = Math.max(0, b) + "%"; }
  const rew = !!G.rew;
  if (rew !== hud.rew) { hud.rew = rew; $("rew").className = rew ? "on" : ""; }
  const dead = L.dead && !rew && canRewind();
  if (dead !== hud.dead) { hud.dead = dead; $("dead").hidden = !dead; }
}

// ---------------------------------------------------------------- loop

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  if (state === "intro") {
    const info = stepIntro(dt);
    if (info) {
      $("cine-sub").textContent = info.sub;
      $("cine-fade").style.opacity = info.fade.toFixed(2);
      $("cine-top").style.transform = `scaleY(${info.bars.toFixed(3)})`;
      $("cine-bot").style.transform = `scaleY(${info.bars.toFixed(3)})`;
    }
    renderer.render(G.scene, G.cam);
    return;
  }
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
    $("b-cont").hidden = true;
    $("b-saves-title").hidden = true;
    $("b-lang").hidden = true;
    $("title").hidden = false;
    return;
  }
  const q = new URLSearchParams(location.search), lg = q.get("lang") || savedLang();
  if (lg) chooseLang(lg); else setState("lang");
  if (q.has("lvl")) {
    if (!lg) setLang("en");
    if (q.has("all")) { G.has.book = G.has.charm = G.has.cloak = true; for (const k of ["has_book", "has_charm", "has_cloak"]) G.flags.add(k); }
    G.god = q.has("god");
    loadLevel(Math.max(0, Math.min(LEVELS.length - 1, +q.get("lvl"))), -1, false);
    setState("play");
  }
  window.hex = {
    G, I, press, release, tick, puzzleClick, state: () => state,
    save: { saveToSlot, captureSaveState, applySaveState, encodeSaveCode, decodeSaveCode, listSlots, deleteSlot },
    intro: { start: () => { setState("intro"); startIntro(() => setState("play")); }, seek: seekIntro, finish: finishIntro },
  };
  requestAnimationFrame((t) => { last = t; loop(t); });
}
boot();
