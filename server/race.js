"use strict";
/* Race mode (Ottam): Kerala vehicles, 3 laps, checkpoints, positions, coins. */
const SK = require("../shared/map.js");
const { C, VEHICLES, RACE } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Chandu", "Biju", "Shaji", "Pappan", "Dasan", "Vijayan", "Ammini", "Kunjumon", "Sasi"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#8338ec", "#ff006e", "#06d6a0", "#118ab2", "#ef476f", "#ffd166", "#3a86ff"];
const BOT_TARGET = 4;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

class RaceRoom {
  constructor(code, { bots = false, isPublic = false, mapId = "circuit" } = {}) {
    this.code = code;
    this.mode = "race";
    this.bots = bots;
    this.isPublic = isPublic;
    this.map = SK.RACE_MAPS[mapId] || SK.getMap("circuit");
    this.track = this.map.track;
    this.cp = this.track.cps.map((i) => this.track.dense[i]);
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.colorIdx = 0;
    this.startRace();
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }

  addPlayer({ id, name, district, bot = false, vehicle = "auto" }) {
    const p = {
      id, name, district, bot,
      veh: VEHICLES[vehicle] ? vehicle : "auto",
      color: COLORS[this.colorIdx++ % COLORS.length],
      x: 0, y: 0, h: 0, vx: 0, vy: 0, s: 0,
      lap: 0, next: 1, fin: 0, place: 0, progress: 0, ww: false, lastReset: 0, slowFor: 0,
      coins: 0, points: 0, joinedAt: Date.now(),
      input: { th: 0, st: 0, reset: false },
      skill: bot ? rand(0.84, 0.95) : 1,
    };
    this.players.set(id, p);
    this.placeOnGrid(p, this.players.size - 1);
    if (this.phase === "racing") p.late = true;
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object") return;
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? SK.clamp(v, -1, 1) : 0);
    p.input.th = num(inp.th);
    p.input.st = num(inp.st);
    if (inp.reset) p.input.reset = true;
  }

  placeOnGrid(p, slot) {
    const d = this.track.dense, a = d[0], b = d[2];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const fx = dx / l, fy = dy / l, nx = -fy, ny = fx;
    const row = Math.floor(slot / 2), col = slot % 2 ? 1 : -1;
    Object.assign(p, {
      x: a[0] - fx * (70 + row * 95) + nx * col * 38,
      y: a[1] - fy * (70 + row * 95) + ny * col * 38,
      h: Math.atan2(fy, fx), vx: 0, vy: 0, s: 0,
    });
  }

  startRace() {
    const now = Date.now();
    this.phase = "countdown";
    this.phaseEndsAt = now + RACE.COUNTDOWN_MS;
    this.raceStart = this.phaseEndsAt;
    this.firstFinish = 0;
    this.results = null;
    [...this.players.values()].forEach((p, i) => {
      Object.assign(p, { lap: 0, next: 1, fin: 0, place: i + 1, progress: 0, ww: false, coins: 0, points: 0, late: false, slowFor: 0 });
      this.placeOnGrid(p, i);
    });
    this.emit({ type: "race_countdown" });
  }

  endRace() {
    this.phase = "results";
    this.phaseEndsAt = Date.now() + C.RESULTS_MS;
    const order = this.order();
    const n = order.length;
    order.forEach((p, i) => {
      p.place = i + 1;
      p.coins = p.fin ? (RACE.COINS[i] || RACE.FINISH_COINS) : 0;
      p.points = p.fin ? (n - i) * 20 : 0;
    });
    const dm = new Map();
    for (const p of order) {
      const d = dm.get(p.district) || { district: p.district, players: 0, kills: 0, points: 0, best: 99 };
      d.players++; d.points += p.points; d.best = Math.min(d.best, p.place); dm.set(p.district, d);
    }
    this.results = {
      mode: "race",
      players: order.map((p) => ({ id: p.id, place: p.place, name: p.name, district: p.district, vehicle: p.veh, time: p.fin, laps: Math.min(p.lap, RACE.LAPS), coins: p.coins, points: p.points, color: p.color, bot: p.bot })),
      districts: [...dm.values()].sort((a, b) => a.best - b.best || b.points - a.points),
    };
    this.emit({ type: "match_end", results: this.results });
  }

  order() {
    return [...this.players.values()].sort((a, b) => {
      if (a.fin && b.fin) return a.fin - b.fin;
      if (a.fin) return -1;
      if (b.fin) return 1;
      return b.progress - a.progress;
    });
  }

  tick(dt) {
    const now = Date.now();
    if (this.bots) this.balanceBots();
    if (this.phase === "countdown" && now >= this.phaseEndsAt) { this.phase = "racing"; this.raceStart = now; this.emit({ type: "race_go" }); }
    else if (this.phase === "racing") {
      const humans = [...this.players.values()].filter((p) => !p.bot);
      const allDone = humans.length > 0 && humans.every((p) => p.fin);
      if (allDone || (this.firstFinish && now - this.firstFinish > RACE.AFTER_FIRST_MS) || now - this.raceStart > RACE.MAX_MS) this.endRace();
    } else if (this.phase === "results" && now >= this.phaseEndsAt) this.startRace();

    if (this.phase !== "racing") return;
    const list = [...this.players.values()];
    for (const p of list) {
      if (p.bot) this.think(p, dt, now);
      if (p.fin) { p.input.th = 0; p.input.st = 0; }
      this.drive(p, dt, now);
    }
    this.collideVehicles(list);
    for (const p of list) this.progress(p, now);
    this.order().forEach((p, i) => (p.place = i + 1));
  }

  drive(p, dt, now) {
    if (p.input.reset && now - p.lastReset > 2500) { this.resetToTrack(p); p.lastReset = now; }
    p.input.reset = false;
    const speed = Math.abs(p.s);
    if (SK.driveStep(this.map, p, p.input.th, p.input.st, dt, p.skill) && speed > 180) this.emit({ type: "crash", x: Math.round(p.x), y: Math.round(p.y), id: p.id });
  }

  collideVehicles(list) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const ra = VEHICLES[a.veh].r, rb = VEHICLES[b.veh].r;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = ra + rb;
      if (d >= min || d === 0) continue;
      const ma = VEHICLES[a.veh].mass, mb = VEHICLES[b.veh].mass, over = min - d, ux = dx / d, uy = dy / d;
      a.x -= ux * over * (mb / (ma + mb)); a.y -= uy * over * (mb / (ma + mb));
      b.x += ux * over * (ma / (ma + mb)); b.y += uy * over * (ma / (ma + mb));
      // the lighter vehicle loses more speed
      a.s *= 1 - 0.25 * (mb / (ma + mb)); b.s *= 1 - 0.25 * (ma / (ma + mb));
      if (Math.abs(a.s) + Math.abs(b.s) > 300) this.emit({ type: "bump", x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) });
    }
  }

  resetToTrack(p) {
    const n = this.cp.length;
    const prev = this.cp[(p.next - 1 + n) % n], nxt = this.cp[p.next % n];
    Object.assign(p, { x: prev[0], y: prev[1], h: Math.atan2(nxt[1] - prev[1], nxt[0] - prev[0]), s: 0, vx: 0, vy: 0 });
  }

  progress(p, now) {
    if (p.fin) return;
    const n = this.cp.length, target = this.cp[p.next];
    const reach = this.track.width * 0.8;
    if (Math.hypot(target[0] - p.x, target[1] - p.y) < reach) {
      if (p.next === 0) {
        p.lap++;
        if (p.lap >= RACE.LAPS) {
          p.fin = now - this.raceStart;
          if (!this.firstFinish) this.firstFinish = now;
          const place = [...this.players.values()].filter((o) => o.fin).length;
          this.emit({ type: "finish", id: p.id, name: p.name, district: p.district, place, time: p.fin });
        } else this.emit({ type: "lap", id: p.id, lap: p.lap + 1 });
        p.next = 1;
      } else p.next = (p.next + 1) % n;
    }
    const cur = this.cp[p.next], prev = this.cp[(p.next - 1 + n) % n];
    const seg = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) || 1;
    const frac = 1 - Math.min(1, Math.hypot(cur[0] - p.x, cur[1] - p.y) / seg);
    const idx = p.next === 0 ? n : p.next;
    p.progress = p.lap * n + idx - 1 + frac;
    // wrong way?
    const dirTo = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]);
    p.ww = Math.abs(p.s) > 60 && Math.abs(angDiff(p.h, dirTo)) > 2.1 && p.s > 0;
  }

  // ---------- bots ----------
  balanceBots() {
    const bots = [...this.players.values()].filter((p) => p.bot);
    const want = Math.max(0, BOT_TARGET - this.humans);
    if (bots.length < want && this.players.size < C.MAX_PLAYERS && this.phase !== "racing") {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || `Bot${this.nextId}`;
      this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true, vehicle: pick(Object.keys(VEHICLES)) });
    } else if (bots.length > want && this.phase !== "racing") {
      this.removePlayer(bots[0].id);
    }
  }

  think(p, dt, now) {
    const n = this.cp.length;
    const t = this.cp[(p.next + 1) % n];
    const want = Math.atan2(t[1] - p.y, t[0] - p.x);
    const diff = angDiff(p.h, want);
    p.input.st = SK.clamp(diff * 2.4, -1, 1);
    p.input.th = Math.abs(diff) > 0.9 ? 0.25 : Math.abs(diff) > 0.5 ? 0.7 : 1;
    if (Math.abs(p.s) < 25) { p.slowFor += dt; if (p.slowFor > 1.6) { this.resetToTrack(p); p.slowFor = 0; } }
    else p.slowFor = 0;
  }

  // ---------- network ----------
  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "race", map: this.map.id, phase: this.phase,
      timeLeft: this.phase === "racing" ? 0 : Math.max(0, this.phaseEndsAt - now),
      raceT: this.phase === "racing" ? now - this.raceStart : 0,
      endIn: this.phase === "racing" && this.firstFinish ? Math.max(0, RACE.AFTER_FIRST_MS - (now - this.firstFinish)) : 0,
      laps: RACE.LAPS,
      leaderId: null,
      players: [...this.players.values()].map((p) => ({
        id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, v: p.veh,
        x: Math.round(p.x), y: Math.round(p.y), a: +p.h.toFixed(3), s: Math.round(p.s),
        lap: Math.min(p.lap + 1, RACE.LAPS), pl: p.place, fin: p.fin, ww: p.ww ? 1 : 0, nx: p.next,
        co: p.coins, pt: p.points, k: 0, de: 0, al: 1, hp: 100,
      })),
      bullets: [], pickups: [],
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { RaceRoom };
