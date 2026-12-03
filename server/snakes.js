"use strict";
/* Paambum Koniyum (snakes & ladders), turn based, solo or Team Thenga vs Team Manga.
   The server rolls the dice and decides every move. Each roll is sent as one event the client
   animates (dice, hops, ladder climb or snake slide); the server waits that long before the next turn.
   Rules: roll a 6 and you roll again (three 6s in a row and the turn is lost), you need the exact
   number to land on 100, chakka squares give +5 coins. In team mode a player who has finished keeps
   rolling for a teammate, and the first team with everyone home wins. */
const SK = require("../shared/map.js");
const { SNL } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Chandu", "Ammini", "Kunjumon", "Pappan", "Sasi"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#457b9d", "#8338ec", "#ff006e"];
const TEAM_COLORS = { T: ["#2f9e5b", "#7bc96f", "#1f6e3f"], M: ["#f2a03a", "#f7c66b", "#c97a1c"] };
const BOT_TARGET = 4;
const RESULTS_MS = 12000;
const COINS = [50, 30, 20, 10];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class SnakesRoom {
  constructor(code, { bots = false, isPublic = false, teams = false } = {}) {
    this.code = code;
    this.mode = "snakes";
    this.map = { id: "board" };
    this.cap = SNL.MAX;
    this.bots = bots;
    this.isPublic = isPublic;
    this.teams = !!teams;
    this.players = new Map();
    this.order = [];
    this.events = [];
    this.nextId = 1;
    this.colorIdx = 0;
    this.phase = "waiting";
    this.results = null;
    this.turn = null;
    this.turnEndsAt = 0;
    this.animEndsAt = 0;
    this.sixes = 0;
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }

  teamCounts() { const n = { T: 0, M: 0 }; for (const p of this.players.values()) if (p.team) n[p.team]++; return n; }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false, team = null }) {
    let tm = null;
    if (this.teams) {
      const n = this.teamCounts();
      tm = (team === "T" || team === "M") && n[team] < SNL.MAX / 2 ? team : n.T <= n.M ? "T" : "M";
    }
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, team: tm,
      color: tm ? TEAM_COLORS[tm][this.teamCounts()[tm] % 3] : COLORS[this.colorIdx++ % COLORS.length],
      outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses),
      pos: 0, done: false, place: 0, coins: 0, points: 0, rolls: 0, ladders: 0, snakes: 0,
      wantRoll: false, joinedAt: Date.now(),
    };
    this.players.set(id, p);
    this.order.push(id);
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    const i = this.order.indexOf(id);
    if (i >= 0) this.order.splice(i, 1);
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
    if (this.turn === id) { this.turn = null; this.nextTurn(Date.now(), true); }
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (p && !p.bot && inp && inp.roll) p.wantRoll = true;
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    const want = Math.min(SNL.MAX, Math.max(BOT_TARGET, this.humans + 1));
    while (this.players.size < want) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true });
    }
    while (this.players.size > want) {
      const bot = [...this.players.values()].reverse().find((p) => p.bot);
      if (!bot) break;
      this.removePlayer(bot.id);
    }
  }

  // ---------- game flow ----------
  startGame(now) {
    this.phase = "playing";
    this.results = null;
    this.sixes = 0;
    // order: alternate teams in team mode, otherwise in joining order
    let ids = [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt).map((p) => p.id);
    if (this.teams) {
      const T = ids.filter((id) => this.players.get(id).team === "T"), M = ids.filter((id) => this.players.get(id).team === "M");
      ids = [];
      for (let i = 0; i < Math.max(T.length, M.length); i++) { if (T[i]) ids.push(T[i]); if (M[i]) ids.push(M[i]); }
    }
    this.order = ids;
    for (const p of this.players.values()) Object.assign(p, { pos: 0, done: false, place: 0, coins: 0, points: 0, rolls: 0, ladders: 0, snakes: 0, wantRoll: false });
    // testing aid: SNAKES_START=90 starts everyone near the end
    if (Number(process.env.SNAKES_START) > 0) for (const p of this.players.values()) p.pos = Math.min(99, Number(process.env.SNAKES_START));
    this.turn = this.order[0];
    this.turnEndsAt = now + SNL.TURN_MS;
    this.animEndsAt = now + 1200;
    this.emit({ type: "game_start", first: this.turn });
  }

  // who actually moves when `p` rolls: themselves, or (team mode, already home) a teammate still playing
  moverFor(p) {
    if (!p.done) return p;
    if (!this.teams) return null;
    return [...this.players.values()].find((q) => q.team === p.team && !q.done) || null;
  }

  nextTurn(now, skipSame = false) {
    if (this.phase !== "playing" || !this.order.length) return;
    let i = this.order.indexOf(this.turn);
    for (let k = 0; k < this.order.length; k++) {
      i = (i + 1) % this.order.length;
      const p = this.players.get(this.order[i]);
      if (p && this.moverFor(p)) { this.turn = p.id; this.sixes = 0; this.turnEndsAt = Math.max(now, this.animEndsAt) + SNL.TURN_MS; return; }
    }
    void skipSame;
    this.turn = null;
  }

  roll(p, now) {
    const mover = this.moverFor(p);
    if (!mover) return;
    const d = 1 + Math.floor(Math.random() * 6);
    p.rolls++;
    this.sixes = d === 6 ? this.sixes + 1 : 0;
    const from = mover.pos;
    let to = from, end = from, via = null, over = false, lost = false;
    if (this.sixes === 3) { lost = true; }
    else if (from + d > 100) { over = true; }
    else {
      to = from + d; end = to;
      if (SNL.ladders[to]) { via = "ladder"; end = SNL.ladders[to]; mover.ladders++; }
      else if (SNL.snakes[to]) { via = "snake"; end = SNL.snakes[to]; mover.snakes++; }
    }
    const steps = to - from;
    const dur = SNL.animMs(steps, via);
    mover.pos = end;
    let bonus = 0;
    if (SNL.chakka.includes(end)) { bonus = 5; mover.coins += 5; }
    this.emit({ type: "roll", id: p.id, mover: mover.id, d, from, to, end, via, over, lost, bonus, dur });
    this.animEndsAt = now + dur;
    if (end === 100) this.finish(mover, now + dur);
    if (this.checkEnd(now + dur)) return;
    // a 6 rolls again (unless that was the third one)
    if (d === 6 && !lost && !over && this.moverFor(p)) { this.turnEndsAt = this.animEndsAt + SNL.TURN_MS; return; }
    this.nextTurn(now);
  }

  finish(p, at) {
    p.done = true;
    const place = [...this.players.values()].filter((q) => q.done).length;
    p.place = place;
    const c = COINS[place - 1] || 5;
    p.coins += c; p.points += 1000 - place * 100;
    this.emit({ type: "home", id: p.id, name: p.name, place, coins: c, at });
  }

  checkEnd(at) {
    const list = [...this.players.values()];
    let over = false, winner = null;
    if (this.teams) {
      for (const t of ["T", "M"]) {
        const team = list.filter((p) => p.team === t);
        if (team.length && team.every((p) => p.done)) { over = true; winner = t; break; }
      }
    } else {
      const left = list.filter((p) => !p.done).length;
      over = list.length > 0 && (left <= 1 || list.length === 1 && left === 0);
    }
    if (!over) return false;
    this.endAt = at;
    this.winnerTeam = winner;
    this.turn = null;
    return true;
  }

  endGame(now) {
    this.phase = "results";
    this.phaseEndsAt = now + RESULTS_MS;
    const list = [...this.players.values()];
    // everyone still on the board is placed by how far they got
    let place = list.filter((p) => p.done).length;
    for (const p of list.filter((q) => !q.done).sort((a, b) => b.pos - a.pos)) { p.place = ++place; p.points += p.pos; }
    if (this.teams && this.winnerTeam) for (const p of list) if (p.team === this.winnerTeam) { p.coins += 20; p.points += 200; }
    this.results = {
      mode: "snakes", winnerTeam: this.winnerTeam || null,
      players: list.sort((a, b) => a.place - b.place).map((p) => ({ id: p.id, place: p.place, name: p.name, district: p.district, color: p.color, bot: p.bot, team: p.team, pos: p.pos, coins: p.coins, points: p.points, ladders: p.ladders, snakes: p.snakes })),
    };
    this.emit({ type: "match_end", results: this.results });
    this.endAt = 0;
  }

  tick() {
    const now = Date.now();
    this.balanceBots();
    if (this.phase === "waiting") {
      if (this.players.size >= 2) { if (!this.startAt) this.startAt = now + 2500; if (now >= this.startAt) { this.startAt = 0; this.startGame(now); } }
      else this.startAt = 0;
      return;
    }
    if (this.phase === "results") {
      for (const p of this.players.values()) p.wantRoll = false;
      if (now >= this.phaseEndsAt) { this.phase = "waiting"; this.startAt = now + 1500; }
      return;
    }
    if (this.endAt) { if (now >= this.endAt) this.endGame(now); return; }
    if (this.players.size < 2) { this.phase = "waiting"; return; }
    if (!this.turn || !this.players.get(this.turn)) { this.nextTurn(now); if (!this.turn) return; }
    const p = this.players.get(this.turn);
    if (now < this.animEndsAt) { if (!p.bot) p.wantRoll = false; return; }
    if (p.bot) {
      if (!this.botAt) this.botAt = now + 500 + Math.random() * 700;
      if (now >= this.botAt) { this.botAt = 0; this.roll(p, now); }
    } else if (p.wantRoll || now >= this.turnEndsAt) {
      p.wantRoll = false;
      this.roll(p, now);
    }
    for (const q of this.players.values()) if (q.id !== this.turn) q.wantRoll = false;
  }

  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "snakes", map: "board", phase: this.phase, teams: this.teams,
      turn: this.turn, turnLeft: this.turn ? Math.max(0, this.turnEndsAt - now) : 0, animLeft: Math.max(0, this.animEndsAt - now),
      startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      players: [...this.players.values()].map((p) => ({ id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, tm: p.team || undefined, pos: p.pos, dn: p.done ? 1 : 0, pl: p.place, co: p.coins, pt: p.points, o: p.outfit, gl: p.glasses || 0 })),
      order: this.order,
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { SnakesRoom };
