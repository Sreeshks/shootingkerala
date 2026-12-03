"use strict";
/* Gotti kali (marbles), 2 to 6 players, solo or Team Thenga vs Team Manga.
   13 marbles sit in a cross inside a chalk ring. On your turn you flick your shooter marble from
   your spot on the outer line. Every marble that ends up outside the ring is yours, and then you
   shoot again from wherever your shooter stopped (up to 3 shots in a row). Miss, and the next player goes. When the ring
   is empty a new round starts; after 3 rounds (each started by a different player), whoever
   (or whichever team) has the most marbles wins.
   The server runs the shared physics; phones replay the same shot with the same engine. */
const SK = require("../shared/map.js");
const { GOTTI } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini", "Chandu", "Kunjumon"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#457b9d", "#8338ec", "#ff006e"];
const TEAM_COLORS = { T: ["#2f9e5b", "#7bc96f", "#1f6e3f"], M: ["#f2a03a", "#f7c66b", "#c97a1c"] };
const SEATS_FOR = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
const RESULTS_MS = 12000;
const COINS = [40, 20, 10];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clone = (ps) => ps.map((p) => ({ ...p }));

class GottiRoom {
  constructor(code, { bots = false, isPublic = false, teams = false } = {}) {
    this.code = code;
    this.mode = "gotti";
    this.map = { id: "gotti" };
    this.cap = 6;
    this.bots = bots;
    this.isPublic = isPublic;
    this.teams = !!teams;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.phase = "waiting";
    this.pot = GOTTI.pot();
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }
  list() { return [...this.players.values()].sort((a, b) => a.seat - b.seat); }
  teamCounts() { const n = { T: 0, M: 0 }; for (const p of this.players.values()) if (p.team) n[p.team]++; return n; }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false, team = null }) {
    if (this.players.size >= this.cap) return null;
    let tm = null;
    if (this.teams) { const n = this.teamCounts(); tm = (team === "T" || team === "M") && n[team] < 3 ? team : n.T <= n.M ? "T" : "M"; }
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, team: tm, seat: 0, order: this.nextId++,
      color: tm ? TEAM_COLORS[tm][this.teamCounts()[tm] % 3] : COLORS[this.players.size % COLORS.length],
      outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses),
      got: 0, coins: 0, points: 0, aim: [0, -Math.PI / 2, 0], shot: null, joinedAt: Date.now(),
    };
    this.players.set(id, p);
    this.reseat();
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  // spread everyone round the ring (teams alternate)
  reseat() {
    let l = [...this.players.values()].sort((a, b) => a.order - b.order);
    if (this.teams) {
      const T = l.filter((p) => p.team === "T"), M = l.filter((p) => p.team === "M");
      l = []; for (let i = 0; i < Math.max(T.length, M.length); i++) { if (T[i]) l.push(T[i]); if (M[i]) l.push(M[i]); }
    }
    const seats = SEATS_FOR[Math.max(2, l.length)] || SEATS_FOR[6];
    l.forEach((p, i) => { p.seat = seats[i]; });
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.phase !== "playing") this.reseat();
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
    if (this.turn === id) { this.turn = null; this.nextTurn(Date.now()); }
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object" || this.turn !== id) return;
    const num = (v) => typeof v === "number" && Number.isFinite(v);
    if (Array.isArray(inp.aim) && inp.aim.length === 3 && inp.aim.every(num)) p.aim = [Math.max(-1, Math.min(1, inp.aim[0])), inp.aim[1], Math.max(0, Math.min(1, inp.aim[2]))];
    if (inp.shot && num(inp.shot.sx) && num(inp.shot.ang) && num(inp.shot.pow)) p.shot = inp.shot;
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    const want = Math.max(this.teams ? 4 : 3, this.humans + 1);
    while (this.players.size < Math.min(this.cap, want)) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      if (!this.addPlayer({ id: `bot-${this.nextId}`, name, district: pick(SK.DISTRICTS), bot: true })) break;
    }
  }

  // ---------- game ----------
  startGame(now) {
    this.phase = "playing";
    this.results = null;
    this.pot = GOTTI.pot();
    this.reseat();
    for (const p of this.players.values()) Object.assign(p, { got: 0, coins: 0, points: 0, shot: null });
    this.round = 1;
    this.turn = this.list()[0].id;
    this.from = null; this.shots = 0; // shooter rest spot when shooting again
    this.animEndsAt = now + 1200;
    this.turnEndsAt = this.animEndsAt + GOTTI.TURN_MS;
    this.emit({ type: "game_start", first: this.turn });
  }

  startPos(p, sx) { return this.from ? this.from : GOTTI.linePos(p.seat, Math.max(-1, Math.min(1, sx))); }

  shoot(p, sx, ang, pow, now) {
    pow = Math.max(0.05, Math.min(1, pow));
    const [x, y] = this.startPos(p, sx);
    const vx = Math.cos(ang) * pow * GOTTI.MAX_V, vy = Math.sin(ang) * pow * GOTTI.MAX_V;
    const ps = this.pot.map((m) => ({ ...m }));
    const shooter = { id: 100 + p.seat, k: "s", x, y, vx, vy, r: GOTTI.SR, m: 1.6, in: false };
    ps.push(shooter);
    const start = ps.map((q) => [q.id, q.x, q.y]);
    const steps = GOTTI.run(ps);
    const got = ps.filter((q) => q.k === "m" && GOTTI.outside(q)).map((q) => q.id);
    this.pot = ps.filter((q) => q.k === "m" && !got.includes(q.id)).map((q) => ({ ...q, vx: 0, vy: 0 }));
    p.got += got.length; p.points += got.length * 50;
    const dur = Math.round((steps / 240) * 1000);
    this.shots = (this.shots || 0) + 1;
    const again = got.length > 0 && this.pot.length > 0 && this.shots < 3;
    this.emit({ type: "gshot", id: p.id, start, vx, vy, steps, dur, got, again, rest: [shooter.x, shooter.y] });
    this.animEndsAt = now + dur + 700;
    if (!this.pot.length) {
      if (this.round < 3) {
        // next round: a fresh cross of marbles, the next player starts
        this.round++;
        this.pot = GOTTI.pot();
        const l = this.list();
        this.turn = l[(this.round - 1) % l.length].id; this.from = null; this.shots = 0;
        this.animEndsAt += 1500;
        this.turnEndsAt = this.animEndsAt + GOTTI.TURN_MS;
        this.emit({ type: "g_round", round: this.round, first: this.turn });
        return;
      }
      this.endAt = this.animEndsAt; this.turn = null; return;
    }
    if (again) { this.from = [shooter.x, shooter.y]; this.turnEndsAt = this.animEndsAt + GOTTI.TURN_MS; }
    else this.nextTurn(now);
  }

  nextTurn(now) {
    if (this.phase !== "playing") return;
    const l = this.list();
    if (!l.length) { this.turn = null; return; }
    const cur = this.players.get(this.turn);
    const i = cur ? l.indexOf(cur) : -1;
    this.turn = l[(i + 1) % l.length].id;
    this.from = null; this.shots = 0;
    this.turnEndsAt = Math.max(now, this.animEndsAt) + GOTTI.TURN_MS;
  }

  endGame(now) {
    this.phase = "results";
    this.phaseEndsAt = now + RESULTS_MS;
    const l = this.list();
    let winnerTeam = null;
    if (this.teams) {
      const sum = (t) => l.filter((p) => p.team === t).reduce((a, p) => a + p.got, 0);
      winnerTeam = sum("T") > sum("M") ? "T" : sum("M") > sum("T") ? "M" : null;
    }
    const ranked = [...l].sort((a, b) => b.got - a.got || a.order - b.order);
    ranked.forEach((p, i) => { p.place = i + 1; p.coins = (COINS[i] || 5) + p.got * 2 + (winnerTeam && p.team === winnerTeam ? 15 : 0); });
    this.results = { mode: "gotti", winnerTeam, players: ranked.map((p) => ({ id: p.id, place: p.place, name: p.name, district: p.district, color: p.color, bot: p.bot, team: p.team, got: p.got, coins: p.coins })) };
    this.emit({ type: "match_end", results: this.results });
    this.endAt = 0;
  }

  // ---------- bots ----------
  // line up marble -> straight out of the ring, then test the best few with the real physics
  botShot(p) {
    const cands = [];
    const sxs = this.from ? [0] : [-1, -0.5, 0, 0.5, 1];
    for (const m of this.pot) for (const sx of sxs) {
      const [bx, by] = this.startPos(p, sx);
      const out = Math.hypot(m.x, m.y) > 5 ? [m.x / Math.hypot(m.x, m.y), m.y / Math.hypot(m.x, m.y)] : [Math.cos(Math.atan2(m.y - by, m.x - bx)), Math.sin(Math.atan2(m.y - by, m.x - bx))];
      const gx = m.x - out[0] * (m.r + GOTTI.SR), gy = m.y - out[1] * (m.r + GOTTI.SR);
      cands.push({ sx, ang: Math.atan2(gy - by, gx - bx), score: -Math.hypot(gx - bx, gy - by) / 400 + (Math.hypot(m.x, m.y) / GOTTI.RING) });
      cands.push({ sx, ang: Math.atan2(m.y - by, m.x - bx), score: -Math.hypot(m.x - bx, m.y - by) / 400 });
    }
    cands.sort((a, b) => b.score - a.score);
    let best = null, bs = -Infinity;
    for (const c of cands.slice(0, 8)) for (const pow of [0.55, 0.75, 0.95]) {
      const ps = clone(this.pot), [x, y] = this.startPos(p, c.sx);
      ps.push({ id: 999, k: "s", x, y, vx: Math.cos(c.ang) * pow * GOTTI.MAX_V, vy: Math.sin(c.ang) * pow * GOTTI.MAX_V, r: GOTTI.SR, m: 1.6, in: false });
      GOTTI.run(ps, null, 240 * 5);
      const s = ps[ps.length - 1];
      const sc = ps.filter((q) => q.k === "m" && GOTTI.outside(q)).length * 100 - Math.hypot(s.x, s.y) / 50 + Math.random() * 5;
      if (sc > bs) { bs = sc; best = { ...c, pow }; }
    }
    best.ang += (Math.random() - 0.5) * 0.14; // good, not perfect
    best.pow = Math.min(1, best.pow * (0.85 + Math.random() * 0.3));
    return best;
  }

  tick() {
    const now = Date.now();
    this.balanceBots();
    if (this.phase === "waiting") {
      if (this.players.size >= 2) { if (!this.startAt) this.startAt = now + 2500; if (now >= this.startAt) { this.startAt = 0; this.startGame(now); } }
      else this.startAt = 0;
      return;
    }
    if (this.phase === "results") { if (now >= this.phaseEndsAt) { this.phase = "waiting"; this.startAt = now + 1500; } return; }
    if (this.endAt) { if (now >= this.endAt) this.endGame(now); return; }
    if (this.players.size < 2) { this.phase = "waiting"; return; }
    if (!this.turn || !this.players.get(this.turn)) { this.nextTurn(now); if (!this.turn) return; }
    const p = this.players.get(this.turn);
    if (now < this.animEndsAt) { p.shot = null; return; }
    if (p.bot) {
      if (!this.botAt) { this.botAt = now + 800 + Math.random() * 800; this.botPlan = this.botShot(p); p.aim = [this.botPlan.sx, this.botPlan.ang, this.botPlan.pow]; }
      if (now >= this.botAt) { this.botAt = 0; const b = this.botPlan; this.shoot(p, b.sx, b.ang, b.pow, now); }
    } else if (p.shot) { const sh = p.shot; p.shot = null; this.shoot(p, sh.sx, sh.ang, sh.pow, now); }
    else if (now >= this.turnEndsAt) { const b = this.botShot(p); this.shoot(p, b.sx, b.ang, b.pow * 0.8, now); }
  }

  snapshot() {
    const now = Date.now();
    const turnP = this.players.get(this.turn);
    const snap = {
      t: now, code: this.code, mode: "gotti", map: "gotti", phase: this.phase, teams: this.teams,
      turn: this.turn, round: this.round || 1, from: this.from ? this.from.map((v) => +v.toFixed(2)) : null,
      turnLeft: this.turn ? Math.max(0, this.turnEndsAt - now) : 0, animLeft: Math.max(0, (this.animEndsAt || 0) - now),
      startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      aim: turnP ? turnP.aim.map((v) => +v.toFixed(3)) : null,
      pot: this.pot.map((m) => [m.id, +m.x.toFixed(2), +m.y.toFixed(2)]),
      players: this.list().map((p) => ({ id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, st: p.seat, tm: p.team || undefined, got: p.got, co: p.coins, pt: p.points, o: p.outfit, gl: p.glasses || 0 })),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { GottiRoom };
