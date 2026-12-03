"use strict";
/* Ludo, 2 to 4 players, solo or teams (partners sit opposite: Red+Yellow vs Green+Blue).
   Rules: a 6 brings a token out; 6, a capture or getting a token home gives another roll; three 6s
   in a row lose the turn; capturing sends the other token back to its yard (not on the star/start
   squares, and never a teammate's); a token needs the exact roll to get home.
   Solo: the first player with all four tokens home wins and the rest are ranked by progress.
   Teams: the first team with all eight tokens home wins. */
const SK = require("../shared/map.js");
const { LUDO } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini", "Chandu", "Kunjumon"];
const SEAT_ORDER = [0, 2, 1, 3]; // first two players sit opposite each other
const TEAM_OF = ["T", "M", "T", "M"];
const RESULTS_MS = 12000;
const COINS = [60, 30, 15, 5];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class LudoRoom {
  constructor(code, { bots = false, isPublic = false, teams = false } = {}) {
    this.code = code;
    this.mode = "ludo";
    this.map = { id: "ludo" };
    this.cap = 4;
    this.bots = bots;
    this.isPublic = isPublic;
    this.teams = !!teams;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.phase = "waiting";
    this.turn = null;
    this.state = "roll";
    this.legal = [];
    this.d = 0;
    this.sixes = 0;
    this.animEndsAt = 0;
    this.turnEndsAt = 0;
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }

  freeSeat(team) {
    const used = new Set([...this.players.values()].map((p) => p.seat));
    const order = team ? SEAT_ORDER.filter((s) => TEAM_OF[s] === team) : SEAT_ORDER;
    return order.find((s) => !used.has(s)) ?? SEAT_ORDER.find((s) => !used.has(s));
  }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false, team = null }) {
    const seat = this.freeSeat(this.teams && (team === "T" || team === "M") ? team : null);
    if (seat == null) return null;
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, seat, team: this.teams ? TEAM_OF[seat] : null,
      color: LUDO.SEATS[seat].color, outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses),
      tk: [-1, -1, -1, -1], done: false, place: 0, coins: 0, points: 0, caps: 0,
      wantRoll: false, wantPick: -1, joinedAt: Date.now(),
    };
    this.players.set(id, p);
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
    if (this.turn === id) { this.turn = null; this.nextTurn(Date.now()); }
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp) return;
    if (inp.roll) p.wantRoll = true;
    if (Number.isInteger(inp.pick) && inp.pick >= 0 && inp.pick < 4) p.wantPick = inp.pick;
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    const want = 4;
    while (this.players.size < want) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      if (!this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true })) break;
    }
  }

  seated() { return [...this.players.values()].sort((a, b) => a.seat - b.seat); }

  startGame(now) {
    this.phase = "playing";
    this.results = null;
    for (const p of this.players.values()) Object.assign(p, { tk: [-1, -1, -1, -1], done: false, place: 0, coins: 0, points: 0, caps: 0, wantRoll: false, wantPick: -1 });
    if (Number(process.env.LUDO_START) > 0) for (const p of this.players.values()) p.tk = [Number(process.env.LUDO_START), 55, 55, 55]; // testing aid
    const first = this.seated()[0];
    this.turn = first.id;
    this.state = "roll"; this.sixes = 0;
    this.animEndsAt = now + 1200;
    this.turnEndsAt = this.animEndsAt + LUDO.TURN_MS;
    this.emit({ type: "game_start", first: first.id });
  }

  // ---------- rules ----------
  legalMoves(p, d) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const t = p.tk[i];
      if (t === LUDO.END) continue;
      if (t < 0) { if (d === 6) out.push(i); continue; }
      if (t + d <= LUDO.END) out.push(i);
    }
    return out;
  }

  // opponent tokens on a track square
  tokensAt(trackIdx) {
    const out = [];
    for (const q of this.players.values()) for (let i = 0; i < 4; i++) if (LUDO.trackIdx(q.seat, q.tk[i]) === trackIdx) out.push([q, i]);
    return out;
  }

  // a bot (or a timed-out player) picks: capture > get home > come out > move the token furthest along, avoiding danger
  bestMove(p, d, legal) {
    let best = legal[0], bs = -Infinity;
    for (const i of legal) {
      const from = p.tk[i], to = from < 0 ? 0 : from + d;
      let sc = to / 10;
      if (to === LUDO.END) sc += 50;
      if (from < 0) sc += 30;
      const ti = LUDO.trackIdx(p.seat, to);
      if (ti >= 0 && !LUDO.SAFE.includes(ti)) {
        const enemies = this.tokensAt(ti).filter(([q]) => q !== p && !(this.teams && q.team === p.team));
        if (enemies.length) sc += 60;
      }
      if (ti >= 0 && LUDO.SAFE.includes(ti)) sc += 8;
      if (to > 50) sc += 12;
      sc += Math.random() * 3;
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }

  roll(p, now) {
    const d = 1 + Math.floor(Math.random() * 6);
    this.d = d;
    this.sixes = d === 6 ? this.sixes + 1 : 0;
    const lost = this.sixes === 3;
    const legal = lost ? [] : this.legalMoves(p, d);
    this.legal = legal;
    this.emit({ type: "lroll", id: p.id, d, legal, lost });
    this.animEndsAt = now + LUDO.DICE_MS;
    if (!legal.length) {
      this.animEndsAt += 500;
      this.nextTurn(now);
      return;
    }
    this.state = "pick";
    this.turnEndsAt = this.animEndsAt + LUDO.TURN_MS;
    p.wantPick = -1;
  }

  move(p, i, now) {
    const d = this.d, from = p.tk[i], to = from < 0 ? 0 : from + d;
    p.tk[i] = to;
    const caps = [];
    const ti = LUDO.trackIdx(p.seat, to);
    if (ti >= 0 && !LUDO.SAFE.includes(ti)) {
      for (const [q, j] of this.tokensAt(ti)) {
        if (q === p || (this.teams && q.team === p.team)) continue;
        caps.push([q.id, j, q.tk[j]]);
        q.tk[j] = -1;
      }
    }
    if (caps.length) { p.caps += caps.length; p.points += 50 * caps.length; p.coins += 2 * caps.length; }
    const home = to === LUDO.END;
    if (home) p.points += 100;
    const steps = from < 0 ? 0 : d;
    const dur = (from < 0 ? LUDO.OUT_MS : 0) + LUDO.moveMs(steps, caps.length);
    this.emit({ type: "lmove", id: p.id, t: i, from, to, caps, home, dur });
    this.animEndsAt = now + dur;
    if (p.tk.every((t) => t === LUDO.END) && !p.done) this.finish(p, now + dur);
    if (this.checkEnd(now + dur)) return;
    // bonus roll for a 6, a capture or a token reaching home
    if (!p.done && (d === 6 || caps.length || home)) { this.state = "roll"; this.turnEndsAt = this.animEndsAt + LUDO.TURN_MS; if (d !== 6) this.sixes = 0; return; }
    this.nextTurn(now);
  }

  finish(p, at) {
    p.done = true;
    p.place = [...this.players.values()].filter((q) => q.done).length;
    const c = COINS[p.place - 1] || 5;
    p.coins += c; p.points += 1000 - p.place * 100;
    this.emit({ type: "home_all", id: p.id, name: p.name, place: p.place, coins: c, at });
  }

  checkEnd(at) {
    const list = [...this.players.values()];
    let over = false, winner = null;
    if (this.teams) {
      for (const t of ["T", "M"]) {
        const team = list.filter((p) => p.team === t);
        if (team.length && team.every((p) => p.done)) { over = true; winner = t; }
      }
    } else over = list.some((p) => p.done) || list.length < 2;
    if (!over) return false;
    this.endAt = at; this.winnerTeam = winner; this.turn = null;
    return true;
  }

  endGame(now) {
    this.phase = "results";
    this.phaseEndsAt = now + RESULTS_MS;
    const list = [...this.players.values()];
    const prog = (p) => p.tk.reduce((a, t) => a + Math.max(0, t), 0);
    let place = list.filter((p) => p.done).length;
    for (const p of list.filter((q) => !q.done).sort((a, b) => prog(b) - prog(a))) { p.place = ++place; p.coins += COINS[p.place - 1] || 0; p.points += prog(p); }
    if (this.teams && this.winnerTeam) for (const p of list) if (p.team === this.winnerTeam) { p.coins += 20; p.points += 200; }
    this.results = {
      mode: "ludo", winnerTeam: this.winnerTeam || null,
      players: list.sort((a, b) => a.place - b.place).map((p) => ({ id: p.id, place: p.place, name: p.name, district: p.district, color: p.color, seat: p.seat, bot: p.bot, team: p.team, home: p.tk.filter((t) => t === LUDO.END).length, caps: p.caps, coins: p.coins, points: p.points })),
    };
    this.emit({ type: "match_end", results: this.results });
    this.endAt = 0;
  }

  nextTurn(now) {
    if (this.phase !== "playing") return;
    const seats = this.seated();
    if (!seats.length) { this.turn = null; return; }
    const cur = this.players.get(this.turn);
    let idx = cur ? seats.indexOf(cur) : -1;
    for (let k = 0; k < seats.length; k++) {
      idx = (idx + 1) % seats.length;
      if (!seats[idx].done) { this.turn = seats[idx].id; break; }
    }
    this.state = "roll"; this.sixes = 0; this.legal = [];
    this.turnEndsAt = Math.max(now, this.animEndsAt) + LUDO.TURN_MS;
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
    for (const q of this.players.values()) if (q !== p) { q.wantRoll = false; q.wantPick = -1; }
    if (now < this.animEndsAt) { p.wantRoll = false; return; }
    if (this.state === "roll") {
      if (p.bot) { if (!this.botAt) this.botAt = now + 450 + Math.random() * 600; if (now >= this.botAt) { this.botAt = 0; this.roll(p, now); } }
      else if (p.wantRoll || now >= this.turnEndsAt) { p.wantRoll = false; this.roll(p, now); }
    } else if (this.state === "pick") {
      let choice = -1;
      if (this.legal.length === 1) choice = this.legal[0];
      else if (p.bot) { if (!this.botAt) this.botAt = now + 350 + Math.random() * 500; if (now >= this.botAt) { this.botAt = 0; choice = this.bestMove(p, this.d, this.legal); } }
      else if (this.legal.includes(p.wantPick)) choice = p.wantPick;
      else if (now >= this.turnEndsAt) choice = this.bestMove(p, this.d, this.legal);
      if (choice >= 0) { p.wantPick = -1; this.legal = []; this.move(p, choice, now); }
    }
  }

  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "ludo", map: "ludo", phase: this.phase, teams: this.teams,
      turn: this.turn, state: this.state, d: this.d, legal: this.state === "pick" ? this.legal : [],
      turnLeft: this.turn ? Math.max(0, this.turnEndsAt - now) : 0, animLeft: Math.max(0, this.animEndsAt - now),
      startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      players: this.seated().map((p) => ({ id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, tm: p.team || undefined, st: p.seat, tk: p.tk, dn: p.done ? 1 : 0, pl: p.place, co: p.coins, pt: p.points, o: p.outfit, gl: p.glasses || 0 })),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { LudoRoom };
