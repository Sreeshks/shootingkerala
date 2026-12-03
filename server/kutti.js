"use strict";
/* Kuttiyum Kolum (gilli-danda), 2 to 8 players, solo or Team Thenga vs Team Manga.
   One player bats at a time, everyone else fields. The batter aims, pops the kutti up out of the
   pit with the kol (a power meter swings up and down: pop when it's high) and then strikes it while
   it hangs in the air (the ring shows when). Each innings has 3 strikes. If a fielder is under the
   kutti when it lands, it's caught: the innings is over and the catcher gets a bonus. Otherwise the
   batter scores the distance in kol lengths. Most kol at the end wins.
   The server judges every timing from the players' own clock-synced timestamps. */
const SK = require("../shared/map.js");
const { KUTTI } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Ammini", "Chandu", "Kunjumon", "Shibu", "Raju"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#457b9d", "#8338ec", "#ff006e", "#f08a24", "#16a3b8"];
const TEAM_COLORS = { T: ["#2f9e5b", "#7bc96f", "#1f6e3f", "#5fb26a"], M: ["#f2a03a", "#f7c66b", "#c97a1c", "#e88b2e"] };
const RESULTS_MS = 12000, PAUSE_MS = 1900, CATCH_BONUS = 5;
const COINS = [40, 20, 10];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => typeof v === "number" && Number.isFinite(v);

class KuttiRoom {
  constructor(code, { bots = false, isPublic = false, teams = false } = {}) {
    this.code = code;
    this.mode = "kutti";
    this.map = { id: "kutti" };
    this.cap = 8;
    this.bots = bots;
    this.isPublic = isPublic;
    this.teams = !!teams;
    this.players = new Map();
    this.events = [];
    this.nextId = 1;
    this.phase = "waiting";
    this.stage = null;
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  emit(ev) { this.events.push(ev); }
  list() { return [...this.players.values()].sort((a, b) => a.order - b.order); }
  teamCounts() { const n = { T: 0, M: 0 }; for (const p of this.players.values()) if (p.team) n[p.team]++; return n; }

  addPlayer({ id, name, district, bot = false, outfit = "mundu", glasses = false, team = null }) {
    if (this.players.size >= this.cap) return null;
    let tm = null;
    if (this.teams) { const n = this.teamCounts(); tm = (team === "T" || team === "M") && n[team] < 4 ? team : n.T <= n.M ? "T" : "M"; }
    if (bot) { outfit = pick(Object.keys(SK.OUTFITS)); glasses = SK.botExtras(); }
    const p = {
      id, name, district, bot, team: tm, order: this.nextId++,
      color: tm ? TEAM_COLORS[tm][this.teamCounts()[tm] % 4] : COLORS[this.players.size % COLORS.length],
      outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses),
      score: 0, catches: 0, best: 0, coins: 0, x: 0, z: 400, home: [0, 400], go: null, mv: null, chase: 0, joinedAt: Date.now(),
    };
    this.players.set(id, p);
    if (this.phase === "playing") this.placeFielders(false);
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.queue = (this.queue || []).filter((q) => q !== id);
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
    if (this.bat === id) { this.bat = null; this.nextBatter(Date.now()); }
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object" || this.phase !== "playing") return;
    const now = Date.now();
    if (id === this.bat) {
      if (num(inp.aim) && this.stage === "aim") this.aim = clamp(inp.aim, -KUTTI.AIM, KUTTI.AIM);
      if (num(inp.pop) && this.stage === "aim") this.pop(clamp(inp.pop, Math.max(this.aimAt, now - KUTTI.PROCESS_MS), now + 40));
      else if (num(inp.hit) && this.stage === "air") this.hit(clamp(inp.hit, Math.max(this.popAt + 1, now - KUTTI.PROCESS_MS), now + 40));
      return;
    }
    // fielders: run to a spot on the field, or steer with the keys
    if (Array.isArray(inp.go) && inp.go.length === 2 && inp.go.every(num)) { p.go = [clamp(inp.go[0], -KUTTI.FIELD_R, KUTTI.FIELD_R), clamp(inp.go[1], -300, KUTTI.FIELD_R)]; p.mv = null; }
    if (Array.isArray(inp.mv) && inp.mv.length === 2 && inp.mv.every(num)) { const l = Math.hypot(inp.mv[0], inp.mv[1]); p.mv = l > 0.01 ? [inp.mv[0] / Math.max(1, l), inp.mv[1] / Math.max(1, l)] : null; if (p.mv) p.go = null; }
  }

