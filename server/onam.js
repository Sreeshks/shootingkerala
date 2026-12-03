"use strict";
/* Onam games (Onakkalikal): a party of four short mini-games, then the Onam champion.
   Vadamvali (tug of war, tap fast), Kasera kali (musical chairs, sit when the music stops),
   Uriyadi (blindfolded, swing at the moving pot) and Sundarikku pottu thodal (place the pottu
   blindfolded). Every game gives party points; most points after the four wins.
   Everything is decided on the server from simple inputs, so a slow phone can still play fair. */
const SK = require("../shared/map.js");

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini", "Chandu", "Kunjumon", "Pappan", "Sasi"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#457b9d", "#8338ec", "#ff006e", "#06d6a0", "#f4a261"];
const GAMES = ["vadam", "kasera", "uri", "pottu"];
const T = { INTRO: 5000, RESULT: 5500, FINAL: 15000, VADAM: 25000, URI: 22000, POTTU_LOOK: 3000, POTTU: 12000, REVEAL: 4500 };
const COINS = [50, 30, 20];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// the pot's sideways swing (-1..1) at time t seconds; the same formula runs on every phone
const potX = (t, sp) => Math.sin(t * 1.6 * sp) * 0.72 + Math.sin(t * 2.7 * sp + 1.3) * 0.28;
// the pottu goes here on the face board (x, y in -1..1)
const POTTU_SPOT = [0, 0.38];

