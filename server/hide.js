"use strict";
/* Hide & Seek (Olichukali). Reuses the shooting room's movement, bots and joining,
   but with no guns: seekers catch hiders by getting close and pressing CATCH. */
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { C } = SK;

const HIDE = {
  HIDE_MS: 30000,
  SEEK_MS: 3 * 60 * 1000,
  CATCH_RANGE: 62,
  CATCH_COOLDOWN: 500,
  CATCH_COINS: 5,
  CATCH_POINTS: 100,
  SURVIVE_COINS: 30,
  SURVIVE_POINTS: 300,
  SEEKER_SPEED: 1.08,
  SEE_RANGE: 900,
};

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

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
      Object.assign(p, { kills: 0, deaths: 0, points: 0, coins: 0, streak: 0, role: i < seekers ? "s" : "h", lastCatch: 0 });
      this.spawn(p, true);
    });
    this.emit({ type: "round_start", seekers: list.filter((p) => p.role === "s").map((p) => p.name) });
  }

  addPlayer(info) {
    const p = super.addPlayer(info);
    p.role = this.phase === "seeking" ? "s" : "h";
    p.lastCatch = 0;
    this.spawn(p, true);
    return p;
  }

  spawn(p, initial) {
    // seekers start together at the first spawn point; hiders spread out
    if (p.role === "s") {
      const [sx, sy] = this.map.spawns[0];
      const pos = SK.resolveCircle(this.map, sx + rand(-40, 40), sy + rand(-40, 40), C.PLAYER_R);
      Object.assign(p, { x: pos.x, y: pos.y, hp: C.MAX_HP, alive: true, respawnAt: 0, shieldUntil: 0 });
    } else {
      super.spawn(p, initial);
      p.shieldUntil = 0;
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

    // always keep at least one seeker (players join and leave mid-round)
    if (this.phase !== "results" && list.length >= 2 && !list.some((p) => p.role === "s")) {
      const p = pick(list);
      p.role = "s";
      this.spawn(p, true);
      this.emit({ type: "new_seeker", id: p.id, name: p.name });
    }

    if (this.phase === "hiding") {
      if (list.length < 2) this.phaseEndsAt = now + HIDE.HIDE_MS; // wait for a second player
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
      const frozen = p.role === "s" && this.phase === "hiding";
      if (!frozen) {
        const pos = SK.step(this.map, p.x, p.y, p.input.mx, p.input.my, dt, p.role === "s" ? HIDE.SEEKER_SPEED : 1);
        p.x = pos.x; p.y = pos.y;
      }
      p.a = p.input.a;
      if (p.role === "s" && this.phase === "seeking" && p.input.fire && now - p.lastCatch > HIDE.CATCH_COOLDOWN) {
        p.lastCatch = now;
        this.tryCatch(p, list);
      }
      p.input.reload = false;
    }
  }

  tryCatch(seeker, list) {
    let best = null, bd = Infinity;
    for (const h of list) {
      if (h.role !== "h") continue;
      const d = Math.hypot(h.x - seeker.x, h.y - seeker.y);
      if (d < HIDE.CATCH_RANGE && d < bd && SK.lineClear(this.map, seeker.x, seeker.y, h.x, h.y)) { bd = d; best = h; }
    }
    this.emit({ type: "catch_try", id: seeker.id, ok: !!best });
    if (!best) return;
    best.role = "s";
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
    let mx = 0, my = 0;
    p.input.fire = false;
    if (p.role === "h") {
      // flee from a visible seeker, otherwise go to a hiding spot and stay still
      let threat = null, td = Infinity;
      if (this.phase === "seeking") for (const o of list) {
        if (o.role !== "s") continue;
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < 480 && d < td && SK.lineClear(this.map, p.x, p.y, o.x, o.y)) { td = d; threat = o; }
      }
      if (threat) {
        const ang = Math.atan2(p.y - threat.y, p.x - threat.x) + Math.sin(now / 700) * 0.5;
        mx = Math.cos(ang); my = Math.sin(ang); ai.wp = null;
      } else {
        if (!ai.wp) {
          // a spot far from the seeker base, near something solid
          const base = this.map.spawns[0];
          const far = this.map.spawns.slice(1).sort((a, b) => Math.hypot(b[0] - base[0], b[1] - base[1]) - Math.hypot(a[0] - base[0], a[1] - base[1]));
          ai.wp = pick(far.slice(0, 8)).slice();
          ai.wp[0] += rand(-60, 60); ai.wp[1] += rand(-60, 60);
        }
        const d = Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y);
        if (d > 30) { const ang = Math.atan2(ai.wp[1] - p.y, ai.wp[0] - p.x); mx = Math.cos(ang); my = Math.sin(ang); }
      }
      if (mx || my) p.input.a = Math.atan2(my, mx);
    } else if (this.phase === "seeking") {
      let target = null, td = Infinity;
      for (const o of list) {
        if (o.role !== "h") continue;
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < 650 && d < td && SK.lineClear(this.map, p.x, p.y, o.x, o.y)) { td = d; target = o; }
      }
      if (target) {
        const ang = Math.atan2(target.y - p.y, target.x - p.x);
        mx = Math.cos(ang); my = Math.sin(ang); p.input.a = ang;
        p.input.fire = td < HIDE.CATCH_RANGE - 8 && Math.random() < 0.35;
      } else {
        if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 40) ai.wp = pick(this.map.spawns).slice();
        const ang = Math.atan2(ai.wp[1] - p.y, ai.wp[0] - p.x);
        mx = Math.cos(ang); my = Math.sin(ang); p.input.a = ang;
      }
    }
    if (SK.inWater(this.map, p.x, p.y) && !(mx || my)) { const s = this.map.spawns[1]; mx = s[0] - p.x; my = s[1] - p.y; }
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5 && (mx || my)) {
      ai.stuck += dt;
      if (ai.stuck > 0.6) { ai.wp = pick(this.map.spawns).slice(); ai.stuck = 0; }
    } else ai.stuck = 0;
    ai.lastX = p.x; ai.lastY = p.y;
    p.input.mx = mx; p.input.my = my;
  }

  // ---------- network ----------
  snapshot() {
    const snap = super.snapshot();
    snap.mode = "hide";
    const roles = new Map([...this.players.values()].map((p) => [p.id, p.role]));
    for (const p of snap.players) { p.r = roles.get(p.id); p.hp = C.MAX_HP; p.al = 1; p.sh = 0; }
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