  balanceBots() {
    if (!this.bots || this.phase === "playing") return;
    const want = Math.min(6, Math.max(4, this.humans + 2));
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
    for (const p of this.players.values()) Object.assign(p, { score: 0, catches: 0, best: 0, coins: 0 });
    let l = this.list();
    if (this.teams) {
      const T = l.filter((p) => p.team === "T"), M = l.filter((p) => p.team === "M");
      l = []; for (let i = 0; i < Math.max(T.length, M.length); i++) { if (T[i]) l.push(T[i]); if (M[i]) l.push(M[i]); }
    }
    const innings = l.length <= 2 ? 3 : l.length <= 4 ? 2 : 1;
    this.queue = [];
    for (let k = 0; k < innings; k++) for (const p of l) this.queue.push(p.id);
    this.totalInnings = this.queue.length;
    this.bat = null;
    this.emit({ type: "game_start" });
    this.nextBatter(now);
  }

  placeFielders(snap) {
    const f = this.list().filter((p) => p.id !== this.bat);
    f.forEach((p, k) => { p.home = KUTTI.spot(k, f.length); if (snap) { p.x = p.home[0]; p.z = p.home[1]; } p.go = null; p.mv = null; p.chase = 0; });
    const b = this.players.get(this.bat);
    if (b) { b.x = -40; b.z = -30; }
  }

  nextBatter(now) {
    if (this.phase !== "playing") return;
    while (this.queue.length && !this.players.has(this.queue[0])) this.queue.shift();
    if (!this.queue.length) { this.endAt = now + 1200; this.bat = null; this.stage = null; return; }
    this.bat = this.queue.shift();
    this.hitNo = 0; this.inningsScore = 0;
    this.placeFielders(true);
    this.emit({ type: "k_bat", id: this.bat, n: this.totalInnings - this.queue.length, of: this.totalInnings });
    this.newAim(now + 1400);
  }

  newAim(at) {
    this.stage = "aim"; this.aimAt = at; this.aim = 0; this.fly = null; this.popAt = 0; this.popQ = 0;
    this.botPlan = null;
  }

  pop(ts) {
    this.popQ = KUTTI.meter(ts - this.aimAt);
    this.popAt = ts; this.stage = "air";
    this.emit({ type: "k_pop", id: this.bat, q: +this.popQ.toFixed(3), at: ts });
  }

  hit(ts) {
    const b = this.players.get(this.bat);
    const dt = ts - (this.popAt + KUTTI.sweet(this.popQ));
    const q = KUTTI.hitQ(dt), d = KUTTI.dist(this.popQ, q);
    const [lx, lz] = KUTTI.land(this.aim, dt, d);
    const F = KUTTI.flight(d);
    this.fly = { at: ts, F, lx, lz, d };
    this.stage = "fly";
    this.emit({ type: "k_hit", id: this.bat, q, dt: Math.round(dt), d: Math.round(d), lx: Math.round(lx), lz: Math.round(lz), at: ts, F: Math.round(F) });
    // bot fielders read the shot after a moment and the nearest couple chase it
    const f = this.list().filter((p) => p.id !== this.bat && p.bot).sort((a, c) => Math.hypot(a.x - lx, a.z - lz) - Math.hypot(c.x - lx, c.z - lz));
    f.forEach((p, i) => { p.chase = i < 2 ? ts + 300 + Math.random() * 300 : 0; p.speed = KUTTI.RUN * (0.6 + Math.random() * 0.16); });
    if (b) b.lastQ = q;
  }

