"use strict";
const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { HideRoom } = require("./hide.js");
const { RaceRoom } = require("./race.js");
const { AdventureRoom } = require("./adventure.js");
const { SnakesRoom } = require("./snakes.js");
const { LudoRoom } = require("./ludo.js");
const { ZombieRoom } = require("./zombie.js");
const { OnamRoom } = require("./onam.js");
const { CarromRoom } = require("./carrom.js");
const { MonoRoom } = require("./mono.js");
const { GottiRoom } = require("./gotti.js");
const { KuttiRoom } = require("./kutti.js");
const { PoliceRoom } = require("./police.js");
const { MissionRoom } = require("./mission.js");
const { VallamRoom } = require("./vallam.js");
const Store = require("./store.js");
const KERALAM = SK.getMap("keralam");
const ROOM_TYPES = { mission: MissionRoom, police: PoliceRoom, kutti: KuttiRoom, vallam: VallamRoom, gotti: GottiRoom, mono: MonoRoom, carrom: CarromRoom, onam: OnamRoom, zombie: ZombieRoom, shoot: Room, hide: HideRoom, race: RaceRoom, adventure: AdventureRoom, snakes: SnakesRoom, ludo: LudoRoom };

const PORT = process.env.PORT || 3000;
// optional: shorter matches for testing, e.g. MATCH_SECONDS=60 npm start
if (Number(process.env.MATCH_SECONDS) > 0) SK.C.MATCH_MS = Number(process.env.MATCH_SECONDS) * 1000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

require("./assets.js")(app);
app.use(express.static(path.join(__dirname, "..", "public")));
app.use("/shared", express.static(path.join(__dirname, "..", "shared")));
app.use("/vendor/three", express.static(path.join(__dirname, "..", "node_modules", "three", "build"), { maxAge: "7d" }));
app.use("/vendor/n8ao", express.static(path.join(__dirname, "..", "node_modules", "n8ao", "dist"), { maxAge: "7d" }));
app.use("/vendor/postprocessing", express.static(path.join(__dirname, "..", "node_modules", "postprocessing", "build"), { maxAge: "7d" }));
app.use("/vendor/three-addons", express.static(path.join(__dirname, "..", "node_modules", "three", "examples", "jsm"), { maxAge: "7d" }));
app.get("/health", (_req, res) => res.json({ ok: true, rooms: rooms.size }));

/** @type {Map<string, Room>} */
const rooms = new Map();
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newCode() {
  for (let i = 0; i < 1000; i++) {
    const code = "KL" + CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0] + CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
    if (!rooms.has(code)) return code;
  }
  return "KL" + Date.now().toString(36).slice(-4).toUpperCase();
}

