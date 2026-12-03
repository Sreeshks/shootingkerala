"use strict";
/* Carrom, 2 players (opposite) or 2 vs 2 teams (partners opposite).
   Seats 0 and 2 play White, seats 1 and 3 play Black. On your turn you slide the striker along your
   baseline and flick it. Pocket your own coin or the queen and you go again.
   Queen: after pocketing it you must "cover" it by pocketing one of your coins in the next shot,
   otherwise it goes back to the centre. Pocketing the striker is a foul: you lose the turn and one
   of your pocketed coins comes back. First side to pocket all 9 coins (with the queen covered) wins.
   The server runs the shared physics; phones replay the same shot with the same engine. */
const SK = require("../shared/map.js");
const { CARROM } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini"];
const COLORS = ["#e9e2cf", "#2b2b2b"];
const RESULTS_MS = 13000;
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clone = (ps) => ps.map((p) => ({ ...p }));

class CarromRoom {
  constructor(code, { bots = false, isPublic = false, teams = false } = {}) {
    this.code = code;
    this.mode = "carrom";
    this.map = { id: "carrom" };
    this.teams = !!teams;
    this.cap = this.teams ? 4 : 2;
    this.bots = bots;
    this.isPublic = isPublic;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.phase = "waiting";
    this.pieces = CARROM.setup();
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }
  seatsOrder() { return this.teams ? [0, 1, 2, 3] : [0, 2]; }
  // 2 players: seat 0 White, seat 2 Black; teams: partners 0+2 White, 1+3 Black
  colorOf(seat) { return this.teams ? (seat % 2 === 0 ? "w" : "b") : seat === 0 ? "w" : "b"; }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false, team = null }) {
    const used = new Set([...this.players.values()].map((p) => p.seat));
    let seats = this.seatsOrder();
    if (this.teams && (team === "T" || team === "M")) seats = seats.filter((s) => (team === "T") === (s % 2 === 0)).concat(seats);
    const seat = seats.find((s) => !used.has(s));
    if (seat == null) return null;
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, seat, color: COLORS[this.colorOf(seat) === "w" ? 0 : 1], side: this.colorOf(seat), team: this.teams ? (seat % 2 === 0 ? "T" : "M") : null,
      outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses), coins: 0, points: 0, pocketed: 0, fouls: 0,
      aim: [0, -Math.PI / 2, 0], shot: null, joinedAt: Date.now(),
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
    if (!p || p.bot || !inp || typeof inp !== "object" || this.turn !== id) return;
    const num = (v) => typeof v === "number" && Number.isFinite(v);
    if (Array.isArray(inp.aim) && inp.aim.length === 3 && inp.aim.every(num)) p.aim = [Math.max(-CARROM.SLIDE, Math.min(CARROM.SLIDE, inp.aim[0])), inp.aim[1], Math.max(0, Math.min(1, inp.aim[2]))];
    if (inp.shot && num(inp.shot.sx) && num(inp.shot.ang) && num(inp.shot.pow)) p.shot = inp.shot;
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    while (this.players.size < this.cap) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      if (!this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true })) break;
    }
  }

  // ---------- game ----------
  startGame(now) {
    this.phase = "playing";
    this.results = null;
    this.pieces = CARROM.setup();
    this.queen = { by: null, pending: null }; // covered by side / waiting for cover by player id
    for (const p of this.players.values()) Object.assign(p, { coins: 0, points: 0, pocketed: 0, fouls: 0, shot: null });
    const first = [...this.players.values()].sort((a, b) => a.seat - b.seat)[0];
    this.turn = first.id;
    this.placeStriker(first);
    this.animEndsAt = now + 1200;
    this.turnEndsAt = this.animEndsAt + CARROM.TURN_MS;
    this.emit({ type: "game_start", first: first.id });
  }

  striker() { return this.pieces[0]; }
  placeStriker(p) { const s = this.striker(), [x, y] = CARROM.baseline(p.seat, 0); Object.assign(s, { x, y, vx: 0, vy: 0, in: false }); p.aim = [0, Math.atan2(-y, -x), 0]; }

  // put a coin back near the centre, on the first free spot
  returnToCentre(piece) {
    for (let r = 0; r < 200; r += 6) for (let a = 0; a < Math.PI * 2; a += 0.5) {
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (this.pieces.every((q) => q === piece || q.in || (q.x - x) ** 2 + (q.y - y) ** 2 > (q.r + piece.r + 1) ** 2)) { Object.assign(piece, { x, y, vx: 0, vy: 0, in: false }); return; }
    }
  }

  shoot(p, sx, ang, pow, now) {
    sx = Math.max(-CARROM.SLIDE, Math.min(CARROM.SLIDE, sx));
    pow = Math.max(0.05, Math.min(1, pow));
    const s = this.striker();
    const [x, y] = CARROM.baseline(p.seat, sx);
    // the striker can't start on top of a coin: nudge along the baseline
    Object.assign(s, { x, y, in: false });
    const vx = Math.cos(ang) * pow * CARROM.MAX_V, vy = Math.sin(ang) * pow * CARROM.MAX_V;
    s.vx = vx; s.vy = vy;
    const start = this.pieces.filter((q) => !q.in).map((q) => [q.id, q.x, q.y]);
    const pocketed = [];
    const steps = CARROM.run(this.pieces, (t, a) => { if (t === "pocket") pocketed.push(a.id); });
    const dur = Math.round((steps / 240) * 1000);
    const res = this.rules(p, pocketed);
    this.emit({ type: "cshot", id: p.id, seat: p.seat, start, vx, vy, steps, dur, pocketed, ...res.ev });
    this.animEndsAt = now + dur + 700;
    if (this.checkWin(now + dur + 700)) return;
    if (res.again) { this.placeStriker(p); this.turnEndsAt = this.animEndsAt + CARROM.TURN_MS; }
    else this.nextTurn(now);
  }

  rules(p, pocketed) {
    const mine = p.side, other = mine === "w" ? "b" : "w";
    const kinds = pocketed.map((id) => this.pieces.find((q) => q.id === id).k);
    const foul = kinds.includes("s");
    const own = kinds.filter((k) => k === mine).length, opp = kinds.filter((k) => k === other).length;
    const queenNow = kinds.includes("q");
    const ev = { foul, own, opp, queen: null };
    // the queen was waiting for a cover from this player
    if (this.queen.pending === p.id) {
      if (own > 0 && !foul) { this.queen.by = mine; ev.queen = "covered"; p.points += 50; }
      else { this.returnToCentre(this.pieces.find((q) => q.k === "q")); ev.queen = "back"; }
      this.queen.pending = null;
    }
    if (queenNow) {
      if (foul) { this.returnToCentre(this.pieces.find((q) => q.k === "q")); ev.queen = "back"; }
      else if (own > 0) { this.queen.by = mine; ev.queen = "covered"; p.points += 50; }
      else { this.queen.pending = p.id; ev.queen = "pending"; }
    }
    p.pocketed += own; p.points += own * 10;
    if (foul) {
      p.fouls++;
      const back = this.pieces.find((q) => q.k === mine && q.in && !pocketed.includes(q.id)) || this.pieces.find((q) => q.k === mine && q.in);
      if (back) { this.returnToCentre(back); ev.back = back.id; }
      this.striker().in = false;
    }
    // you can't finish while the queen is still out there
    for (const side of [mine, other]) {
      const left = this.pieces.filter((q) => q.k === side && !q.in).length;
      if (left === 0 && !this.queen.by && this.queen.pending == null) { const c = this.pieces.find((q) => q.k === side && q.in); this.returnToCentre(c); ev.needQueen = side; }
    }
    return { again: !foul && (own > 0 || queenNow), ev };
  }

  checkWin(at) {
    for (const side of ["w", "b"]) {
      const left = this.pieces.filter((q) => q.k === side && !q.in).length;
      if (left === 0 && this.queen.by) { this.endAt = at; this.winner = side; this.turn = null; return true; }
    }
    return false;
  }

  endGame(now) {
    this.phase = "results";
    this.phaseEndsAt = now + RESULTS_MS;
    const list = [...this.players.values()];
    const loserLeft = this.pieces.filter((q) => q.k === (this.winner === "w" ? "b" : "w") && !q.in).length;
    for (const p of list) {
      const won = p.side === this.winner;
      p.coins = won ? 50 + loserLeft * 2 + (this.queen.by === p.side ? 10 : 0) : 10 + p.pocketed;
      p.points += won ? 300 : 0;
    }
    this.results = {
      mode: "carrom", winner: this.winner, queen: this.queen.by, left: loserLeft,
      players: list.sort((a, b) => (b.side === this.winner) - (a.side === this.winner) || b.pocketed - a.pocketed).map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, side: p.side, team: p.team, bot: p.bot, pocketed: p.pocketed, fouls: p.fouls, coins: p.coins, won: p.side === this.winner })),
    };
    this.emit({ type: "match_end", results: this.results });
    this.endAt = 0;
  }

  nextTurn(now) {
    if (this.phase !== "playing") return;
    const list = [...this.players.values()].sort((a, b) => a.seat - b.seat);
    if (!list.length) { this.turn = null; return; }
    const cur = this.players.get(this.turn);
    const order = this.seatsOrder();
    let seat = cur ? cur.seat : order[order.length - 1];
    for (let k = 0; k < 4; k++) {
      seat = order[(order.indexOf(seat) + 1) % order.length];
      const p = list.find((q) => q.seat === seat);
      if (p) { this.turn = p.id; this.placeStriker(p); break; }
    }
    this.turnEndsAt = Math.max(now, this.animEndsAt) + CARROM.TURN_MS;
  }

  // ---------- bots ----------
  // line up coin -> pocket shots, keep the clear ones, then test the best few with the real physics
  botShot(p) {
    const mine = p.side, other = mine === "w" ? "b" : "w";
    const targets = this.pieces.filter((q) => !q.in && (q.k === mine || (q.k === "q" && !this.queen.by)));
    const cands = [];
    const clear = (ax, ay, bx, by, skip, r) => this.pieces.every((q) => {
      if (q.in || skip.includes(q.id)) return true;
      const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, t = Math.max(0, Math.min(1, ((q.x - ax) * vx + (q.y - ay) * vy) / l2));
      return (q.x - ax - vx * t) ** 2 + (q.y - ay - vy * t) ** 2 > (q.r + r) ** 2;
    });
    for (const c of targets) for (const [px, py] of CARROM.POCKETS) {
      const ux = px - c.x, uy = py - c.y, ul = Math.hypot(ux, uy);
      const gx = c.x - (ux / ul) * (c.r + CARROM.SR), gy = c.y - (uy / ul) * (c.r + CARROM.SR);
      if (!clear(c.x, c.y, px, py, [c.id, 0], c.r)) continue;
      for (let sx = -CARROM.SLIDE; sx <= CARROM.SLIDE; sx += CARROM.SLIDE / 4) {
        const [bx, by] = CARROM.baseline(p.seat, sx);
        const dx = gx - bx, dy = gy - by, dl = Math.hypot(dx, dy);
        const cut = (dx / dl) * (ux / ul) + (dy / dl) * (uy / ul);
        if (cut < 0.45 || !clear(bx, by, gx, gy, [c.id, 0], CARROM.SR)) continue;
        cands.push({ sx, ang: Math.atan2(dy, dx), score: cut * 2 - (dl + ul) / 900 + (c.k === "q" ? 0.3 : 0) });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const trial = cands.slice(0, 6);
    if (!trial.length) {
      // nothing lined up: hit towards our own coins to break them out
      const c = targets[0] || this.pieces.find((q) => !q.in && q.k !== "s");
      const [bx, by] = CARROM.baseline(p.seat, 0);
      trial.push({ sx: 0, ang: c ? Math.atan2(c.y - by, c.x - bx) : Math.atan2(-by, -bx) });
    }
    let best = null, bs = -Infinity;
    for (const t of trial) for (const pow of [0.42, 0.62, 0.85]) {
      const ps = clone(this.pieces), s = ps[0], [x, y] = CARROM.baseline(p.seat, t.sx);
      Object.assign(s, { x, y, vx: Math.cos(t.ang) * pow * CARROM.MAX_V, vy: Math.sin(t.ang) * pow * CARROM.MAX_V, in: false });
      const got = [];
      CARROM.run(ps, (ty, a) => { if (ty === "pocket") got.push(a.k); }, 240 * 5);
      let sc = got.filter((k) => k === mine).length * 100 - got.filter((k) => k === other).length * 70 + (got.includes("q") ? 60 : 0) - (got.includes("s") ? 160 : 0) + (t.score || 0) * 5;
      sc += Math.random() * 8;
      if (sc > bs) { bs = sc; best = { ...t, pow }; }
    }
    // bots are good, not perfect
    best.ang += (Math.random() - 0.5) * 0.035;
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
      if (!this.botAt) { this.botAt = now + 900 + Math.random() * 900; this.botPlan = this.botShot(p); p.aim = [this.botPlan.sx, this.botPlan.ang, this.botPlan.pow]; }
      if (now >= this.botAt) { this.botAt = 0; const b = this.botPlan; this.shoot(p, b.sx, b.ang, b.pow, now); }
    } else if (p.shot) {
      const sh = p.shot; p.shot = null;
      this.shoot(p, sh.sx, sh.ang, sh.pow, now);
    } else if (now >= this.turnEndsAt) {
      const b = this.botShot(p);
      this.shoot(p, b.sx, b.ang, b.pow * 0.8, now);
    }
  }

  snapshot() {
    const now = Date.now();
    const turnP = this.players.get(this.turn);
    const snap = {
      t: now, code: this.code, mode: "carrom", map: "carrom", phase: this.phase, teams: this.teams,
      turn: this.turn, turnLeft: this.turn ? Math.max(0, this.turnEndsAt - now) : 0, animLeft: Math.max(0, (this.animEndsAt || 0) - now),
      startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      aim: turnP ? turnP.aim.map((v) => +v.toFixed(3)) : null,
      queen: this.queen ? { by: this.queen.by, pending: this.queen.pending } : null,
      pieces: this.pieces.map((q) => [q.id, +q.x.toFixed(2), +q.y.toFixed(2), q.in ? 1 : 0]),
      players: [...this.players.values()].sort((a, b) => a.seat - b.seat).map((p) => ({ id: p.id, n: p.name, d: p.district, b: p.bot ? 1 : 0, st: p.seat, sd: p.side, tm: p.team || undefined, pk: p.pocketed, co: p.coins, pt: p.points, o: p.outfit, gl: p.glasses || 0 })),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { CarromRoom };
