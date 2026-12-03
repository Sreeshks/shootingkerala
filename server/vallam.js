"use strict";
/* Vallamkali: four chundan vallams race down the backwaters. Each boat has a crew; the chenda beats
   and everyone taps "thuzha" on the beat. A boat's stroke on each beat is as strong as its crew's
   timing, with a bonus when the whole crew is on time together. The drum speeds up in three stages.
   Phones send the moment of each tap in server time, so a slow connection doesn't spoil the rhythm. */
const SK = require("../shared/map.js");
const { VALLAM } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini", "Chandu", "Kunjumon", "Pappan", "Sasi", "Raghu", "Baby", "Joy", "Mani"];
const RESULTS_MS = 13000;
const COINS = [40, 25, 15, 10];
const CREW = 2;           // players per boat when bots fill in
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class VallamRoom {
  constructor(code, { bots = false, isPublic = false } = {}) {
    this.code = code;
    this.mode = "vallam";
    this.map = { id: "vallam" };
    this.cap = 8;
    this.bots = bots;
    this.isPublic = isPublic;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.phase = "waiting";
    this.boats = [];
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false }) {
    if (this.players.size >= this.cap) return null;
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = { id, name, district, bot, boat: 0, outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses), taps: new Map(), extra: new Set(), pf: 0, gd: 0, ms: 0, combo: 0, best: 0, coins: 0, skill: rand(0.5, 0.75), joinedAt: Date.now() };
    this.players.set(id, p);
    this.assignBoats();
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.phase !== "race") this.assignBoats();
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
  }

  // friends race each other: humans go to different boats first, bots fill the crews
  assignBoats() {
    const humans = [...this.players.values()].filter((p) => !p.bot).sort((a, b) => a.joinedAt - b.joinedAt);
    const bots = [...this.players.values()].filter((p) => p.bot);
    const nBoats = this.bots ? 4 : Math.max(2, Math.min(4, humans.length));
    const count = new Array(nBoats).fill(0);
    humans.forEach((p, i) => { p.boat = i % nBoats; count[p.boat]++; });
    for (const p of bots) { const b = count.indexOf(Math.min(...count)); p.boat = b; count[b]++; }
    this.nBoats = nBoats;
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp.tap !== "number" || !Number.isFinite(inp.tap) || this.phase !== "race") return;
    const now = Date.now();
    this.tap(p, Math.max(now - VALLAM.PROCESS_MS + 20, Math.min(now + 40, inp.tap)));
  }

  tap(p, ts) {
    const t = ts - this.raceStart;
    if (t < -200) return;
    const i = VALLAM.beatNear(t);
    if (i <= this.done) return; // that beat has already been rowed
    if (p.taps.has(i)) { p.extra.add(i); return; } // splashing: extra taps spoil the stroke
    p.taps.set(i, VALLAM.quality(t - VALLAM.beatAt(i)));
  }

  balanceBots() {
    if (!this.bots || this.phase === "race" || this.phase === "count") return;
    const want = Math.min(this.cap, Math.max(4 * CREW, this.humans));
    while (this.players.size < want) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      if (!this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true })) break;
    }
  }

  startRace(now) {
    this.phase = "count";
    this.raceStart = now + VALLAM.COUNT_MS;
    this.done = -1;
    this.results = null;
    this.assignBoats();
    this.boats = VALLAM.BOATS.slice(0, this.nBoats).map((b, i) => ({ i, pos: 0, v: 0, fin: 0, place: 0, sync: 0, power: 0 }));
    for (const p of this.players.values()) Object.assign(p, { taps: new Map(), extra: new Set(), pf: 0, gd: 0, ms: 0, combo: 0, best: 0, coins: 0 });
    this.emit({ type: "v_count", at: this.raceStart });
  }

  // row every beat whose tap window has closed
  rowBeats(now) {
    const t = now - this.raceStart - VALLAM.PROCESS_MS;
    while (VALLAM.beatAt(this.done + 1) <= t) {
      const i = ++this.done, strokes = [];
      for (const b of this.boats) {
        if (b.fin) continue;
        const crew = [...this.players.values()].filter((p) => p.boat === b.i);
        if (!crew.length) continue;
        let sum = 0, all = true;
        for (const p of crew) {
          let q;
          if (p.bot) { const r = Math.random(); q = r < p.skill ? 1 : r < p.skill + 0.3 ? 0.6 : 0; }
          else q = p.extra.has(i) ? 0 : p.taps.get(i) ?? 0;
          p.taps.delete(i); p.extra.delete(i);
          if (q === 1) { p.pf++; p.combo++; } else if (q > 0) { p.gd++; p.combo++; } else { p.ms++; p.combo = 0; }
          p.best = Math.max(p.best, p.combo);
          sum += q; if (q < 0.6) all = false;
          if (!p.bot) strokes.push([p.id, q]);
        }
        const power = (sum / crew.length) * (all && crew.length > 1 ? 1.25 : 1);
        b.power = power; b.sync = b.sync * 0.7 + (sum / crew.length) * 0.3;
        b.v += power * VALLAM.STROKE;
        this.emit({ type: "v_stroke", b: b.i, i, pw: +power.toFixed(2), all: all && crew.length > 1 });
      }
      for (const [id, q] of strokes) this.emit({ type: "v_tap", id, i, q });
      const st = VALLAM.stageOf(i + 1);
      if (st !== VALLAM.stageOf(i)) this.emit({ type: "v_faster", stage: st });
    }
  }

  tick(dt) {
    const now = Date.now();
    this.balanceBots();
    if (this.phase === "waiting") {
      if (this.players.size >= 2 && new Set([...this.players.values()].map((p) => p.boat)).size >= 2) { if (!this.startAt) this.startAt = now + 3000; if (now >= this.startAt) { this.startAt = 0; this.startRace(now); } }
      else this.startAt = 0;
      return;
    }
    if (this.phase === "results") { if (now >= this.phaseEndsAt) { this.phase = "waiting"; this.startAt = now + 1500; } return; }
    if (this.phase === "count") { if (now >= this.raceStart) { this.phase = "race"; this.emit({ type: "v_go" }); } return; }
    // race
    this.rowBeats(now);
    for (const b of this.boats) {
      if (b.fin) continue;
      b.v *= 1 - VALLAM.DRAG * dt;
      b.pos += b.v * dt;
      if (b.pos >= VALLAM.LEN) {
        b.pos = VALLAM.LEN; b.fin = now - this.raceStart; b.place = this.boats.filter((q) => q.fin).length;
        this.emit({ type: "v_finish", b: b.i, place: b.place, ms: b.fin });
      }
    }
    if (this.boats.every((b) => b.fin) || now - this.raceStart > VALLAM.MAX_MS) this.endRace(now);
  }

  endRace(now) {
    this.phase = "results";
    this.phaseEndsAt = now + RESULTS_MS;
    // boats that didn't finish are placed by distance
    let place = this.boats.filter((b) => b.fin).length;
    for (const b of this.boats.filter((q) => !q.fin).sort((a, c) => c.pos - a.pos)) b.place = ++place;
    const list = [...this.players.values()];
    for (const p of list) { const b = this.boats[p.boat]; p.coins = (COINS[(b ? b.place : 4) - 1] || 5) + Math.round(p.pf / 4); }
    this.results = {
      mode: "vallam",
      boats: [...this.boats].sort((a, b) => a.place - b.place).map((b) => ({ i: b.i, place: b.place, ms: b.fin || null, pos: Math.round(b.pos), crew: list.filter((p) => p.boat === b.i).map((p) => ({ id: p.id, name: p.name, bot: p.bot, pf: p.pf, gd: p.gd, ms: p.ms, best: p.best, coins: p.coins })) })),
    };
    this.emit({ type: "match_end", results: this.results });
  }

  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "vallam", map: "vallam", phase: this.phase,
      start: this.raceStart || 0, startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      boats: this.boats.map((b) => [b.i, +b.pos.toFixed(1), +b.v.toFixed(2), b.fin ? 1 : 0, b.place, +b.sync.toFixed(2)]),
      players: [...this.players.values()].map((p) => ({ id: p.id, n: p.name, d: p.district, b: p.bot ? 1 : 0, bt: p.boat, pf: p.pf, gd: p.gd, ms: p.ms, cb: p.combo, co: p.coins, o: p.outfit, gl: p.glasses || 0 })),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}
function rand(a, b) { return a + Math.random() * (b - a); }

module.exports = { VallamRoom };
