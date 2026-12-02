"use strict";
/* Adventure mode: explore the whole of Kerala. No guns: walk the hills, collect coins
   and fruit, and discover famous places. 10-minute sessions; most coins wins. */
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { C } = SK;

const ADV = {
  MATCH_MS: 10 * 60 * 1000,
  CAP: { coin: 180, manga: 45, chakka: 25, thenga: 60 },
  ITEMS: {
    coin: { coins: 5, heal: 0 },
    manga: { coins: 2, heal: 25 },
    chakka: { coins: 5, heal: 40 },
    thenga: { coins: 3, heal: 15 },
  },
  TREE_FOR: { manga: "mango", chakka: "jack", thenga: "coconut" },
  DISCOVER_COINS: 20,
  VIEW: 1700,
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class AdventureRoom extends Room {
  constructor(code, opts) {
    super(code, { ...opts, mapId: "keralam" });
    this.mode = "adventure";
    this.botTarget = 3;
    this.parkCars();
  }

  // vehicles parked by the highway that anyone can drive
  parkCars() {
    this.cars = [];
    const kinds = ["auto", "auto", "jeep", "bike", "scooty", "auto", "jeep", "bus"];
    const pts = this.map.paths ? this.map.paths[0].pts : this.map.spawns;
    for (let i = 4; i < pts.length - 2; i += Math.max(1, Math.floor(pts.length / 18))) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const h = Math.atan2(y1 - y0, x1 - x0), side = i % 2 ? 1 : -1;
      const x = x0 - Math.sin(h) * 75 * side, y = y0 + Math.cos(h) * 75 * side;
      if (SK.inWater(this.map, x, y)) continue;
      this.cars.push({ id: this.nextId++, veh: kinds[this.cars.length % kinds.length], x, y, h, vx: 0, vy: 0, s: 0, driver: null });
    }
  }

  removePlayer(id) {
    for (const c of this.cars || []) if (c.driver === id) { c.driver = null; c.s = 0; }
    super.removePlayer(id);
  }

  toggleCar(p) {
    if (p.car) {
      const c = this.cars.find((q) => q.id === p.car);
      p.car = null;
      if (c) {
        c.driver = null; c.s = c.vx = c.vy = 0;
        const pos = SK.resolveCircle(this.map, c.x - Math.sin(c.h) * 55, c.y + Math.cos(c.h) * 55, C.PLAYER_R);
        p.x = pos.x; p.y = pos.y;
      }
      this.emit({ type: "car_out", id: p.id });
      return;
    }
    let best = null, bd = 90;
    for (const c of this.cars) { if (c.driver) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    if (best) { best.driver = p.id; p.car = best.id; this.emit({ type: "car_in", id: p.id, veh: best.veh }); }
  }

  tick(dt) {
    for (const p of this.players.values()) {
      if (p.input.e) { p.input.e = false; if (this.phase !== "results") this.toggleCar(p); }
      const c = p.car && this.cars.find((q) => q.id === p.car);
      if (c) {
        SK.driveStep(this.map, c, p.input.th || 0, p.input.st || 0, dt);
        p.x = c.x; p.y = c.y; p.a = c.h;
        p.input.mx = 0; p.input.my = 0;
      }
    }
    super.tick(dt);
    for (const p of this.players.values()) { const c = p.car && this.cars.find((q) => q.id === p.car); if (c) { p.x = c.x; p.y = c.y; } }
  }

  // no shooting in adventure
  setInput(id, inp) {
    super.setInput(id, inp);
    const p = this.players.get(id);
    if (!p) return;
    p.input.fire = false; p.input.reload = false; p.input.sw = false;
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? SK.clamp(v, -1, 1) : 0);
    p.input.th = num(inp.th); p.input.st = num(inp.st);
    if (inp.e) p.input.e = true;
  }

  // bots are fellow explorers: walk to nearby pickups or the next landmark
  think(p, dt) {
    const ai = p.ai;
    p.input.fire = false;
    let best = null, bd = 520;
    for (const m of this.pickups) {
      const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) ai.wp = [best.x, best.y];
    else if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 50) {
      const l = pick(this.map.landmarks);
      ai.wp = [l.x + rand(-80, 80), l.y + rand(-80, 80)];
    }
    let mx = ai.wp[0] - p.x, my = ai.wp[1] - p.y;
    const len = Math.hypot(mx, my) || 1;
    mx /= len; my /= len;
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5) {
      ai.stuck += dt;
      if (ai.stuck > 0.6) { const s = pick(this.map.spawns); ai.wp = [s[0], s[1]]; ai.stuck = 0; }
    } else ai.stuck = 0;
    ai.lastX = p.x; ai.lastY = p.y;
    p.input.mx = mx; p.input.my = my; p.input.a = Math.atan2(my, mx);
  }

  startMatch() {
    super.startMatch();
    this.mode = "adventure";
    this.phaseEndsAt = Date.now() + ADV.MATCH_MS;
    this.pickups = [];
    this.nextSpawn = 0;
    for (const p of this.players.values()) { p.items = { coin: 0, manga: 0, chakka: 0, thenga: 0 }; p.found = new Set(); }
    for (let i = 0; i < 150; i++) this.spawnPickup();
    for (const p of this.players.values()) p.shieldUntil = 0;
  }

  addPlayer(info) {
    const p = super.addPlayer(info);
    p.items = { coin: 0, manga: 0, chakka: 0, thenga: 0 };
    p.found = new Set();
    return p;
  }

  // testing aid: ADV_SPAWN="x,y" puts human players at that spot
  spawn(p, initial) {
    super.spawn(p, initial);
    if (process.env.ADV_SPAWN && !p.bot) { const [x, y] = process.env.ADV_SPAWN.split(",").map(Number); Object.assign(p, SK.resolveCircle(this.map, x, y, C.PLAYER_R)); }
  }

  ranking() {
    return [...this.players.values()].sort((a, b) => b.coins - a.coins || b.kills - a.kills || a.joinedAt - b.joinedAt);
  }

  // leader = most coins
  updateLeader() {
    const top = this.ranking()[0];
    const id = top && top.coins > 0 ? top.id : null;
    if (id && id !== this.leaderId) this.emit({ type: "new_leader", id: top.id, name: top.name, district: top.district });
    this.leaderId = id;
  }

  spawnPickup() {
    const counts = { coin: 0, manga: 0, chakka: 0, thenga: 0 };
    for (const m of this.pickups) counts[m.kind]++;
    const kinds = Object.keys(ADV.CAP).filter((k) => counts[k] < ADV.CAP[k]);
    if (!kinds.length) return;
    const kind = pick(kinds);
    let x, y;
    for (let tries = 0; tries < 12; tries++) {
      if (kind === "coin") {
        y = rand(60, this.map.world.h - 60);
        const c = this.map.coastX ? this.map.coastX(y) : 300;
        x = c + 180 + rand(0, (this.map.world.w - 300) - c);
      }
      else {
        const trees = this.map.trees.filter((t) => t.kind === ADV.TREE_FOR[kind]);
        const t = pick(trees); const a = rand(0, Math.PI * 2), d = rand(t.r + 22, t.canopy);
        x = t.x + Math.cos(a) * d; y = t.y + Math.sin(a) * d;
      }
      const r = SK.resolveCircle(this.map, x, y, 12);
      if (Math.hypot(r.x - x, r.y - y) < 1 && !SK.inWater(this.map, x, y)) {
        this.pickups.push({ id: this.nextId++, kind, x: Math.round(x), y: Math.round(y) });
        return;
      }
    }
  }

  updatePickups(now) {
    if (now > this.nextSpawn) { this.spawnPickup(); this.spawnPickup(); this.nextSpawn = now + 1200; }
    const list = [...this.players.values()].filter((p) => p.alive);
    this.pickups = this.pickups.filter((m) => {
      for (const p of list) {
        if (Math.abs(p.x - m.x) > 40 || Math.abs(p.y - m.y) > 40) continue;
        if (Math.hypot(p.x - m.x, p.y - m.y) < C.PLAYER_R + 16) {
          const it = ADV.ITEMS[m.kind];
          p.coins += it.coins;
          p.points += it.coins * 10;
          p.hp = Math.min(C.MAX_HP, p.hp + it.heal);
          p.items[m.kind]++;
          this.emit({ type: "pickup", id: p.id, kind: m.kind, x: m.x, y: m.y, coins: it.coins, heal: it.heal });
          return false;
        }
      }
      return true;
    });
    // discovering famous places
    for (const p of list) for (const l of this.map.landmarks) {
      if (p.found.has(l.id)) continue;
      if (Math.hypot(p.x - l.x, p.y - l.y) < l.r) {
        p.found.add(l.id);
        p.coins += ADV.DISCOVER_COINS;
        p.points += 200;
        this.emit({ type: "discover", id: p.id, place: l.id, name: l.name, ml: l.ml, count: p.found.size, total: this.map.landmarks.length });
      }
    }
    this.updateLeader();
  }

  endMatch() {
    this.phase = "results";
    this.phaseEndsAt = Date.now() + C.RESULTS_MS;
    this.bullets = [];
    const ranking = this.ranking();
    const dm = new Map();
    for (const p of ranking) {
      const d = dm.get(p.district) || { district: p.district, players: 0, kills: 0, points: 0, coins: 0 };
      d.players++; d.kills += p.kills; d.points += p.points; d.coins += p.coins; dm.set(p.district, d);
    }
    this.results = {
      mode: "adventure",
      players: ranking.map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, kills: p.kills, deaths: p.deaths, points: p.points, coins: p.coins, color: p.color, bot: p.bot, places: p.found.size, items: p.items })),
      districts: [...dm.values()].sort((a, b) => b.coins - a.coins),
    };
    this.emit({ type: "match_end", results: this.results });
  }

  snapshot() {
    const snap = super.snapshot();
    snap.mode = "adventure";
    const byId = this.players;
    for (const p of snap.players) { const q = byId.get(p.id); if (q) { p.dc = q.found.size; p.it = [q.items.coin, q.items.manga, q.items.chakka, q.items.thenga]; } }
    snap.places = this.map.landmarks.length;
    for (const p of snap.players) { const q = byId.get(p.id); if (q && q.car) { p.cr = q.car; p.s = Math.round((this.cars.find((c) => c.id === q.car) || {}).s || 0); } }
    snap.cars = this.cars.map((c) => [c.id, c.veh, Math.round(c.x), Math.round(c.y), +c.h.toFixed(3), Math.round(c.s), c.driver ? 1 : 0]);
    return snap;
  }

  // only send pickups near each player, plus their own discovered places
  filterFor(snap, viewerId) {
    const v = this.players.get(viewerId);
    if (!v) return snap;
    return {
      ...snap,
      pickups: snap.pickups.filter(([, x, y]) => Math.abs(x - v.x) < ADV.VIEW && Math.abs(y - v.y) < ADV.VIEW),
      found: [...v.found],
    };
  }
}

module.exports = { AdventureRoom, ADV };
