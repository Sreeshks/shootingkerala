"use strict";
const SK = require("../shared/map.js");
const { C, WEAPONS } = SK;

const BOT_NAMES = ["Kuttan", "Appu", "Unni", "Chandu", "Biju", "Shaji", "Pappan", "Dasan", "Vijayan", "Ammini", "Kunjumon", "Sasi"];
const COLORS = ["#e63946", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#8338ec", "#ff006e", "#06d6a0", "#118ab2", "#ef476f", "#ffd166", "#3a86ff"];
const BOT_TARGET = 4;
const PICKUPS = {
  coin:   { cap: 12, coins: 5, heal: 0 },
  thenga: { cap: 8,  coins: 3, heal: 15, tree: "coconut" },
  manga:  { cap: 5,  coins: 2, heal: 25, tree: "mango" },
  chakka: { cap: 3,  coins: 5, heal: 40, tree: "jack" },
};
// bot difficulty (easier than before: they see less, react slower, aim worse, hit softer)
const BOT = { SEE: 650, REACT: 1.0, RANGE: 520, TURN: 2.4, WOBBLE: 0.22, BURST: 1.1, PAUSE: 1.1, DMG: 0.6 };
const TEAM = { COLORS: { T: "#2f9e5b", M: "#f2a03a" }, WIN_COINS: 30 }; // keep at least this many players when bots are on

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class Room {
  constructor(code, { bots = false, isPublic = false, mapId = "gramam", teams = false } = {}) {
    this.teams = !!teams;
    this.teamKills = { T: 0, M: 0 };
    this.code = code;
    this.mode = "shoot";
    this.map = SK.MAPS[mapId] || SK.ADV_MAPS[mapId] || SK.POLICE_MAPS[mapId] || SK.getMap("gramam");
    this.botTarget = BOT_TARGET;
    this.bots = bots;
    this.isPublic = isPublic;
    this.players = new Map();
    this.bullets = [];
    this.pickups = [];
    this.events = [];            // queued events sent with the next snapshot
    this.nextId = 1;
    this.leaderId = null;
    this.mangoAt = this.map.mangoTrees.map(() => Date.now() + 8000);
    this.colorIdx = 0;
    this.startMatch();
  }

  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }

  startMatch() {
    this.phase = "playing";
    this.phaseEndsAt = Date.now() + C.MATCH_MS;
    this.bullets = [];
    this.pickups = [];
    this.leaderId = null;
    this.results = null;
    this.teamKills = { T: 0, M: 0 };
    for (const p of this.players.values()) {
      Object.assign(p, { kills: 0, deaths: 0, points: 0, coins: 0, streak: 0 });
      this.spawn(p, true);
    }
    this.emit({ type: "match_start" });
  }

  endMatch() {
    this.phase = "results";
    this.phaseEndsAt = Date.now() + C.RESULTS_MS;
    this.bullets = [];
    const ranking = this.ranking();
    const districts = this.districtRanking();
    let winner = null;
    if (this.teams) {
      winner = this.teamKills.T > this.teamKills.M ? "T" : this.teamKills.M > this.teamKills.T ? "M" : "draw";
      for (const p of this.players.values()) if (p.team === winner) { p.coins += TEAM.WIN_COINS; p.points += 300; }
    }
    this.results = {
      teams: this.teams ? { ...this.teamKills, winner } : null,
      players: ranking.map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, kills: p.kills, deaths: p.deaths, points: p.points, coins: p.coins, color: p.color, bot: p.bot, team: p.team })),
      districts,
    };
    this.emit({ type: "match_end", results: this.results });
  }

  ranking() {
    return [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.points - a.points || a.joinedAt - b.joinedAt);
  }

  districtRanking() {
    const map = new Map();
    for (const p of this.players.values()) {
      const d = map.get(p.district) || { district: p.district, players: 0, kills: 0 };
      d.players++; d.kills += p.kills;
      map.set(p.district, d);
    }
    return [...map.values()].sort((a, b) => b.kills - a.kills || b.players - a.players);
  }

  emit(ev) { this.events.push(ev); }

  addPlayer({ id, name, district, bot = false, weapon = "pistol", weapons = null, outfit = "mundu", glasses = false, team = null, oc = "" }) {
    let tm = null;
    if (this.teams) {
      const n = { T: 0, M: 0 };
      for (const o of this.players.values()) if (o.team) n[o.team]++;
      tm = (team === "T" || team === "M") && n[team] < C.MAX_PLAYERS / 2 ? team : n.T <= n.M ? "T" : "M";
    }
    if (bot) {
      weapon = pick(["pistol", "pistol", "pistol", "chappal", "manga", "mutta", "unakka", "pazham"]);
      outfit = pick(Object.keys(SK.OUTFITS));
      glasses = SK.botExtras();
    }
    const extra = !bot && Array.isArray(weapons) ? weapons.filter((w) => WEAPONS[w]) : [];
    const loadout = [...new Set([WEAPONS[weapon] ? weapon : "pistol", ...extra, "pistol"])];
    const p = {
      id, name, district, bot,
      color: tm ? TEAM.COLORS[tm] : COLORS[this.colorIdx++ % COLORS.length], team: tm,
      x: 0, y: 0, a: 0, hp: C.MAX_HP, alive: true, respawnAt: 0, shieldUntil: 0,
      kills: 0, deaths: 0, points: 0, coins: 0, streak: 0,
      loadout, wi: 0, weapon: loadout[0], ammo: WEAPONS[loadout[0]].mag, ammoBy: {}, reloadUntil: 0, lastShot: 0,
      outfit: SK.OUTFITS[outfit] ? outfit : "mundu", glasses: SK.cleanExtras(glasses), oc: /^#[0-9a-f]{6},#[0-9a-f]{6}$/i.test(oc) ? oc : "",
      input: { mx: 0, my: 0, a: 0, fire: false, reload: false },
      joinedAt: Date.now(),
      ai: bot ? { wp: null, stuck: 0, lastX: 0, lastY: 0, react: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0 } : null,
    };
    this.players.set(id, p);
    this.spawn(p, true);
    if (!bot) this.emit({ type: "joined", name, district });
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (!p.bot) this.emit({ type: "left", name: p.name, district: p.district });
    if (this.leaderId === id) this.updateLeader();
  }

  spawn(p, initial = false) {
    // pick the spawn point furthest from other living players
    let best = null, bestD = -1;
    const midX = this.map.world.w / 2;
    for (const [sx, sy] of this.map.spawns) {
      let minD = Infinity;
      for (const o of this.players.values()) if (o !== p && o.alive && (!p.team || o.team !== p.team)) minD = Math.min(minD, Math.hypot(o.x - sx, o.y - sy));
      let score = minD + rand(0, 250);
      if (p.team && (p.team === "T") !== (sx < midX)) score -= 3000;
      if (score > bestD) { bestD = score; best = [sx, sy]; }
    }
    const pos = SK.resolveCircle(this.map, best[0], best[1], C.PLAYER_R);
    Object.assign(p, {
      x: pos.x, y: pos.y, hp: C.MAX_HP, alive: true, respawnAt: 0,
      shieldUntil: Date.now() + (initial ? 1000 : C.SHIELD_MS),
      ammo: WEAPONS[p.weapon].mag, reloadUntil: 0, ammoBy: Object.fromEntries(p.loadout.map((w) => [w, WEAPONS[w].mag])),
    });
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object") return;
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    p.input.mx = SK.clamp(num(inp.mx), -1, 1);
    p.input.my = SK.clamp(num(inp.my), -1, 1);
    p.input.a = num(inp.a);
    p.input.fire = !!inp.fire;
    if (typeof inp.q === "number") p.lastSeq = inp.q;
    if (inp.jump && Date.now() - (p.jumpAt || 0) > 750) p.jumpAt = Date.now();
    if (inp.reload) p.input.reload = true;
    if (inp.sw) p.input.sw = true;
  }

  // ---------------- simulation ----------------
  // outfit / glasses bought or changed during a match
  setLoadout(id, lo) {
    const p = this.players.get(id);
    if (!p || !lo) return;
    if (typeof lo.outfit === "string" && SK.OUTFITS[lo.outfit]) p.outfit = lo.outfit;
    if (lo.glasses !== undefined) p.glasses = SK.cleanExtras(lo.glasses);
    if (lo.oc !== undefined) p.oc = /^#[0-9a-f]{6},#[0-9a-f]{6}$/i.test(lo.oc) ? lo.oc : "";
    if (typeof lo.weapon === "string" && WEAPONS[lo.weapon]) {
      if (!p.loadout.includes(lo.weapon)) p.loadout.push(lo.weapon);
      p.ammoBy[p.weapon] = p.ammo;
      p.weapon = lo.weapon;
      p.wi = p.loadout.indexOf(lo.weapon);
      p.ammo = p.ammoBy[p.weapon] ?? WEAPONS[p.weapon].mag;
      p.reloadUntil = 0;
    }
  }

  tick(dt) {
    const now = Date.now();
    if (this.phase === "playing" && now >= this.phaseEndsAt) this.endMatch();
    else if (this.phase === "results" && now >= this.phaseEndsAt) this.startMatch();

    if (this.bots) this.balanceBots();
    if (this.phase !== "playing") return;

    for (const p of this.players.values()) {
      if (!p.alive) {
        if (now >= p.respawnAt) this.spawn(p);
        continue;
      }
      this.updatePlayer(p, dt, now);
    }

    this.updateBullets(dt, now);
    this.updatePickups(now);
  }

  // move, switch, reload and shoot for one living player
  updatePlayer(p, dt, now) {
    if (p.bot) this.think(p, dt, now);
    const mul = (this.speedFor ? this.speedFor(p) : 1) * (now < (p.slowUntil || 0) ? 0.6 : 1);
    const pos = this.stepFor ? this.stepFor(p, dt, mul) : SK.step(this.map, p.x, p.y, p.input.mx, p.input.my, dt, mul);
    p.x = pos.x; p.y = pos.y; p.a = p.input.a;

    if (p.input.sw && p.loadout.length > 1) {
      p.ammoBy[p.weapon] = p.ammo;
      p.wi = (p.wi + 1) % p.loadout.length;
      p.weapon = p.loadout[p.wi];
      p.ammo = p.ammoBy[p.weapon] ?? WEAPONS[p.weapon].mag;
      p.reloadUntil = 0;
      p.lastShot = now - WEAPONS[p.weapon].interval + 250;
    }
    p.input.sw = false;
    const w = WEAPONS[p.weapon];
    if (p.reloadUntil && now >= p.reloadUntil) { p.ammo = w.mag; p.reloadUntil = 0; }
    if (p.input.reload && !p.reloadUntil && p.ammo < w.mag) p.reloadUntil = now + w.reload;
    p.input.reload = false;
    if (p.input.fire && !p.reloadUntil && p.ammo > 0 && now - p.lastShot >= w.interval && !SK.inWater(this.map, p.x, p.y)) {
      this.fire(p, w, now);
    }
  }

  fire(p, w, now) {
    p.lastShot = now;
    p.ammo--;
    if (p.ammo <= 0) p.reloadUntil = now + w.reload;
    // using a weapon removes the spawn shield
    p.shieldUntil = Math.min(p.shieldUntil, now);
    const ox = p.x + Math.cos(p.a) * (C.PLAYER_R + 8), oy = p.y + Math.sin(p.a) * (C.PLAYER_R + 8);
    if (SK.blocksBullet(this.map, ox, oy)) return; // muzzle inside a wall
    for (let i = 0; i < (w.pellets || 1); i++) {
      const ang = p.a + rand(-w.spread, w.spread);
      this.bullets.push({
        id: this.nextId++, owner: p.id, x: ox, y: oy,
        vx: Math.cos(ang) * w.speed, vy: Math.sin(ang) * w.speed,
        left: w.range * (w.pellets ? rand(0.8, 1) : 1), dmg: w.dmg, kind: w.id, boom: w.boom || 0, slow: w.slow || 0, knock: w.knock || 0,
      });
    }
    this.emit({ type: "shot", id: p.id, w: w.id, x: Math.round(ox), y: Math.round(oy), a: +p.a.toFixed(3) });
  }

  updateBullets(dt, now) {
    const keep = [];
    for (const b of this.bullets) {
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
      let dead = false;

      // hit players along the path
      let hit = null, hitD = Infinity;
      for (const p of this.players.values()) {
        if (!p.alive || p.id === b.owner) continue;
        if (SK.segDist(p.x, p.y, b.x, b.y, nx, ny) < C.PLAYER_R + 3) {
          const d = Math.hypot(p.x - b.x, p.y - b.y);
          if (d < hitD) { hitD = d; hit = p; }
        }
      }
      // walls along the path (sampled)
      const segLen = Math.hypot(nx - b.x, ny - b.y), n = Math.max(1, Math.ceil(segLen / 8));
      let wallD = Infinity;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        if (SK.blocksBullet(this.map, b.x + (nx - b.x) * t, b.y + (ny - b.y) * t)) { wallD = segLen * t; break; }
      }
      if (wallD < Infinity && wallD < hitD) {
        const hx = b.x + (nx - b.x) * (wallD / segLen) - Math.sign(b.vx) * 4, hy = b.y + (ny - b.y) * (wallD / segLen) - Math.sign(b.vy) * 4;
        if (b.boom) this.explode(b, hx, hy, now);
        else this.emit({ type: "spark", x: Math.round(hx), y: Math.round(hy) });
        dead = true;
      } else if (hit) {
        dead = true;
        if (b.boom) this.explode(b, hit.x, hit.y, now); else this.damage(hit, b, now);
      }
      b.x = nx; b.y = ny; b.left -= segLen;
      if (b.left <= 0 && !dead) { dead = true; if (b.boom) this.explode(b, b.x, b.y, now); }
      if (!dead) keep.push(b);
    }
    this.bullets = keep;
  }

  explode(b, x, y, now) {
    this.emit({ type: "boom", x: Math.round(x), y: Math.round(y), r: b.boom });
    for (const p of [...this.players.values()]) {
      if (!p.alive || p.id === b.owner) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d > b.boom + C.PLAYER_R || !SK.lineClear(this.map, x, y, p.x, p.y)) continue;
      this.damage(p, { owner: b.owner, dmg: Math.round(b.dmg * (1 - 0.5 * Math.min(1, d / b.boom))), slow: b.slow, knock: b.knock, vx: p.x - x, vy: p.y - y }, now);
    }
  }

  damage(victim, b, now) {
    const shooter = this.players.get(b.owner);
    if (shooter && shooter.bot && !victim.bot) b = { ...b, dmg: Math.max(1, Math.round(b.dmg * BOT.DMG)) };
    if (this.teams && shooter && shooter.team && shooter.team === victim.team) return;
    if (now < victim.shieldUntil) { this.emit({ type: "blocked", x: Math.round(victim.x), y: Math.round(victim.y) }); return; }
    victim.hp -= b.dmg;
    // funny weapons: soaked / slipped / smelly people walk slower, and the broom and kadai knock you back
    if (b.slow) victim.slowUntil = now + b.slow;
    if (b.knock) { const l = Math.hypot(b.vx || 0, b.vy || 0) || 1; const pos = SK.resolveCircle(this.map, victim.x + ((b.vx || 0) / l) * b.knock, victim.y + ((b.vy || 0) / l) * b.knock, C.PLAYER_R); victim.x = pos.x; victim.y = pos.y; }
    this.emit({ type: "hit", id: victim.id, by: b.owner, x: Math.round(victim.x), y: Math.round(victim.y), dmg: b.dmg });
    if (victim.hp <= 0) this.kill(this.players.get(b.owner), victim, now);
  }

  kill(killer, victim, now) {
    victim.hp = 0;
    victim.alive = false;
    victim.deaths++;
    victim.streak = 0;
    victim.respawnAt = now + C.RESPAWN_MS;

    const wasLeader = this.leaderId === victim.id;
    const bonus = [];
    if (killer && killer !== victim) {
      killer.kills++;
      if (this.teams && killer.team) { this.teamKills[killer.team]++; }
      killer.points += C.KILL_POINTS;
      killer.coins += C.KILL_COINS;
      killer.streak++;
      const sb = C.STREAK_BONUS[killer.streak];
      if (sb) { killer.coins += sb; bonus.push({ label: `${killer.streak} kill streak`, coins: sb }); }
      if (wasLeader && victim.kills > 0) { killer.coins += C.LEADER_BONUS; bonus.push({ label: "Took down the leader", coins: C.LEADER_BONUS }); }
    }
    this.emit({
      type: "kill",
      killer: killer ? { id: killer.id, name: killer.name, district: killer.district, color: killer.color } : null,
      victim: { id: victim.id, name: victim.name, district: victim.district, color: victim.color },
      streak: killer ? killer.streak : 0,
      bonus,
      respawnAt: victim.respawnAt,
    });
    this.updateLeader();
  }

  updateLeader() {
    const top = this.ranking()[0];
    const newLeader = top && top.kills > 0 ? top.id : null;
    if (newLeader && newLeader !== this.leaderId) {
      this.emit({ type: "new_leader", id: top.id, name: top.name, district: top.district });
    }
    this.leaderId = newLeader;
  }

  // fruit under the trees and coins on the ground: coins + health
  updatePickups(now) {
    if (now >= (this.nextPick || 0)) {
      this.nextPick = now + 1500;
      const counts = {};
      for (const m of this.pickups) counts[m.kind] = (counts[m.kind] || 0) + 1;
      const kinds = Object.keys(PICKUPS).filter((k) => (counts[k] || 0) < PICKUPS[k].cap);
      if (kinds.length) {
        const kind = pick(kinds), info = PICKUPS[kind];
        const trees = info.tree ? this.map.trees.filter((t) => t.kind === info.tree) : null;
        for (let tries = 0; tries < 10; tries++) {
          let x, y;
          if (trees && trees.length) { const t = pick(trees), a = rand(0, Math.PI * 2), d = rand(t.r + 22, t.canopy); x = t.x + Math.cos(a) * d; y = t.y + Math.sin(a) * d; }
          else { const sp = pick(this.map.spawns); x = sp[0] + rand(-260, 260); y = sp[1] + rand(-260, 260); }
          const r = SK.resolveCircle(this.map, x, y, 12);
          if (Math.hypot(r.x - x, r.y - y) < 1 && !SK.inWater(this.map, x, y)) { this.pickups.push({ id: this.nextId++, kind, x: Math.round(x), y: Math.round(y) }); break; }
        }
      }
    }
    this.pickups = this.pickups.filter((m) => {
      for (const p of this.players.values()) {
        if (!p.alive || Math.abs(p.x - m.x) > 40 || Math.abs(p.y - m.y) > 40) continue;
        if (Math.hypot(p.x - m.x, p.y - m.y) < C.PLAYER_R + 16) {
          const it = PICKUPS[m.kind];
          p.hp = Math.min(C.MAX_HP, p.hp + it.heal);
          p.coins += it.coins;
          this.emit({ type: "pickup", id: p.id, kind: m.kind, x: m.x, y: m.y, coins: it.coins, heal: it.heal });
          return false;
        }
      }
      return true;
    });
  }

  // ---------------- bots ----------------
  balanceTeams() {
    if (!this.teams) return;
    const list = [...this.players.values()];
    const nT = list.filter((p) => p.team === "T").length, nM = list.length - nT;
    if (Math.abs(nT - nM) < 2) return;
    const big = nT > nM ? "T" : "M", small = big === "T" ? "M" : "T";
    const bot = list.find((p) => p.bot && p.team === big);
    if (!bot) return;
    bot.team = small; bot.color = TEAM.COLORS[small];
    this.spawn(bot);
  }

  balanceBots() {
    this.balanceTeams();
    const bots = [...this.players.values()].filter((p) => p.bot);
    const want = Math.max(0, this.botTarget - this.humans);
    if (bots.length < want && this.players.size < C.MAX_PLAYERS) {
      const used = new Set([...this.players.values()].map((p) => p.name));
      const name = BOT_NAMES.find((n) => !used.has(n)) || `Bot${this.nextId}`;
      this.addPlayer({ id: `bot-${this.nextId++}`, name, district: pick(SK.DISTRICTS), bot: true });
    } else if (bots.length > want) {
      // remove a bot that is currently dead (or any if in results)
      const b = bots.find((x) => !x.alive) || (this.phase === "results" ? bots[0] : null);
      if (b) this.removePlayer(b.id);
    }
  }

  think(p, dt, now) {
    const ai = p.ai;
    // find nearest visible enemy
    let target = null, td = Infinity;
    for (const o of this.players.values()) {
      if (o === p || !o.alive || (p.team && o.team === p.team)) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      // bots only notice you within BOT.SEE range, and less from behind
      const behind = Math.abs(((Math.atan2(o.y - p.y, o.x - p.x) - p.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 2.2;
      if (d < (behind ? BOT.SEE * 0.45 : BOT.SEE) && d < td && SK.lineClear(this.map, p.x, p.y, o.x, o.y)) { td = d; target = o; }
    }
    if (target !== ai.target) { ai.target = target; ai.react = -rand(0, 0.5); }

    let mx = 0, my = 0;
    if (target) {
      const ang = Math.atan2(target.y - p.y, target.x - p.x);
      ai.strafeT -= dt;
      if (ai.strafeT <= 0) { ai.strafe *= -1; ai.strafeT = rand(0.6, 1.6); }
      if (td > 380) { mx = Math.cos(ang); my = Math.sin(ang); }
      else if (td < 180) { mx = -Math.cos(ang); my = -Math.sin(ang); }
      mx += Math.cos(ang + Math.PI / 2) * ai.strafe * 0.5;
      my += Math.sin(ang + Math.PI / 2) * ai.strafe * 0.5;
      ai.react += dt;
      // aim turns slowly towards the target and wobbles, so moving players are hard to hit
      if (ai.aim == null) ai.aim = p.a;
      let da = ang - ai.aim; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      ai.aim += SK.clamp(da, -BOT.TURN * dt, BOT.TURN * dt);
      p.input.a = ai.aim + rand(-BOT.WOBBLE, BOT.WOBBLE);
      // shoot in short bursts with pauses
      ai.burst = (ai.burst || 0) + dt;
      if (ai.burst > BOT.BURST + BOT.PAUSE) ai.burst = 0;
      p.input.fire = ai.react > BOT.REACT && td < BOT.RANGE && ai.burst < BOT.BURST && Math.abs(da) < 0.5;
    } else {
      ai.react = 0;
      p.input.fire = false;
      if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 40) {
        // wander, preferring mango if hurt
        const mango = p.hp < 70 && this.pickups[0];
        ai.wp = mango ? [mango.x, mango.y] : pick(this.map.spawns).slice();
      }
      const ang = Math.atan2(ai.wp[1] - p.y, ai.wp[0] - p.x);
      mx = Math.cos(ang); my = Math.sin(ang);
      p.input.a = ang;
    }
    // get out of the pond
    // in water: head for the nearest dry spawn point (and keep shooting off)
    if (SK.inWater(this.map, p.x, p.y)) {
      if (!ai.dry || SK.inWater(this.map, ai.dry[0], ai.dry[1])) {
        ai.dry = this.map.spawns.reduce((b, s) => (Math.hypot(s[0] - p.x, s[1] - p.y) < Math.hypot(b[0] - p.x, b[1] - p.y) ? s : b));
      }
      if (!target) { mx = ai.dry[0] - p.x; my = ai.dry[1] - p.y; }
    }
    // unstick
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5 && (mx || my)) {
      ai.stuck += dt;
      if (ai.stuck > 0.6) { ai.wp = pick(this.map.spawns).slice(); ai.stuck = 0; ai.strafe *= -1; }
    } else ai.stuck = 0;
    ai.lastX = p.x; ai.lastY = p.y;
    if (p.ammo === 0 && !p.reloadUntil) p.input.reload = true;
    p.input.mx = mx; p.input.my = my;
  }

  // ---------------- network ----------------
  snapshot() {
    const now = Date.now();
    const snap = {
      t: now,
      code: this.code,
      mode: this.mode,
      map: this.map.id,
      phase: this.phase,
      timeLeft: Math.max(0, this.phaseEndsAt - now),
      leaderId: this.leaderId,
      teams: this.teams ? this.teamKills : null,
      players: [...this.players.values()].map((p) => ({
        id: p.id, n: p.name, d: p.district, c: p.color, b: p.bot ? 1 : 0, tm: p.team || undefined,
        x: Math.round(p.x), y: Math.round(p.y), a: +p.a.toFixed(2),
        hp: p.hp, al: p.alive ? 1 : 0, ra: p.respawnAt, sh: now < p.shieldUntil ? 1 : 0,
        sq: p.lastSeq || 0, jp: p.jumpAt && now - p.jumpAt < 700 ? now - p.jumpAt : undefined,
        k: p.kills, de: p.deaths, pt: p.points, co: p.coins, am: p.ammo, rl: p.reloadUntil ? 1 : 0,
        sl: now < (p.slowUntil || 0) ? 1 : 0, w: p.weapon, w2: p.loadout.length > 1 ? p.loadout[(p.wi + 1) % p.loadout.length] : "", o: p.outfit, gl: p.glasses || 0, oc: p.oc || undefined,
      })),
      bullets: this.bullets.map((b) => [Math.round(b.x), Math.round(b.y), +Math.atan2(b.vy, b.vx).toFixed(2), b.kind]),
      pickups: this.pickups.map((m) => [m.id, m.x, m.y, m.kind]),
      events: this.events,
    };
    if (this.phase === "results") snap.results = this.results;
    this.events = [];
    return snap;
  }
}

module.exports = { Room };
