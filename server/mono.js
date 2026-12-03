"use strict";
/* Kachavadam (കച്ചവടം): a Kerala property-trading board game for 2 to 6 players.
   Roll two dice and go round the board. Buy the places you land on, collect rent from anyone who
   lands on yours, own a whole colour set to build houses and a hotel. Lottery and Panchayat cards,
   taxes, the police station and ₹200 every time you pass Start. Run out of money and you're out.
   The last one standing wins, or the richest when the 18 minutes are up. */
const SK = require("../shared/map.js");
const { MONO } = SK;
const { S, GROUPS } = MONO;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini", "Chandu", "Kunjumon"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#457b9d", "#8338ec", "#ff006e"];
const RESULTS_MS = 15000;
const COINS = [60, 30, 15, 10, 5, 5];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const LOTTERY = [
  { text: "Kerala Lottery first prize! Collect ₹200", cash: 200 },
  { text: "Onam bumper second prize: collect ₹100", cash: 100 },
  { text: "Bought a ticket, no luck. Pay ₹20", cash: -20 },
  { text: "Advance to Start and collect ₹200", go: 0 },
  { text: "Take the KSRTC to Thrissur", go: 15 },
  { text: "Go back 3 squares", back: 3 },
  { text: "No helmet! Traffic fine ₹50", cash: -50 },
  { text: "The police caught you. Go to the police station", jail: true },
  { text: "Holiday in Munnar", go: 24 },
  { text: "Your chit fund matured: collect ₹150", cash: 150 },
];
const PANCHAYAT = [
  { text: "Onam bonus: collect ₹100", cash: 100 },
  { text: "Gulf money from your uncle: collect ₹150", cash: 150 },
  { text: "Hartal day, the shop stayed shut: pay ₹40", cash: -40 },
  { text: "Hospital bill: pay ₹100", cash: -100 },
  { text: "It's your sadya: everyone gives you ₹20", each: 20 },
  { text: "Panchayat building tax: ₹25 per house, ₹100 per hotel", repairs: [25, 100] },
  { text: "Pooram festival tips: collect ₹50", cash: 50 },
  { text: "KSEB bill: pay ₹30", cash: -30 },
  { text: "Won the village boat race: collect ₹80", cash: 80 },
];