function cleanName(raw) {
  const s = String(raw || "").replace(/[\u0000-\u001f<>&"'`]/g, "").trim().slice(0, 14);
  return s || "Player";
}

io.on("connection", (socket) => {
  let room = null; const phone = require("./phone.js").attach(socket, io, () => room);
  require("./home.js").attach(socket, io, () => room);
  let acct = null;            // logged-in account token
  let tries = 0, triesAt = 0;
  const slow = () => { const now = Date.now(); if (now - triesAt > 60000) { tries = 0; triesAt = now; } return ++tries > 8; };
  // accounts: sign up, log in, come back with a saved token, keep coins and owned things
  socket.on("acct_register", (m, cb) => { if (typeof cb !== "function" || !m) return; if (slow()) return cb({ ok: false, why: "Too many tries. Wait a minute." }); const r = Store.register(m.name, m.pass); if (r.ok) acct = socket.data.acct = r.token; cb(r); });
  socket.on("acct_login", (m, cb) => { if (typeof cb !== "function" || !m) return; if (slow()) return cb({ ok: false, why: "Too many tries. Wait a minute." }); const r = Store.login(m.name, m.pass); if (r.ok) acct = socket.data.acct = r.token; cb(r); });
  socket.on("acct_resume", (t, cb) => { if (typeof cb !== "function") return; const r = Store.resume(t); if (r.ok) acct = socket.data.acct = r.token; cb(r); });
  socket.on("acct_save", (prof, cb) => { const r = acct ? Store.saveProfile(acct, prof) : { ok: false }; if (typeof cb === "function") cb(r); });
  socket.on("acct_logout", (cb) => { if (acct) Store.logout(acct); acct = socket.data.acct = null; if (typeof cb === "function") cb({ ok: true }); });
  socket.on("plots", (cb) => { if (typeof cb === "function") cb(Store.plots()); });
  socket.on("home_garage", (id, veh, cb) => {
    if (typeof cb !== "function") return;
    const plot = (KERALAM.plots || []).find((q) => q.id === id), u = acct && Store.byToken(acct);
    const me = room && room.players && room.players.get(socket.id);
    if (!plot || !u || !me || !room.spawnVehicleAt || Store.ownerOf(id) !== u.name) return cb({ ok: false });
    if (Math.hypot(me.x - plot.gate[0], me.y - plot.gate[1]) > 260) return cb({ ok: false, why: "far" });
    me.en = 100;
    cb(room.spawnVehicleAt(socket.id, plot.gate[0], plot.gate[1], veh));
  });
  socket.on("plot_buy", (id, cb) => {
    if (typeof cb !== "function") return;
    const plot = (KERALAM.plots || []).find((q) => q.id === id);
    if (!plot) return cb({ ok: false });
    if (!acct) return cb({ ok: false, why: "login" });
    const me = room && room.players && room.players.get(socket.id);
    if (!me || Math.hypot(me.x - plot.gate[0], me.y - plot.gate[1]) > 260) return cb({ ok: false, why: "far" });
    const r = Store.buyPlot(acct, plot);
    if (r.ok) { me.home = { ...plot, x: plot.gate[0], y: plot.gate[1] }; io.emit("plot_update", { id, name: r.name }); }
    cb(r);
  });

  socket.on("join", (msg, reply) => {
    if (typeof reply !== "function") return;
    if (room) return reply({ ok: false, error: "Already in a room." });
    msg = msg || {};
    const name = cleanName(msg.name);
    const district = SK.DISTRICTS.includes(msg.district) ? msg.district : "Ernakulam";

    const gameMode = ROOM_TYPES[msg.gameMode] ? msg.gameMode : "shoot";
    const Type = ROOM_TYPES[gameMode];
    const mapId = gameMode === "police" ? "kavala" : gameMode === "kutti" ? "kutti" : gameMode === "vallam" ? "vallam" : gameMode === "gotti" ? "gotti" : gameMode === "mono" ? "mono" : gameMode === "carrom" ? "carrom" : gameMode === "onam" ? "onam" : gameMode === "snakes" ? "board" : gameMode === "ludo" ? "ludo" : gameMode === "race" ? (SK.RACE_MAPS[msg.map] ? msg.map : "circuit") : gameMode === "adventure" || gameMode === "mission" ? "keralam" : (SK.MAPS[msg.map] ? msg.map : "gramam");
    if (msg.mode === "create") {
      room = new Type(newCode(), { bots: !!msg.bots, mapId, teams: (gameMode === "shoot" || gameMode === "snakes" || gameMode === "ludo" || gameMode === "carrom" || gameMode === "gotti" || gameMode === "kutti") && !!msg.teams, chapter: msg.chapter | 0 });
      rooms.set(room.code, room);
    } else if (msg.mode === "join") {
      const code = String(msg.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      room = rooms.get(code) || null;
      if (!room) return reply({ ok: false, error: `No room with code ${code || "(empty)"}. Check the code and try again.` });
      if (msg.lite && room.mode !== "shoot") { room = null; return reply({ ok: false, error: "That room is a Race, Hide & Seek or Adventure room. Open the 3D game to join it." }); }
    } else {
      // quick play: join an open public room of this mode & map (up to room.cap, e.g. 50 in Adventure), else open a new one
      room = [...rooms.values()].find((r) => r.isPublic && (r.qkey || r.mode) === gameMode && r.map.id === mapId && r.humans < (r.cap || SK.C.MAX_PLAYERS)) || null;
      if (!room) {
        room = new Type(newCode(), { bots: true, isPublic: true, mapId, chapter: msg.chapter | 0 });
        rooms.set(room.code, room);
      }
    }
    // rooms that talk to one player directly (mission bots reading their stone out in chat)
    room.sendTo = (id, ev, data) => io.to(id).emit(ev, data);

    const cap = room.cap || SK.C.MAX_PLAYERS;
    if (room.humans >= cap) {
      room = null;
      return reply({ ok: false, error: `That room is full (${cap} players). Try another code.` });
    }
    // make space by removing a bot if needed
    if (room.players.size >= cap) {
      const bot = [...room.players.values()].find((p) => p.bot);
      if (bot) room.removePlayer(bot.id);
    }
    room.addPlayer({ id: socket.id, name, district, vehicle: msg.vehicle, weapon: msg.weapon, weapons: msg.weapons, returnToken: msg.returnToken, outfit: msg.outfit, glasses: SK.cleanExtras(msg.glasses), team: msg.team, oc: typeof msg.oc === "string" ? msg.oc : "" });
    socket.join(room.code);
    reply({ ok: true, id: socket.id, code: room.code, map: room.map.id, mode: room.mode, teams: !!room.teams, team: (room.players.get(socket.id) || {}).team || null });
  });

  // NET_DELAY=ms simulates a far-away server when testing locally
  const delay = Number(process.env.NET_DELAY) || 0;
  socket.on("input", (inp) => { if (!room) return; if (delay) setTimeout(() => room && room.setInput(socket.id, inp), delay); else room.setInput(socket.id, inp); });
  socket.on("buy", (item, cb) => { if (typeof cb !== "function") return; cb(room && room.buy ? room.buy(socket.id, item) : { ok: false }); });
  socket.on("wash", (cb) => { if (typeof cb !== "function") return; cb(room && room.washDishes ? room.washDishes(socket.id) : { ok: false }); });
  socket.on("fly", (apId, cb) => { if (typeof cb !== "function") return; cb(room && room.flyTo ? room.flyTo(socket.id, apId) : { ok: false }); });
  socket.on("buy_house", (hId, cb) => { if (typeof cb !== "function") return; cb(room && room.buyHouse ? room.buyHouse(socket.id, hId) : { ok: false }); });
  socket.on("garage", (veh, cb) => { if (typeof cb !== "function") return; cb(room && room.garageSpawn ? room.garageSpawn(socket.id, veh) : { ok: false }); });
  socket.on("ticket", (kind, to, cb) => { if (typeof cb !== "function") return; cb(room && room.buyTicket ? room.buyTicket(socket.id, kind === "metro" ? "metro" : "rail", Number(to)) : { ok: false }); });
  socket.on("show_ticket", (cb) => { if (typeof cb !== "function") return; cb(room && room.showTicket ? room.showTicket(socket.id) : { ok: false }); });
  socket.on("fly_board", (cb) => { if (typeof cb !== "function") return; cb(room && room.flyBoard ? room.flyBoard(socket.id) : { ok: false }); });
  socket.on("strike", (k, a) => { if (room && room.strike) room.strike(socket.id, String(k), a); });
  socket.on("chappal", (cb) => { const r = room && room.chappal ? room.chappal(socket.id) : { ok: false }; if (typeof cb === "function") cb(r); });
  socket.on("story", (what, v, paid, cb) => { let r = { ok: false }; if (room && room.storyAct) r = what === "start" ? room.storyStart(socket.id, v, paid) : room.storyAct(socket.id, String(what)); if (typeof cb === "function") cb(r); });
  socket.on("pooram", (what, v, off, cb) => { const r = room && room.pooramAct ? room.pooramAct(socket.id, String(what), v, off) : { ok: false }; if (typeof cb === "function") cb(r); });
  socket.on("civ_down", () => { if (room && room.civDown) room.civDown(socket.id); });
  socket.on("civ_hit", () => { if (room && room.civHit) room.civHit(socket.id); });
  socket.on("fly_skip", () => { if (room && room.flySkip) room.flySkip(socket.id); });
  socket.on("taxi", (cb) => { if (typeof cb !== "function") return; cb(room && room.startTaxi ? room.startTaxi(socket.id) : { ok: false }); });
  socket.on("train_board", (cb) => { if (typeof cb !== "function") return; cb(room && room.trainBoard ? room.trainBoard(socket.id) : { ok: false }); });
  socket.on("sit", (i, cb) => { const r = room && room.sit ? room.sit(socket.id, i) : { ok: false }; if (typeof cb === "function") cb(r); });
  socket.on("civkill", (x, y) => { if (room && room.civKill) room.civKill(socket.id, x, y); });
  socket.on("pray", (cb) => { if (typeof cb !== "function") return; cb(room && room.pray ? room.pray(socket.id) : { ok: false }); });
  socket.on("fish", (cb) => { if (typeof cb !== "function") return; cb(room && room.castFish ? room.castFish(socket.id) : { ok: false }); });
  socket.on("jail", (act, cb) => { if (typeof cb !== "function") return; cb(room && room.jailAction ? room.jailAction(socket.id, act) : { ok: false }); });
  socket.on("portal_join", (startNow, cb) => {
    if (typeof cb !== "function") cb = () => {};
    if (!room || !room.portalJoin) return cb({ ok: false });
    const res = room.portalJoin(socket.id, !!startNow);
    cb(res);
    if (res && res.launch && ROOM_TYPES[res.game]) {
      const gm = res.game, Type = ROOM_TYPES[gm];
      const mapId = gm === "police" ? "kavala" : gm === "kutti" ? "kutti" : gm === "vallam" ? "vallam" : gm === "gotti" ? "gotti" : gm === "mono" ? "mono" : gm === "carrom" ? "carrom" : gm === "onam" ? "onam" : gm === "snakes" ? "board" : gm === "ludo" ? "ludo" : gm === "race" ? "circuit" : "gramam";
      const sub = new Type(newCode(), { bots: true, mapId });
      rooms.set(sub.code, sub);
      for (const pid of res.players) {
        const token = pid + "_" + Date.now();
        room.saveForPortal(pid, token);
        io.to(pid).emit("portal_go", { code: sub.code, mode: gm, map: sub.map.id, returnCode: room.code, returnToken: token });
      }
    }
  });
  socket.on("mission", (inp) => { if (room && typeof room.missionInput === "function") room.missionInput(socket.id, inp); });
  socket.on("loadout", (lo) => { if (room && room.setLoadout) room.setLoadout(socket.id, lo); });
  // nearby chat (Adventure): at most one message every 0.8 s and 5 per 10 s
  let chatTimes = [];
  socket.on("chat", (raw) => {
    if (!room || typeof room.chat !== "function") return;
    const now = Date.now();
    chatTimes = chatTimes.filter((t) => now - t < 10000);
    if (chatTimes.length >= 5 || (chatTimes.length && now - chatTimes[chatTimes.length - 1] < 800)) return;
    const text = String(raw == null ? "" : raw).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
    if (!text) return;
    chatTimes.push(now);
    room.chat(socket.id, text, (id, msg) => io.to(id).emit("chat", msg));
  });
  socket.on("ping2", (t, cb) => { if (typeof cb === "function") cb(t); });

  socket.on("leave", () => { phone.left(); leave(); });
  socket.on("disconnect", () => { phone.left(); leave(); });

  function leave() {
    if (!room) return;
    room.removePlayer(socket.id);
    socket.leave(room.code);
    if (room.humans === 0 && !(room.holdUntil > Date.now())) rooms.delete(room.code);
    room = null;
  }
});

// simulation + network loops
let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const r of rooms.values()) r.tick(dt);
}, 1000 / SK.C.TICK_HZ);

setInterval(() => {
  for (const r of rooms.values()) {
    const snap = r.snapshot();
    const send = () => {
      if (r.filterFor) { for (const p of r.players.values()) if (!p.bot) io.to(p.id).emit("snap", r.filterFor(snap, p.id)); }
      else io.to(r.code).emit("snap", snap);
    };
    const d = Number(process.env.NET_DELAY) || 0;
    if (d) setTimeout(send, d + Math.random() * 40); else send();
  }
}, 1000 / SK.C.SNAP_HZ);

server.listen(PORT, () => console.log(`Shooting Kerala running on http://localhost:${PORT}`));