  endHit(now, caughtBy) {
    const b = this.players.get(this.bat);
    this.hitNo++;
    let over = this.hitNo >= KUTTI.HITS;
    if (caughtBy) {
      caughtBy.score += CATCH_BONUS; caughtBy.catches++;
      this.emit({ type: "k_out", id: this.bat, by: caughtBy.id, lx: Math.round(this.fly.lx), lz: Math.round(this.fly.lz) });
      over = true;
    } else if (this.fly) {
      const kols = Math.floor(Math.hypot(this.fly.lx, this.fly.lz) / KUTTI.KOL);
      if (b) { b.score += kols; b.best = Math.max(b.best, kols); }
      this.inningsScore += kols;
      this.emit({ type: "k_land", id: this.bat, kols, lx: Math.round(this.fly.lx), lz: Math.round(this.fly.lz), left: KUTTI.HITS - this.hitNo });
    } else this.emit({ type: "k_miss", id: this.bat, left: KUTTI.HITS - this.hitNo });
    this.stage = "pause"; this.pauseUntil = now + PAUSE_MS; this.over = over;
    for (const p of this.players.values()) if (p.bot) { p.chase = 0; p.go = null; }
  }

  endGame(now) {
    this.phase = "results"; this.stage = null; this.bat = null;
    this.phaseEndsAt = now + RESULTS_MS;
    const l = this.list();
    let winnerTeam = null;
    if (this.teams) {
      const sum = (t) => l.filter((p) => p.team === t).reduce((a, p) => a + p.score, 0);
      winnerTeam = sum("T") > sum("M") ? "T" : sum("M") > sum("T") ? "M" : null;
    }
    const ranked = [...l].sort((a, b) => b.score - a.score || a.order - b.order);
    ranked.forEach((p, i) => { p.place = i + 1; p.coins = (COINS[i] || 5) + Math.round(p.score / 2) + (winnerTeam && p.team === winnerTeam ? 15 : 0); });
    this.results = { mode: "kutti", winnerTeam, players: ranked.map((p) => ({ id: p.id, place: p.place, name: p.name, district: p.district, color: p.color, bot: p.bot, team: p.team, score: p.score, best: p.best, catches: p.catches, coins: p.coins })) };
    this.emit({ type: "match_end", results: this.results });
    this.endAt = 0;
  }

  // ---------- bots batting ----------
  botAim() {
    // aim at the widest gap in the field, a bit randomly
    const f = this.list().filter((p) => p.id !== this.bat);
    let best = 0, bs = -Infinity;
    for (let a = -KUTTI.AIM; a <= KUTTI.AIM + 1e-6; a += 0.1) {
      const lx = Math.sin(a) * 1050, lz = Math.cos(a) * 1050;
      const gap = f.reduce((m, p) => Math.min(m, Math.hypot(p.x - lx, p.z - lz)), 5000) + Math.random() * 180;
      if (gap > bs) { bs = gap; best = a; }
    }
    return best;
  }

  botTiming(skill) {
    const r = Math.random();
    const mag = r < skill ? Math.random() * 65 : r < skill + 0.32 ? 85 + Math.random() * 70 : 175 + Math.random() * 110;
    return (Math.random() < 0.5 ? -1 : 1) * mag;
  }