class MonoRoom {
  constructor(code, { bots = false, isPublic = false } = {}) {
    this.code = code;
    this.mode = "mono";
    this.map = { id: "mono" };
    this.cap = 6;
    this.bots = bots;
    this.isPublic = isPublic;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.phase = "waiting";
    this.own = S.map(() => ({ owner: null, houses: 0 }));
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }
  list() { return [...this.players.values()].sort((a, b) => a.seat - b.seat); }
  alive() { return this.list().filter((p) => !p.out); }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false }) {
    const used = new Set([...this.players.values()].map((p) => p.seat));
    const seat = [0, 1, 2, 3, 4, 5].find((s) => !used.has(s));
    if (seat == null) return null;
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, seat, color: COLORS[seat], outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses),
      pos: 0, cash: MONO.START_CASH, jail: false, jailTurns: 0, out: false, place: 0, coins: 0, points: 0,
      want: {}, joinedAt: Date.now(),
    };
    this.players.set(id, p);
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    for (const o of this.own) if (o.owner === id) { o.owner = null; o.houses = 0; }
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
    if (this.turn === id) { this.turn = null; this.nextTurn(Date.now()); }
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object") return;
    if (inp.roll) p.want.roll = true;
    if (inp.buy) p.want.buy = true;
    if (inp.skip) p.want.skip = true;
    if (inp.payjail) p.want.payjail = true;
    if (Number.isInteger(inp.build)) this.build(p, inp.build);
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    const want = Math.max(4, this.humans + 1);
    while (this.players.size < Math.min(this.cap, want)) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      if (!this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true })) break;
    }
  }

  // ---------- money ----------
  owns(p, i) { return this.own[i].owner === p.id; }
  groupOf(g) { return S.map((q, i) => (q.t === "prop" && q.group === g ? i : -1)).filter((i) => i >= 0); }
  hasSet(p, g) { return this.groupOf(g).every((i) => this.owns(p, i)); }
  // you may build with the whole set, or two of a three-place colour (there's no trading in this version)
  canBuildGroup(p, g) { const gr = this.groupOf(g), n = gr.filter((i) => this.owns(p, i)).length; return n === gr.length || (gr.length === 3 && n >= 2); }
  rentFor(i, dice) {
    const q = S[i], o = this.own[i], owner = this.players.get(o.owner);
    if (!owner || owner.out) return 0;
    if (q.t === "prop") return o.houses === 0 && this.hasSet(owner, q.group) ? q.rent[0] * 2 : q.rent[o.houses];
    if (q.t === "bus") { const n = S.filter((s, k) => s.t === "bus" && this.own[k].owner === owner.id).length; return 25 * 2 ** (n - 1); }
    if (q.t === "util") { const n = S.filter((s, k) => s.t === "util" && this.own[k].owner === owner.id).length; return dice * (n === 2 ? 10 : 4); }
    return 0;
  }
  worth(p) {
    let w = p.cash;
    this.own.forEach((o, i) => { if (o.owner === p.id) { w += S[i].price; if (S[i].t === "prop") w += o.houses * GROUPS[S[i].group].house; } });
    return w;
  }
  // pay someone (or the bank); sells houses and places to the bank if short; bankrupt if still short
  pay(p, amt, to, notes) {
    p.cash -= amt;
    if (to) to.cash += amt;
    if (p.cash >= 0) return;
    const sold = [];
    const mine = this.own.map((o, i) => [o, i]).filter(([o]) => o.owner === p.id);
    for (const [o, i] of mine.filter(([o]) => o.houses > 0).sort((a, b) => GROUPS[S[b[1]].group].house - GROUPS[S[a[1]].group].house)) {
      while (o.houses > 0 && p.cash < 0) { o.houses--; p.cash += GROUPS[S[i].group].house / 2; sold.push(`🏠 ${S[i].name}`); }
    }
    for (const [o, i] of mine.sort((a, b) => S[a[1]].price - S[b[1]].price)) {
      if (p.cash >= 0) break;
      o.owner = null; o.houses = 0; p.cash += S[i].price / 2; sold.push(S[i].name);
    }
    if (sold.length) notes.push({ sold: sold.slice(0, 6), id: p.id });
    if (p.cash < 0) this.bankrupt(p, notes);
  }
  bankrupt(p, notes) {
    p.out = true; p.cash = 0;
    for (const o of this.own) if (o.owner === p.id) { o.owner = null; o.houses = 0; }
    p.place = this.alive().length + 1;
    notes.push({ bankrupt: p.id });
  }

  // ---------- turns ----------
  startGame(now) {
    this.phase = "playing";
    this.results = null;
    this.own = S.map(() => ({ owner: null, houses: 0 }));
    this.endsAt = now + MONO.GAME_MS;
    this.lotto = [...LOTTERY].sort(() => Math.random() - 0.5); this.pancha = [...PANCHAYAT].sort(() => Math.random() - 0.5);
    for (const p of this.players.values()) Object.assign(p, { pos: 0, cash: MONO.START_CASH, jail: false, jailTurns: 0, out: false, place: 0, coins: 0, points: 0, want: {} });
    this.turn = this.list()[0].id;
    this.state = "roll"; this.doubles = 0;
    this.animEndsAt = now + 1200;
    this.turnEndsAt = this.animEndsAt + MONO.TURN_MS;
    this.emit({ type: "game_start", first: this.turn });
  }

  nextTurn(now) {
    if (this.phase !== "playing") return;
    const al = this.alive();
    if (!al.length) { this.turn = null; return; }
    const cur = this.players.get(this.turn);
    const seats = this.list();
    let idx = cur ? seats.indexOf(cur) : -1;
    for (let k = 0; k < seats.length; k++) { idx = (idx + 1) % seats.length; if (!seats[idx].out) { this.turn = seats[idx].id; break; } }
    this.state = "roll"; this.doubles = 0; this.buyAt = -1;
    this.turnEndsAt = Math.max(now, this.animEndsAt) + MONO.TURN_MS;
  }

  roll(p, now) {
    const d1 = 1 + Math.floor(Math.random() * 6), d2 = 1 + Math.floor(Math.random() * 6), dbl = d1 === d2;
    const notes = [], from = p.pos;
    let steps = 0, again = false;
    if (p.jail) {
      if (dbl) { p.jail = false; p.jailTurns = 0; notes.push({ freed: "doubles" }); }
      else if (++p.jailTurns >= 3) { this.pay(p, MONO.JAIL_FEE, null, notes); p.jail = false; p.jailTurns = 0; notes.push({ freed: "paid" }); }
      else { notes.push({ stuck: 3 - p.jailTurns }); }
    } else if (dbl && ++this.doubles >= 3) {
      this.toJail(p, notes);
      notes.push({ three: true });
    } else again = dbl;
    if (!p.jail && !p.out && !notes.some((n) => n.three)) {
      steps = d1 + d2;
      this.moveBy(p, steps, notes);
      this.land(p, d1 + d2, notes);
    }
    const extra = notes.reduce((a, n) => a + (n.move ? Math.abs(n.move.steps) * MONO.HOP_MS + 400 : 0) + (n.card ? 1400 : 0), 0);
    const dur = MONO.DICE_MS + steps * MONO.HOP_MS + MONO.PAUSE_MS + extra;
    this.emit({ type: "mroll", id: p.id, d: [d1, d2], from, steps, to: p.pos, notes, dur });
    this.animEndsAt = now + dur;
    if (this.checkEnd(now + dur)) return;
    if (p.out) return this.nextTurn(now);
    const q = S[p.pos], o = this.own[p.pos];
    if (q.price && !o.owner && !p.jail && !notes.some((n) => n.jailed)) {
      this.state = "buy"; this.buyAt = p.pos; this.again = again && !p.jail;
      this.turnEndsAt = this.animEndsAt + 12000;
      return;
    }
    this.afterMove(p, again && !p.jail, now);
  }
  afterMove(p, again, now) {
    if (again && !p.out) { this.state = "roll"; this.turnEndsAt = this.animEndsAt + MONO.TURN_MS; return; }
    this.nextTurn(now);
  }

  moveBy(p, steps, notes) {
    const to = (p.pos + steps + 40) % 40;
    if (steps > 0 && p.pos + steps >= 40) { p.cash += MONO.SALARY; notes.push({ salary: MONO.SALARY }); }
    p.pos = to;
  }
  toJail(p, notes) { p.pos = 10; p.jail = true; p.jailTurns = 0; this.doubles = 0; notes.push({ jailed: true }); }

  land(p, dice, notes) {
    const q = S[p.pos], o = this.own[p.pos];
    if (q.price && o.owner && o.owner !== p.id) {
      const owner = this.players.get(o.owner), amt = this.rentFor(p.pos, dice);
      if (amt > 0) { notes.push({ rent: amt, to: owner.id, at: p.pos }); this.pay(p, amt, owner, notes); }
    } else if (q.t === "tax") { notes.push({ tax: q.amount }); this.pay(p, q.amount, null, notes); }
    else if (q.t === "gojail") this.toJail(p, notes);
    else if (q.t === "lottery" || q.t === "panchayat") {
      const deck = q.t === "lottery" ? this.lotto : this.pancha, c = deck.shift(); deck.push(c);
      notes.push({ card: q.t, text: c.text });
      if (c.cash > 0) p.cash += c.cash;
      else if (c.cash < 0) this.pay(p, -c.cash, null, notes);
      else if (c.each) for (const o2 of this.alive()) if (o2 !== p) this.pay(o2, c.each, p, notes);
      else if (c.repairs) { let n = 0; this.own.forEach((ow) => { if (ow.owner === p.id) n += ow.houses === 5 ? c.repairs[1] : ow.houses * c.repairs[0]; }); if (n) this.pay(p, n, null, notes); }
      else if (c.jail) this.toJail(p, notes);
      else if (c.go != null || c.back) {
        const steps = c.back ? -c.back : (c.go - p.pos + 40) % 40;
        notes.push({ move: { steps } });
        this.moveBy(p, steps, notes);
        this.land(p, dice, notes);
      }
    }
  }

  buy(p, now) {
    const i = this.buyAt, q = S[i];
    if (i >= 0 && !this.own[i].owner && p.cash >= q.price) {
      p.cash -= q.price; this.own[i].owner = p.id;
      const set = q.t === "prop" && this.canBuildGroup(p, q.group);
      this.emit({ type: "mbuy", id: p.id, at: i, price: q.price, set });
    }
    this.buyAt = -1;
    this.afterMove(p, this.again, now);
  }

  canBuild(p, i) {
    const q = S[i], o = this.own[i];
    if (!q || q.t !== "prop" || o.owner !== p.id || o.houses >= 5 || !this.canBuildGroup(p, q.group)) return false;
    if (p.cash < GROUPS[q.group].house) return false;
    return this.groupOf(q.group).every((k) => this.own[k].owner !== p.id || this.own[k].houses >= o.houses); // build evenly
  }
  build(p, i) {
    if (this.phase !== "playing" || this.turn !== p.id || Date.now() < this.animEndsAt || !this.canBuild(p, i)) return;
    const cost = GROUPS[S[i].group].house;
    p.cash -= cost; this.own[i].houses++;
    this.emit({ type: "mhouse", id: p.id, at: i, houses: this.own[i].houses, cost });
  }

  checkEnd(at) {
    if (this.alive().length <= 1 || Date.now() >= this.endsAt) { this.endAt = at; this.turn = null; return true; }
    return false;
  }
  endGame(now) {
    this.phase = "results";
    this.phaseEndsAt = now + RESULTS_MS;
    const al = this.alive().sort((a, b) => this.worth(b) - this.worth(a));
    al.forEach((p, i) => { p.place = i + 1; });
    const list = this.list().sort((a, b) => a.place - b.place);
    list.forEach((p) => { p.coins = COINS[p.place - 1] ?? 5; p.points = this.worth(p); });
    this.results = { mode: "mono", players: list.map((p) => ({ id: p.id, place: p.place, name: p.name, district: p.district, color: p.color, bot: p.bot, worth: p.out ? 0 : this.worth(p), cash: p.cash, places: this.own.filter((o) => o.owner === p.id).length, out: p.out, coins: p.coins })) };
    this.emit({ type: "match_end", results: this.results });
    this.endAt = 0;
  }

  // ---------- bots ----------
  botBuild(p) {
    const opts = this.own.map((o, i) => i).filter((i) => this.canBuild(p, i)).sort((a, b) => this.own[a].houses - this.own[b].houses || S[b].price - S[a].price);
    if (opts.length && p.cash - GROUPS[S[opts[0]].group].house > 350) { this.build(p, opts[0]); return true; }
    return false;
  }
  botBuy(p) {
    const q = S[this.buyAt];
    const completes = q.t === "prop" && this.groupOf(q.group).every((k) => k === this.buyAt || this.own[k].owner === p.id);
    return p.cash - q.price >= (completes ? 40 : 150);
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
    if (this.alive().length < 2 || now >= this.endsAt) { if (now >= this.animEndsAt) { this.endAt = now; } return; }
    if (!this.turn || !this.players.get(this.turn) || this.players.get(this.turn).out) { this.nextTurn(now); if (!this.turn) return; }
    const p = this.players.get(this.turn);
    for (const q of this.players.values()) if (q !== p) q.want = {};
    if (now < this.animEndsAt) { p.want = {}; return; }
    if (this.state === "roll") {
      if (p.bot) {
        if (!this.botAt) this.botAt = now + 600 + Math.random() * 700;
        if (now >= this.botAt) { if (this.botBuild(p)) { this.botAt = now + 400; return; } this.botAt = 0; if (p.jail && p.cash > 400) { this.pay(p, MONO.JAIL_FEE, null, []); p.jail = false; } this.roll(p, now); }
      } else {
        if (p.want.payjail && p.jail && p.cash >= MONO.JAIL_FEE) { p.cash -= MONO.JAIL_FEE; p.jail = false; p.jailTurns = 0; this.emit({ type: "mfree", id: p.id }); }
        if (p.want.roll || now >= this.turnEndsAt) { p.want = {}; this.roll(p, now); }
        p.want.payjail = false;
      }
    } else if (this.state === "buy") {
      let decide = null;
      if (p.bot) { if (!this.botAt) this.botAt = now + 500 + Math.random() * 600; if (now >= this.botAt) { this.botAt = 0; decide = this.botBuy(p); } }
      else if (p.want.buy) decide = true;
      else if (p.want.skip) decide = false;
      else if (now >= this.turnEndsAt) decide = p.cash - S[this.buyAt].price >= 200;
      if (decide != null) { p.want = {}; this.state = "roll"; if (decide) this.buy(p, now); else { this.emit({ type: "mskip", id: p.id, at: this.buyAt }); this.buyAt = -1; this.afterMove(p, this.again, now); } }
    }
  }

  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "mono", map: "mono", phase: this.phase,
      turn: this.turn, state: this.state, buyAt: this.state === "buy" ? this.buyAt : -1,
      turnLeft: this.turn ? Math.max(0, this.turnEndsAt - now) : 0, animLeft: Math.max(0, (this.animEndsAt || 0) - now),
      gameLeft: this.phase === "playing" ? Math.max(0, this.endsAt - now) : 0,
      startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      own: this.own.map((o, i) => (o.owner ? [i, o.owner, o.houses] : null)).filter(Boolean),
      players: this.list().map((p) => ({ id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, st: p.seat, pos: p.pos, cash: p.cash, jl: p.jail ? 1 : 0, out: p.out ? 1 : 0, pl: p.place, co: p.coins, nw: this.worth(p), o: p.outfit, gl: p.glasses || 0 })),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { MonoRoom };
