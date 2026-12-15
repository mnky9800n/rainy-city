// Zero-backend client-side save system for rainy-city.com.
// Stores an autosave plus 3 manual slots in localStorage, migrates legacy v1
// saves seamlessly, and supports full .json file export/import as well as
// compact copy-paste save codes ("RCLS2:...") so players can back up or move
// progress across devices without a server.

import { LEVELS, SPELLS } from "./world.js";

const LEGACY_KEY = "library-stories-save-1";
export const SLOTS = ["auto", "1", "2", "3"];
const slotKey = (slot) => `library-stories-save-v2-${slot}`;
const CODE_PREFIX = "RCLS2:";

const num = (v, lo, hi, fb) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fb);
const strArr = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === "string" && x.length < 64))] : []);

export function migrate(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.v === 2) return raw;
  // Legacy v1 format: { li, from, flags, has, treasure }
  if (typeof raw.li === "number" || Array.isArray(raw.flags)) {
    return {
      v: 2,
      savedAt: Date.now(),
      level: raw.li || 0,
      from: raw.from === undefined ? -1 : raw.from,
      player: null,
      cp: null,
      has: { book: !!(raw.has && raw.has.book), charm: !!(raw.has && raw.has.charm), cloak: !!(raw.has && raw.has.cloak) },
      flags: strArr(raw.flags),
      treasure: num(raw.treasure, 0, 999, 0),
      levels: {},
      stats: { playSec: 0, kills: 0, secrets: strArr(raw.flags).filter((f) => f.startsWith("sec_")).length },
    };
  }
  return null;
}

export function validate(raw) {
  const d = migrate(raw);
  if (!d || d.v !== 2) return null;
  const maxLvl = LEVELS.length - 1;
  const level = Math.floor(num(d.level, 0, maxLvl, 0));
  const from = d.from === -1 ? -1 : Math.floor(num(d.from, -1, maxLvl, -1));
  let player = null;
  if (d.player && typeof d.player === "object") {
    const p = d.player;
    if (Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) {
      const sp = typeof p.spell === "string" && SPELLS[p.spell] ? p.spell : "";
      player = {
        x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3),
        dir: num(p.dir, -10, 10, Math.PI / 2),
        hp: Math.floor(num(p.hp, 1, 8, 8)),
        mana: +num(p.mana, 0, 8, 8).toFixed(2),
        spell: sp,
        charges: sp ? Math.floor(num(p.charges, 0, 9, 0)) : 0,
      };
    }
  }
  let cp = null;
  if (d.cp && typeof d.cp === "object" && Number.isFinite(d.cp.x) && Number.isFinite(d.cp.y) && Number.isFinite(d.cp.z)) {
    cp = { x: +d.cp.x.toFixed(3), y: +d.cp.y.toFixed(3), z: +d.cp.z.toFixed(3), dir: num(d.cp.dir, -10, 10, Math.PI / 2) };
  }
  const levels = {};
  if (d.levels && typeof d.levels === "object") {
    for (const k of Object.keys(d.levels)) {
      const li = Number(k);
      if (!Number.isInteger(li) || li < 0 || li > maxLvl) continue;
      const b = d.levels[k];
      if (!b || typeof b !== "object") continue;
      const dead = strArr(b.d), taken = strArr(b.t);
      if (dead.length || taken.length) levels[li] = { d: dead, t: taken };
    }
  }
  const flags = strArr(d.flags);
  const has = {
    book: !!(d.has && d.has.book) || flags.includes("has_book"),
    charm: !!(d.has && d.has.charm) || flags.includes("has_charm"),
    cloak: !!(d.has && d.has.cloak) || flags.includes("has_cloak"),
  };
  const st = d.stats && typeof d.stats === "object" ? d.stats : {};
  return {
    v: 2,
    savedAt: num(d.savedAt, 0, 1e15, Date.now()),
    level, from, player, cp, has, flags,
    treasure: Math.floor(num(d.treasure, 0, 999, 0)),
    levels,
    stats: {
      playSec: Math.floor(num(st.playSec, 0, 1e7, 0)),
      kills: Math.floor(num(st.kills, 0, 1e5, 0)),
      secrets: flags.filter((f) => f.startsWith("sec_")).length,
    },
  };
}

export function writeSlot(slot, data) {
  const clean = validate(data);
  if (!clean) return { ok: false, error: "Invalid save data." };
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify(clean));
    return { ok: true, data: clean };
  } catch (e) {
    return { ok: false, error: "Browser storage is unavailable." };
  }
}

export function readSlot(slot) {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (raw) return validate(JSON.parse(raw));
    if (slot === "auto") {
      const leg = localStorage.getItem(LEGACY_KEY);
      if (leg) return validate(JSON.parse(leg));
    }
  } catch (e) { /* private mode or corrupt entry */ }
  return null;
}

export function deleteSlot(slot) {
  try {
    localStorage.removeItem(slotKey(slot));
    if (slot === "auto") localStorage.removeItem(LEGACY_KEY);
    return true;
  } catch (e) { return false; }
}

export function listSlots() {
  return SLOTS.map((slot) => ({ slot, data: readSlot(slot) }));
}

export function latestSave() {
  let best = null;
  for (const { data } of listSlots()) {
    if (data && (!best || data.savedAt > best.savedAt)) best = data;
  }
  return best;
}

export function encodeSaveCode(data) {
  const clean = validate(data);
  if (!clean) return "";
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return CODE_PREFIX + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSaveCode(text) {
  if (typeof text !== "string") return { ok: false, error: "Empty save code." };
  const s = text.trim().replace(/\s+/g, "");
  try {
    let jsonStr = s;
    if (s.startsWith(CODE_PREFIX)) {
      const b64 = s.slice(CODE_PREFIX.length).replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64 + "===".slice((b64.length + 3) % 4);
      const bin = atob(pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      jsonStr = new TextDecoder().decode(bytes);
    }
    const data = validate(JSON.parse(jsonStr));
    if (!data) return { ok: false, error: "Unrecognized save format." };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: "Could not read that save code." };
  }
}

export function exportJsonFile(data) {
  const clean = validate(data);
  if (!clean) return false;
  const d = new Date(clean.savedAt || Date.now());
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `library-stories-save-${stamp}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function importJsonFile(file) {
  if (!file) return { ok: false, error: "No file selected." };
  try {
    return decodeSaveCode(await file.text());
  } catch (e) {
    return { ok: false, error: "Could not read that file." };
  }
}

export function formatPlayTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60), h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