class OnamRoom {
  constructor(code, { bots = false, isPublic = false } = {}) {
    this.code = code;
    this.mode = "onam";
    this.map = { id: "onam" };
    this.cap = 8;
    this.bots = bots;
    this.isPublic = isPublic;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.colorIdx = 0;
    this.phase = "waiting";
    this.game = null;
    this.order = [];
    this.round = -1;
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false }) {
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, color: COLORS[this.colorIdx++ % COLORS.length],
      outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses),
      score: 0, coins: 0, gain: 0, input: {}, joinedAt: Date.now(),
      tapCount: null, allow: 3, side: null, out: false, chair: -1, sitAt: 0, early: false, hits: 0, lastSwing: 0, pottu: null, dist: null,
      bt: { rate: rand(5.5, 8.5), next: 0, react: 0 },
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
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object") return;
    const now = Date.now();
    if (typeof inp.tap === "number" && Number.isFinite(inp.tap)) this.onTap(p, inp.tap, now);
    if (inp.sit) this.onSit(p, now);
    if (inp.swing) this.onSwing(p, typeof inp.ts === "number" ? inp.ts : now, now);
    if (Array.isArray(inp.pottu) && inp.pottu.length === 2 && inp.pottu.every((v) => typeof v === "number" && Number.isFinite(v))) this.onPottu(p, inp.pottu, now);
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    const want = Math.max(4, this.humans + 1);
    while (this.players.size < Math.min(this.cap, want)) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || "Bot" + this.nextId;
      this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true });
    }
  }

  // ---------- party flow ----------
  startParty(now) {
    this.phase = "playing";
    this.order = shuffle([...GAMES]);
    this.round = -1;
    this.results = null;
    for (const p of this.players.values()) { p.score = 0; p.coins = 0; }
    this.nextGame(now);
  }

  nextGame(now) {
    this.round++;
    if (this.round >= this.order.length) return this.finish(now);
    this.game = this.order[this.round];
    this.gstate = "intro";
    this.stateEnds = now + T.INTRO;
    for (const p of this.players.values()) Object.assign(p, { gain: 0, tapCount: null, allow: 3, side: null, out: false, chair: -1, sitAt: 0, early: false, hits: 0, lastSwing: 0, pottu: null, dist: null });
    this.emit({ type: "o_game", game: this.game, round: this.round + 1, of: this.order.length });
    this["setup_" + this.game](now);
  }

  playGame(now) {
    this.gstate = "play";
    this.emit({ type: "o_go", game: this.game });
    this["start_" + this.game](now);
  }

  endGame(now, award) {
    // award: [[player, points], ...]
    for (const [p, pts] of award) { if (!p) continue; p.score += pts; p.gain = pts; }
    this.gstate = "result";
    this.stateEnds = now + T.RESULT;
    this.emit({ type: "o_result", game: this.game, gains: award.filter(([p, pts]) => p && pts > 0).map(([p, pts]) => [p.id, pts]) });
  }

  finish(now) {
    this.phase = "results";
    this.phaseEndsAt = now + T.FINAL;
    const list = [...this.players.values()].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
    list.forEach((p, i) => { p.coins = COINS[i] ?? 10; });
    this.results = { mode: "onam", players: list.map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, color: p.color, bot: p.bot, score: p.score, coins: p.coins })) };
    this.emit({ type: "match_end", results: this.results });
  }

  // ---------- Vadamvali: tug of war ----------
  setup_vadam() {
    const list = shuffle([...this.players.values()]);
    list.forEach((p, i) => { p.side = i % 2 ? "R" : "L"; });
    this.rope = 0;
  }
  start_vadam(now) { this.gameEnds = now + T.VADAM; }
  onTap(p, count, now) {
    if (this.game !== "vadam" || this.gstate !== "play") { p.tapCount = count; return; }
    if (p.tapCount == null) { p.tapCount = count; return; }
    const n = Math.max(0, Math.min(6, count - p.tapCount));
    p.tapCount = count;
    const ok = Math.min(n, Math.floor(p.allow));   // at most ~14 taps a second count
    p.allow -= ok;
    this.pull(p, ok);
    void now;
  }
  pull(p, n) {
    if (!n) return;
    const team = [...this.players.values()].filter((q) => q.side === p.side).length || 1;
    this.rope += (p.side === "L" ? -1 : 1) * n * 0.045 / Math.sqrt(team) / 1.4;
  }
  tick_vadam(now, dt) {
    for (const p of this.players.values()) {
      p.allow = Math.min(4, p.allow + 14 * dt);
      if (p.bot) {
        p.bt.rate = Math.max(4.5, Math.min(9.5, p.bt.rate + rand(-2, 2) * dt));
        p.bt.acc = (p.bt.acc || 0) + p.bt.rate * dt;
        const n = Math.floor(p.bt.acc); p.bt.acc -= n;
        this.pull(p, n);
      }
    }
    this.rope = Math.max(-1, Math.min(1, this.rope));
    if (Math.abs(this.rope) >= 1 || now >= this.gameEnds) {
      const win = this.rope < 0 ? "L" : this.rope > 0 ? "R" : null;
      this.emit({ type: "v_win", side: win });
      this.endGame(now, [...this.players.values()].map((p) => [p, p.side === win ? 3 : 0]));
    }
  }

  // ---------- Kasera kali: musical chairs ----------
  setup_kasera() { this.outOrder = []; this.kround = 0; }
  start_kasera(now) { this.kMusic(now); }
  kAlive() { return [...this.players.values()].filter((p) => !p.out); }
  kMusic(now) {
    this.kround++;
    this.kstate = "music";
    this.chairs = Math.max(1, this.kAlive().length - 1);
    this.musicEnds = now + rand(4500, 10000);
    this.seated = [];
    for (const p of this.players.values()) { p.chair = -1; p.sitAt = 0; p.early = false; p.bt.react = 0; }
    this.emit({ type: "k_music", chairs: this.chairs });
  }
  onSit(p, now) {
    if (this.game !== "kasera" || this.gstate !== "play" || p.out || p.chair >= 0) return;
    if (this.kstate === "music") { if (!p.early) { p.early = true; this.emit({ type: "k_early", id: p.id }); } return; }
    if (this.kstate !== "scramble") return;
    if (p.early && now < this.stopAt + 900) return; // sat too soon: a moment's penalty
    if (this.seated.length >= this.chairs) return;
    p.chair = this.seated.length; p.sitAt = now;
    this.seated.push(p);
    this.emit({ type: "k_sit", id: p.id, chair: p.chair, ms: now - this.stopAt });
  }
  tick_kasera(now) {
    const alive = this.kAlive();
    if (this.kstate === "music") {
      for (const p of alive) if (p.bot && !p.early && Math.random() < 0.0015) { p.early = true; this.emit({ type: "k_early", id: p.id }); }
      if (now >= this.musicEnds) { this.kstate = "scramble"; this.stopAt = now; this.scrambleEnds = now + 3500; this.emit({ type: "k_stop" }); for (const p of alive) if (p.bot) p.bt.react = now + rand(280, 900) + (p.early ? 900 : 0); }
    } else if (this.kstate === "scramble") {
      for (const p of alive) if (p.bot && p.bt.react && now >= p.bt.react) { p.bt.react = 0; this.onSit(p, now); }
      if (this.seated.length >= this.chairs || now >= this.scrambleEnds) {
        const outs = alive.filter((p) => p.chair < 0);
        for (const p of outs) { p.out = true; this.outOrder.unshift(p); }
        this.kstate = "out"; this.nextAt = now + 2600;
        this.emit({ type: "k_out", ids: outs.map((p) => p.id) });
      }
    } else if (this.kstate === "out" && now >= this.nextAt) {
      const left = this.kAlive();
      if (left.length <= 1) {
        const ranked = [...left, ...this.outOrder];
        this.emit({ type: "k_win", id: left[0] ? left[0].id : null });
        this.endGame(now, ranked.map((p, i) => [p, [3, 2, 1][i] || 0]));
      } else this.kMusic(now);
    }
  }

  // ---------- Uriyadi: hit the moving pot blindfolded ----------
  setup_uri() { this.potEpoch = 0; this.potSpeed = 1; this.potBrokenUntil = 0; }
  start_uri(now) { this.gameEnds = now + T.URI; this.potEpoch = now; }
  onSwing(p, ts, now) {
    if (this.game !== "uri" || this.gstate !== "play" || now - p.lastSwing < 900) return;
    p.lastSwing = now;
    const t = Math.max(now - 450, Math.min(now, ts)); // trust the phone's time a little, for lag
    if (t < this.potBrokenUntil) { this.emit({ type: "u_swing", id: p.id, hit: false }); return; }
    const x = potX((t - this.potEpoch) / 1000, this.potSpeed);
    const hit = Math.abs(x) < 0.17;
    this.emit({ type: "u_swing", id: p.id, hit, x: +x.toFixed(2) });
    if (hit) {
      p.hits++;
      this.potBrokenUntil = now + 1400;
      this.potSpeed = Math.min(1.9, this.potSpeed + 0.12);
      this.emit({ type: "u_break", id: p.id, until: this.potBrokenUntil, speed: this.potSpeed });
    }
  }
  tick_uri(now) {
    for (const p of this.players.values()) {
      if (!p.bot || now - p.lastSwing < 900 || now < this.potBrokenUntil) continue;
      const x = potX((now - this.potEpoch) / 1000, this.potSpeed);
      if (Math.abs(x) < 0.3 && Math.random() < 0.05) this.onSwing(p, now - rand(0, 160), now);
    }
    if (now >= this.gameEnds) {
      const ranked = [...this.players.values()].sort((a, b) => b.hits - a.hits);
      this.endGame(now, ranked.map((p) => [p, p.hits]));
    }
  }

  // ---------- Sundarikku pottu thodal ----------
  setup_pottu() { this.pstate = "look"; }
  start_pottu(now) { this.pstate = "look"; this.lookEnds = now + T.POTTU_LOOK; this.gameEnds = now + T.POTTU_LOOK + T.POTTU; for (const p of this.players.values()) p.start = [rand(-0.8, 0.8), rand(-0.9, -0.2)]; }
  onPottu(p, [x, y], now) {
    if (this.game !== "pottu" || this.gstate !== "play" || this.pstate !== "blind" || p.pottu) return;
    p.pottu = [Math.max(-1.2, Math.min(1.2, x)), Math.max(-1.2, Math.min(1.2, y))];
    p.dist = Math.hypot(p.pottu[0] - POTTU_SPOT[0], p.pottu[1] - POTTU_SPOT[1]);
    this.emit({ type: "p_place", id: p.id });
    void now;
  }
  tick_pottu(now) {
    if (this.pstate === "look" && now >= this.lookEnds) { this.pstate = "blind"; this.emit({ type: "p_blind" }); for (const p of this.players.values()) if (p.bot) p.bt.react = now + rand(3000, 9000); }
    if (this.pstate === "blind") {
      for (const p of this.players.values()) if (p.bot && !p.pottu && p.bt.react && now >= p.bt.react) { const e = rand(0.04, 0.45), a = rand(0, Math.PI * 2); this.onPottu(p, [POTTU_SPOT[0] + Math.cos(a) * e, POTTU_SPOT[1] + Math.sin(a) * e], now); }
      if (now >= this.gameEnds || [...this.players.values()].every((p) => p.pottu)) {
        this.pstate = "reveal"; this.revealEnds = now + T.REVEAL;
        this.emit({ type: "p_reveal", marks: [...this.players.values()].filter((p) => p.pottu).map((p) => [p.id, p.pottu[0], p.pottu[1], +p.dist.toFixed(3)]) });
      }
    } else if (this.pstate === "reveal" && now >= this.revealEnds) {
      const ranked = [...this.players.values()].filter((p) => p.pottu).sort((a, b) => a.dist - b.dist);
      this.endGame(now, [...this.players.values()].map((p) => [p, [3, 2, 1][ranked.indexOf(p)] || 0]));
    }
  }

  tick(dt) {
    const now = Date.now();
    this.balanceBots();
    if (this.phase === "waiting") {
      if (this.players.size >= 2) { if (!this.startAt) this.startAt = now + 3000; if (now >= this.startAt) { this.startAt = 0; this.startParty(now); } }
      else this.startAt = 0;
      return;
    }
    if (this.phase === "results") { if (now >= this.phaseEndsAt) { this.phase = "waiting"; this.startAt = now + 1500; } return; }
    if (this.players.size < 2) { this.phase = "waiting"; return; }
    if (this.gstate === "intro" && now >= this.stateEnds) this.playGame(now);
    else if (this.gstate === "play") this["tick_" + this.game](now, dt);
    else if (this.gstate === "result" && now >= this.stateEnds) this.nextGame(now);
  }

  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "onam", map: "onam", phase: this.phase, game: this.game, gs: this.gstate,
      round: this.round + 1, rounds: this.order, startIn: this.startAt ? Math.max(0, this.startAt - now) : 0,
      left: this.gstate === "intro" || this.gstate === "result" ? Math.max(0, this.stateEnds - now) : this.gameEnds ? Math.max(0, this.gameEnds - now) : 0,
      nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      players: [...this.players.values()].map((p) => ({ id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, o: p.outfit, gl: p.glasses || 0, sc: p.score, co: p.coins, g: p.gain, sd: p.side || undefined, out: p.out ? 1 : 0, ch: p.chair, h: p.hits, st: this.game === "pottu" ? p.start : undefined, pl: p.pottu ? 1 : 0 })),
      events: this.events,
    };
    if (this.game === "vadam") snap.rope = +this.rope.toFixed(3);
    if (this.game === "kasera") Object.assign(snap, { ks: this.kstate, chairs: this.chairs, kr: this.kround });
    if (this.game === "uri") Object.assign(snap, { epoch: this.potEpoch, speed: this.potSpeed, broken: Math.max(0, this.potBrokenUntil - now) });
    if (this.game === "pottu") Object.assign(snap, { ps: this.pstate });
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { OnamRoom, potX, POTTU_SPOT };