  // ---------- loop ----------
  moveFielders(dt, now) {
    for (const p of this.players.values()) {
      if (p.id === this.bat) continue;
      let tx = null, tz = null, sp = KUTTI.RUN;
      if (p.bot) {
        if (this.stage === "fly" && p.chase && now >= p.chase) { tx = this.fly.lx; tz = this.fly.lz; sp = p.speed; }
        else if (this.stage !== "fly") { tx = p.home[0]; tz = p.home[1]; sp = KUTTI.RUN * 0.4; }
      } else if (p.mv) { p.x += p.mv[0] * KUTTI.RUN * dt; p.z += p.mv[1] * KUTTI.RUN * dt; }
      else if (p.go) { tx = p.go[0]; tz = p.go[1]; }
      if (tx !== null) {
        const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz), st = sp * dt;
        if (l <= st) { p.x = tx; p.z = tz; if (!p.bot) p.go = null; } else { p.x += (dx / l) * st; p.z += (dz / l) * st; }
      }
      const r = Math.hypot(p.x, p.z);
      if (r > KUTTI.FIELD_R) { p.x *= KUTTI.FIELD_R / r; p.z *= KUTTI.FIELD_R / r; }
      if (p.z < -250) p.z = -250;
      if (r < 140) { const k = 140 / Math.max(1, r); p.x *= k; p.z = Math.max(p.z * k, 80); } // stay off the pit
    }
  }

  tick() {
    const now = Date.now();
    const dt = this.lastTick ? Math.min(0.1, (now - this.lastTick) / 1000) : 0.05;
    this.lastTick = now;
    this.balanceBots();
    if (this.phase === "waiting") {
      if (this.players.size >= 2) { if (!this.startAt) this.startAt = now + 2500; if (now >= this.startAt) { this.startAt = 0; this.startGame(now); } }
      else this.startAt = 0;
      return;
    }
    if (this.phase === "results") { if (now >= this.phaseEndsAt) { this.phase = "waiting"; this.startAt = now + 1500; } return; }
    if (this.endAt) { if (now >= this.endAt) this.endGame(now); return; }
    if (this.players.size < 2) { this.phase = "waiting"; this.stage = null; return; }
    if (!this.bat || !this.players.get(this.bat)) { this.nextBatter(now); if (!this.bat) return; }
    this.moveFielders(dt, now);
    const b = this.players.get(this.bat);
    if (this.stage === "aim") {
      if (now < this.aimAt) return;
      if (b.bot) {
        if (!this.botPlan) {
          const skill = 0.4 + Math.random() * 0.2;
          // pop near the top of the meter, after a short look round
          const k = Math.ceil((now + 700 - this.aimAt - KUTTI.POP_MS / 2) / KUTTI.POP_MS);
          this.botPlan = { aim: this.botAim(), popAt: this.aimAt + k * KUTTI.POP_MS + KUTTI.POP_MS / 2 + (Math.random() - 0.5) * 360, hitDt: this.botTiming(skill) };
        }
        this.aim += (this.botPlan.aim - this.aim) * Math.min(1, dt * 4);
        if (now >= this.botPlan.popAt) this.pop(this.botPlan.popAt);
      } else if (now >= this.aimAt + KUTTI.TURN_MS) this.pop(now);
    } else if (this.stage === "air") {
      const end = this.popAt + KUTTI.air(this.popQ);
      if (b.bot && this.botPlan) { const at = this.popAt + KUTTI.sweet(this.popQ) + this.botPlan.hitDt; if (at < end && now >= at) { this.hit(at); return; } }
      if (now >= end + KUTTI.PROCESS_MS) { this.fly = null; this.endHit(now, null); }
    } else if (this.stage === "fly") {
      if (now >= this.fly.at + this.fly.F) {
        // caught if a fielder is under it when it comes down
        let by = null, bd = KUTTI.CATCH_R;
        for (const p of this.players.values()) { if (p.id === this.bat) continue; const d = Math.hypot(p.x - this.fly.lx, p.z - this.fly.lz); if (d <= bd) { bd = d; by = p; } }
        this.endHit(now, by);
      }
    } else if (this.stage === "pause") {
      if (now >= this.pauseUntil) { if (this.over) this.nextBatter(now); else this.newAim(now + 300); }
    }
  }

  snapshot() {
    const now = Date.now();
    const snap = {
      t: now, code: this.code, mode: "kutti", map: "kutti", phase: this.phase, teams: this.teams,
      stage: this.stage, bat: this.bat, hitNo: this.hitNo || 0, aim: +(this.aim || 0).toFixed(3),
      aimAt: this.aimAt || 0, popAt: this.popAt || 0, popQ: +(this.popQ || 0).toFixed(3), fly: this.stage === "fly" ? this.fly : null,
      inn: this.totalInnings ? this.totalInnings - (this.queue || []).length : 0, of: this.totalInnings || 0,
      startIn: this.startAt ? Math.max(0, this.startAt - now) : 0, nextIn: this.phase === "results" ? Math.max(0, this.phaseEndsAt - now) : 0,
      players: this.list().map((p) => ({ id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, tm: p.team || undefined, sc: p.score, ct: p.catches, co: p.coins, x: Math.round(p.x), z: Math.round(p.z), o: p.outfit, gl: p.glasses || 0 })),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { KuttiRoom };
