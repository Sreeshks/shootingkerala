"use strict";
/* Hide & Seek, prop-hunt style (Olichukali).
   Hiders turn into everyday Kerala things (kudam, vaikol, chakka…) and blend in with the real ones
   placed around the map. Seekers must catch them up close; grabbing a real object stuns the seeker.
   Hiders whistle every so often, so they can't just sit forever. Caught hiders become seekers. */
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { C, DISGUISES } = SK;

const HIDE = {
  HIDE_MS: (+process.env.HIDE_SECONDS || 30) * 1000,
  SEEK_MS: 150000,
  CATCH_RANGE: 72,
  CATCH_CONE: 1.1,      // radians either side of where the seeker faces
  CATCH_COOLDOWN: 600,
  STUN_MS: 2000,
  TAUNT_EVERY: 25000,
  CATCH_COINS: 5,
  CATCH_POINTS: 100,
  SURVIVE_COINS: 30,
  SURVIVE_POINTS: 300,
  ALIVE_POINTS: 10,     // every 10 s a hider stays hidden
  SEEKER_SPEED: 1.08,
  SEE_RANGE: 900,
};
const KINDS = DISGUISES.map((d) => d.id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

class HideRoom extends Room {
  constructor(code, opts) {
    super(code, opts);
    this.mode = "hide";
  }

  startMatch() {
    const now = Date.now();
    this.mode = "hide";
    this.phase = "hiding";
    this.phaseEndsAt = now + HIDE.HIDE_MS;
    this.bullets = [];
    this.pickups = [];
    this.leaderId = null;
    this.results = null;
    const list = [...this.players.values()];
    const seekers = Math.max(1, Math.round(list.length / 4));
    list.sort(() => Math.random() - 0.5);
    list.forEach((p, i) => {
      Object.assign(p, { kills: 0, deaths: 0, points: 0, coins: 0, streak: 0, role: i < seekers ? "s" : "h", lastCatch: 0, stunUntil: 0, aliveTick: now });
      p.dg = p.role === "h" ? pick(KINDS) : null;
      p.nextTaunt = now + HIDE.HIDE_MS + rand(8000, HIDE.TAUNT_EVERY);
      if (p.ai) p.ai.hideSpot = null;
      this.spawn(p, true);
    });
    this.emit({ type: "round_start", seekers: list.filter((p) => p.role === "s").map((p) => p.name) });
  }

  addPlayer(info) {
    const p = super.addPlayer(info);
    p.role = this.phase === "seeking" ? "s" : "h";
    p.dg = p.role === "h" ? pick(KINDS) : null;
    p.lastCatch = 0; p.stunUntil = 0; p.aliveTick = Date.now();
    p.nextTaunt = Date.now() + rand(10000, HIDE.TAUNT_EVERY);
    this.spawn(p, true);
    return p;
  }

  setInput(id, inp) {
    super.setInput(id, inp);
    const p = this.players.get(id);
    if (p && p.role === "h" && typeof inp.dg === "string" && KINDS.includes(inp.dg)) p.dg = inp.dg;
  }

  spawn(p, initial) {
    if (p.role === "s") {
      const [sx, sy] = this.map.spawns[0];
      const pos = SK.resolveCircle(this.map, sx + rand(-40, 40), sy + rand(-40, 40), C.PLAYER_R);
      Object.assign(p, { x: pos.x, y: pos.y, hp: C.MAX_HP, alive: true, respawnAt: 0, shieldUntil: 0 });
    } else {
      // hiders start away from the seekers' base
      const base = this.map.spawns[0];
      const far = this.map.spawns.filter(([x, y]) => Math.hypot(x - base[0], y - base[1]) > 700);
      const [sx, sy] = pick(far.length ? far : this.map.spawns);
      const pos = SK.resolveCircle(this.map, sx + rand(-60, 60), sy + rand(-60, 60), C.PLAYER_R);
      Object.assign(p, { x: pos.x, y: pos.y, hp: C.MAX_HP, alive: true, respawnAt: 0, shieldUntil: 0 });
    }
  }

  ranking() {
    return [...this.players.values()].sort((a, b) => b.points - a.points || b.kills - a.kills || a.joinedAt - b.joinedAt);
  }

  endMatch(winner) {
    this.phase = "results";
    this.phaseEndsAt = Date.now() + C.RESULTS_MS;
    for (const p of this.players.values()) {
      p.survived = p.role === "h";
      if (p.survived) { p.coins += HIDE.SURVIVE_COINS; p.points += HIDE.SURVIVE_POINTS; }
    }
    const ranking = this.ranking();
    const dm = new Map();
    for (const p of this.players.values()) {
      const d = dm.get(p.district) || { district: p.district, players: 0, kills: 0, points: 0 };
      d.players++; d.kills += p.kills; d.points += p.points; dm.set(p.district, d);
    }
    this.results = {
      mode: "hide",
      winner,
      players: ranking.map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, kills: p.kills, deaths: p.deaths, points: p.points, coins: p.coins, color: p.color, bot: p.bot, role: p.role, survived: p.survived })),
      districts: [...dm.values()].sort((a, b) => b.points - a.points),
    };
    this.emit({ type: "match_end", results: this.results });
  }

  tick(dt) {
    const now = Date.now();
    if (this.bots) this.balanceBots();
    const list = [...this.players.values()];

    if (this.phase !== "results" && list.length >= 2 && !list.some((p) => p.role === "s")) {
      const p = pick(list);
      p.role = "s"; p.dg = null;
      this.spawn(p, true);
      this.emit({ type: "new_seeker", id: p.id, name: p.name });
    }

    if (this.phase === "hiding") {
      if (list.length < 2) this.phaseEndsAt = now + HIDE.HIDE_MS;
      else if (now >= this.phaseEndsAt) {
        this.phase = "seeking";
        this.phaseEndsAt = now + HIDE.SEEK_MS;
        this.emit({ type: "seek_start" });
      }
    } else if (this.phase === "seeking") {
      const hiders = list.filter((p) => p.role === "h").length;
      if (hiders === 0) this.endMatch("seekers");
      else if (now >= this.phaseEndsAt) this.endMatch("hiders");
    } else if (this.phase === "results" && now >= this.phaseEndsAt) {
      this.startMatch();
    }
    if (this.phase === "results") return;

    for (const p of list) {
      if (p.bot) this.thinkHide(p, dt, now);
      const frozen = (p.role === "s" && this.phase === "hiding") || now < p.stunUntil;
      if (!frozen) {
        const pos = SK.step(this.map, p.x, p.y, p.input.mx, p.input.my, dt, p.role === "s" ? HIDE.SEEKER_SPEED : 1);
        p.moving = Math.hypot(pos.x - p.x, pos.y - p.y) > 0.5;
        p.x = pos.x; p.y = pos.y;
      } else p.moving = false;
      p.a = p.input.a;
      if (p.role === "s" && this.phase === "seeking" && p.input.fire && !frozen && now - p.lastCatch > HIDE.CATCH_COOLDOWN) {
        p.lastCatch = now;
        this.tryCatch(p, list, now);
      }
      if (p.role === "h" && this.phase === "seeking") {
        if (now - p.aliveTick >= 10000) { p.aliveTick = now; p.points += HIDE.ALIVE_POINTS; }
        if (now >= p.nextTaunt) {
          p.nextTaunt = now + HIDE.TAUNT_EVERY + rand(-4000, 4000);
          this.emit({ type: "taunt", id: p.id, x: Math.round(p.x), y: Math.round(p.y) });
        }
      }
      p.input.reload = false;
    }
  }

  inCone(seeker, x, y) {
    const d = Math.hypot(x - seeker.x, y - seeker.y);
    if (d > HIDE.CATCH_RANGE) return Infinity;
    if (d > 30 && Math.abs(angDiff(seeker.a, Math.atan2(y - seeker.y, x - seeker.x))) > HIDE.CATCH_CONE) return Infinity;
    return d;
  }

  tryCatch(seeker, list, now) {
    let best = null, bd = Infinity;
    for (const h of list) {
      if (h.role !== "h") continue;
      const d = this.inCone(seeker, h.x, h.y);
      if (d < bd && SK.lineClear(this.map, seeker.x, seeker.y, h.x, h.y)) { bd = d; best = h; }
    }
    if (!best) {
      // grabbed a real object? that costs the seeker
      const decoy = (this.map.decoys || []).find((o) => this.inCone(seeker, o.x, o.y) < Infinity);
      if (decoy) {
        seeker.stunUntil = now + HIDE.STUN_MS;
        this.emit({ type: "wrong", id: seeker.id, kind: decoy.kind, x: decoy.x, y: decoy.y });
      } else this.emit({ type: "catch_try", id: seeker.id, ok: false });
      return;
    }
    best.role = "s";
    best.dg = null;
    best.deaths++;
    seeker.kills++;
    seeker.coins += HIDE.CATCH_COINS;
    seeker.points += HIDE.CATCH_POINTS;
    const left = list.filter((p) => p.role === "h").length;
    this.emit({
      type: "caught",
      seeker: { id: seeker.id, name: seeker.name, district: seeker.district, color: seeker.color },
      hider: { id: best.id, name: best.name, district: best.district, color: best.color },
      x: Math.round(best.x), y: Math.round(best.y), left,
    });
  }

  // ---------- bots ----------
  thinkHide(p, dt, now) {
    const ai = p.ai;
    const list = [...this.players.values()];
    const decoys = this.map.decoys || [];
    let mx = 0, my = 0;
    p.input.fire = false;
    if (p.role === "h") {
      // pick a real object far from the seekers, take its shape, stand right next to it and freeze
      if (!ai.hideSpot) {
        const base = this.map.spawns[0];
        const far = decoys.filter((o) => Math.hypot(o.x - base[0], o.y - base[1]) > 600);
        const o = pick(far.length ? far : decoys);
        const a = rand(0, Math.PI * 2);
        ai.hideSpot = [o.x + Math.cos(a) * 48, o.y + Math.sin(a) * 48, o.kind];
      }
      const [hx, hy, kind] = ai.hideSpot;
      const d = Math.hypot(hx - p.x, hy - p.y);
      if (d > 14) { const ang = Math.atan2(hy - p.y, hx - p.x); mx = Math.cos(ang); my = Math.sin(ang); p.input.a = ang; }
      else p.dg = kind;
      // a seeker right next to them: sometimes panic and run to a new spot
      if (this.phase === "seeking") for (const o of list) {
        if (o.role === "s" && Math.hypot(o.x - p.x, o.y - p.y) < 110 && Math.random() < 0.004) { ai.hideSpot = null; break; }
      }
    } else if (this.phase === "seeking") {
      // seekers notice moving hiders easily, still ones only sometimes
      let target = ai.suspect && this.players.get(ai.suspect);
      if (target && target.role !== "h") target = null;
      if (!target) {
        for (const o of list) {
          if (o.role !== "h") continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d > 420 || !SK.lineClear(this.map, p.x, p.y, o.x, o.y)) continue;
          const chance = (o.moving ? 0.06 : 0.003) * (d < 160 ? 3 : 1);
          if (Math.random() < chance) { target = o; ai.suspect = o.id; break; }
        }
      }
      let goal;
      if (target) goal = [target.x, target.y];
      else {
        // walk from one object to the next, now and then grabbing a real one by mistake
        if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 50) {
          const o = pick(decoys.length ? decoys : this.map.spawns.map(([x, y]) => ({ x, y })));
          ai.wp = [o.x, o.y];
          ai.grab = Math.random() < 0.15;
        }
        goal = ai.wp;
      }
      const d = Math.hypot(goal[0] - p.x, goal[1] - p.y);
      const ang = Math.atan2(goal[1] - p.y, goal[0] - p.x);
      p.input.a = ang;
      if (d > 40) { mx = Math.cos(ang); my = Math.sin(ang); }
      if (target && d < HIDE.CATCH_RANGE - 10) p.input.fire = true;
      else if (!target && ai.grab && d < 60) { p.input.fire = true; ai.grab = false; }
    }
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5 && (mx || my)) {
      ai.stuck += dt;
      if (ai.stuck > 0.8) { ai.wp = pick(this.map.spawns).slice(); ai.hideSpot = null; ai.stuck = 0; }
    } else ai.stuck = 0;
    ai.lastX = p.x; ai.lastY = p.y;
    p.input.mx = mx; p.input.my = my;
  }

  // ---------- network ----------
  snapshot() {
    const now = Date.now();
    const snap = super.snapshot();
    snap.mode = "hide";
    for (const p of snap.players) {
      const q = this.players.get(p.id);
      if (!q) continue;
      p.r = q.role; p.dg = q.role === "h" ? q.dg : undefined; p.stn = now < q.stunUntil ? 1 : 0;
      p.hp = C.MAX_HP; p.al = 1; p.sh = 0;
    }
    snap.bullets = [];
    snap.pickups = [];
    snap.hidersLeft = [...this.players.values()].filter((p) => p.role === "h").length;
    return snap;
  }

  // seekers only receive hiders they can actually see
  filterFor(snap, viewerId) {
    const viewer = this.players.get(viewerId);
    if (!viewer || viewer.role !== "s" || snap.phase === "results") return snap;
    const players = snap.players.filter((p) => {
      if (p.r !== "h") return true;
      if (snap.phase === "hiding") return false;
      const d = Math.hypot(p.x - viewer.x, p.y - viewer.y);
      return d < 140 || (d < HIDE.SEE_RANGE && SK.lineClear(this.map, viewer.x, viewer.y, p.x, p.y));
    });
    return { ...snap, players };
  }
}

module.exports = { HideRoom, HIDE };
