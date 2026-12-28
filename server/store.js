/* Saved data that outlives a match or a restart: player accounts (name + password, coins and
   what they own) and who owns which house-and-land plot. Kept as JSON in DATA_DIR
   (default ./data); mount that folder as a Docker volume so it survives redeploys. */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const SK = require("../shared/map.js"); require("../shared/home.js");

const DIR = process.env.DATA_DIR || path.join(__dirname, "..", "data");
const FILE = path.join(DIR, "kalimuttam.json");
let db = { users: {}, plots: {} };
try { fs.mkdirSync(DIR, { recursive: true }); } catch { /* read-only: keep in memory */ }
try { const raw = JSON.parse(fs.readFileSync(FILE, "utf8")); db = { users: raw.users || {}, plots: raw.plots || {} }; } catch { /* first run */ }

let saveT = null;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { fs.writeFileSync(FILE + ".tmp", JSON.stringify(db)); fs.renameSync(FILE + ".tmp", FILE); } catch (e) { console.error("save failed:", e.message); }
  }, 400);
}
const key = (name) => String(name || "").trim().toLowerCase();
const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f<>&"'`]/g, "").trim().slice(0, 14);
const hashPass = (pass, salt) => crypto.scryptSync(String(pass), salt, 32).toString("hex");
const newToken = () => crypto.randomBytes(24).toString("hex");

// what a client may keep in its profile (coins and owned things); anything else is dropped
function cleanProfile(p) {
  const out = {};
  const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.length < 24).slice(0, 80) : undefined);
  if (Number.isFinite(+p.wallet)) out.wallet = Math.max(0, Math.min(10000000, Math.floor(+p.wallet)));
  for (const k of ["owned-w", "owned-o", "owned-x"]) { const a = arr(p[k]); if (a) out[k] = a; }
  for (const k of ["eq-o", "eq-w", "eq-x", "oc"]) if (typeof p[k] === "string" && p[k].length < 120) out[k] = p[k];
  if (Number.isFinite(+p.story)) out.story = Math.max(0, Math.min(99, Math.floor(+p.story)));
  // screen layouts: a few numbers for each button
  for (const k of ["hud-ph", "hud-pc"]) if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) { const o = {}; for (const id of Object.keys(p[k]).slice(0, 40)) { const c = p[k][id]; if (!/^[a-z]{2,10}$/.test(id) || !c || typeof c !== "object") continue; const n = (v, d, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d); o[id] = { x: n(c.x, 0, -1, 1), y: n(c.y, 0, -1, 1), s: n(c.s, 1, 0.5, 2), o: n(c.o, 1, 0.2, 1), h: c.h ? 1 : 0 }; } out[k] = o; }
  return out;
}
function publicUser(u) { return { name: u.name, profile: u.profile || {}, home: Object.keys(db.plots).find((id) => db.plots[id].owner === key(u.name)) || null }; }

function register(name, pass) {
  const n = cleanName(name);
  if (n.length < 3) return { ok: false, why: "Name needs at least 3 letters" };
  if (String(pass || "").length < 4) return { ok: false, why: "Password needs at least 4 characters" };
  if (db.users[key(n)]) return { ok: false, why: "That name is taken" };
  const salt = crypto.randomBytes(12).toString("hex");
  const u = { name: n, salt, hash: hashPass(pass, salt), token: newToken(), profile: { wallet: 100 }, created: Date.now() };
  db.users[key(n)] = u; save();
  return { ok: true, token: u.token, ...publicUser(u) };
}
function login(name, pass) {
  const u = db.users[key(name)];
  if (!u) return { ok: false, why: "No account with that name" };
  const h = hashPass(pass, u.salt);
  if (!crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(u.hash, "hex"))) return { ok: false, why: "Wrong password" };
  if (!u.token) u.token = newToken();
  save();
  return { ok: true, token: u.token, ...publicUser(u) };
}
function byToken(token) {
  if (typeof token !== "string" || token.length < 20) return null;
  for (const u of Object.values(db.users)) if (u.token === token) return u;
  return null;
}
function resume(token) { const u = byToken(token); return u ? { ok: true, token: u.token, ...publicUser(u) } : { ok: false }; }
function saveProfile(token, prof) {
  const u = byToken(token); if (!u || !prof) return { ok: false };
  u.profile = { ...(u.profile || {}), ...cleanProfile(prof) }; save();
  return { ok: true };
}
function logout(token) { const u = byToken(token); if (u) { u.token = newToken(); save(); } return { ok: true }; }

// plots: { [plotId]: { owner (key), name (display), since } }
function plots() { const out = {}; for (const [id, p] of Object.entries(db.plots)) out[id] = p.name; return out; }
function buyPlot(token, plot) {
  const u = byToken(token); if (!u) return { ok: false, why: "login" };
  if (db.plots[plot.id]) return { ok: false, why: "sold" };
  const have = Object.keys(db.plots).filter((id) => db.plots[id].owner === key(u.name));
  if (have.length >= 3) return { ok: false, why: "max" };
  const wallet = (u.profile && u.profile.wallet) || 0;
  if (wallet < plot.price) return { ok: false, why: "money", wallet };
  u.profile.wallet = wallet - plot.price;
  db.plots[plot.id] = { owner: key(u.name), name: u.name, since: Date.now() };
  save();
  return { ok: true, wallet: u.profile.wallet, name: u.name };
}
function sellPlot(token, plot) {
  const u = byToken(token); const p = db.plots[plot.id];
  if (!u || !p || p.owner !== key(u.name)) return { ok: false };
  delete db.plots[plot.id];
  u.profile.wallet = ((u.profile && u.profile.wallet) || 0) + Math.round(plot.price * 0.7);
  save();
  return { ok: true, wallet: u.profile.wallet };
}
// what is inside a sold house: { items, wall, floor, open }
function home(plotId) { const p = db.plots[plotId]; if (!p) return null; if (!p.in) p.in = { items: SK.HOME.START.map((q) => [...q]), wall: 0, floor: 0, open: 0 }; else if (!p.in.ok) p.in.items = (p.in.items || []).filter((q) => Array.isArray(q) && SK.HOME.ITEMS[q[0]]); if (!p.in.ok) Object.defineProperty(p.in, "ok", { value: 1, enumerable: false }); return p.in; }
// take coins from an account (or give, below zero): what is left, or null if there is not enough
function pay(token, n) { const u = byToken(token); if (!u) return null; const w = (u.profile && u.profile.wallet) || 0; if (w < n) return null; u.profile = { ...(u.profile || {}), wallet: w - n }; save(); return w - n; }
function ownerOf(plotId) { const p = db.plots[plotId]; return p ? p.name : null; }

module.exports = { register, login, resume, saveProfile, logout, plots, buyPlot, sellPlot, ownerOf, byToken, home, pay, keep: save, DIR };
