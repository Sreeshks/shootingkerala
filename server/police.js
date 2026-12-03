"use strict";
/* Kallanum Policum (cops & robbers) in Kavala, a junction town.
   Thieves loot the shops and carry the bag back to the kalappura hideout; big jobs (bank,
   jewellery, electronics) take longer and set off an alarm the police can see. Police catch a
   thief by touching them (or running them down in the jeep); caught thieves go to the jail
   behind the station, and a free thief touching the jail gate lets everyone out. Each team has
   two four-seat jeeps: one drives, three ride along. A jeep full of thieves is caught when a
   policeman gets right next to it while it's going slowly.
   Thieves win by reaching the loot target; police win if every thief is in jail at once, or when
   time runs out. Teams swap each round. */
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { C, POLICE: P } = SK;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const COLORS = { p: ["#2a4fa8", "#3a6fd8", "#1f3a7a", "#5a86e0", "#24408f", "#4a73c4"], k: ["#e63946", "#f4a261", "#8338ec", "#ff006e", "#e9c46a", "#06d6a0", "#ef476f"] };

class PoliceRoom extends Room {
  constructor(code, opts) {
    super(code, { ...opts, mapId: "kavala", teams: false });
    this.mode = "police";
    this.botTarget = 8;
  }

  // ---------- setup ----------
  parkCars() {
    this.cars = [];
    let id = 1;
    for (const [x, y, h] of this.map.pcars) this.cars.push({ id: id++, veh: "pjeep", team: "p", x, y, h, vx: 0, vy: 0, s: 0, driver: null, pax: [] });
    for (const [x, y, h] of this.map.kcars) this.cars.push({ id: id++, veh: "kjeep", team: "k", x, y, h, vx: 0, vy: 0, s: 0, driver: null, pax: [] });
  }

  wantPolice(n) { return n < 2 ? 0 : Math.max(1, Math.floor(n * 0.4)); }

  startMatch() {
    const now = Date.now();
    this.phase = "playing";
    this.phaseEndsAt = now + P.MATCH_MS;
    this.bullets = []; this.pickups = []; this.leaderId = null; this.results = null;
    this.loot = this.map.loot.map((l) => ({ ...l, ready: true, at: 0 }));
    this.alarms = [];
    this.score = 0;
    this.parkCars();
    const list = [...this.players.values()];
    // swap sides: last round's thieves are first in line to be police
    list.sort((a, b) => (a.lastRole === "k" ? 0 : 1) - (b.lastRole === "k" ? 0 : 1) || Math.random() - 0.5);
    const nP = this.wantPolice(list.length);
    list.forEach((p, i) => { this.resetPlayer(p, i < nP ? "p" : "k"); this.spawn(p, true); });
    this.setTarget();
    if (list.length) this.emit({ type: "round_start", police: list.filter((p) => p.role === "p").map((p) => p.name), target: this.target });
  }

  setTarget() {
    const nK = [...this.players.values()].filter((p) => p.role === "k").length;
    this.target = Math.max(2500, Math.min(9000, Math.round((P.TARGET_PER_THIEF * Math.max(1, nK)) / 100) * 100));
  }

  resetPlayer(p, role) {
    const i = [...this.players.values()].filter((q) => q.role === role && q !== p).length;
    Object.assign(p, {
      role, jailed: false, bag: null, steal: null, car: null, sprintUntil: 0, slowUntil: 0, abilityAt: 0, freeShield: 0,
      kills: 0, deaths: 0, points: 0, coins: 0, streak: 0, stolen: 0, freed: 0,
      color: COLORS[role][i % COLORS[role].length],
    });
    if (p.ai) Object.assign(p.ai, { goal: null, route: null, routeAt: 0, plan: null, chase: null });
  }

  addPlayer(info) {
    const p = super.addPlayer(info);
    const list = [...this.players.values()];
    const nP = list.filter((q) => q !== p && q.role === "p").length;
    this.resetPlayer(p, process.env.PL_TEST_CAR && !p.bot ? "k" : nP < this.wantPolice(list.length) ? "p" : "k");
    this.spawn(p, true);
    if (this.phase === "playing") this.setTarget();
    return p;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (p && p.car) this.exitCar(p);
    super.removePlayer(id);
  }

  spawn(p, initial) {
    const pts = p.role === "p" ? this.map.pspawn : this.map.kspawn;
    const [sx, sy] = pick(pts);
    // testing aid: PL_TEST_CAR=1 puts human thieves right by their jeep
    const tc = process.env.PL_TEST_CAR && !p.bot ? [this.map.kcars[0][0], this.map.kcars[0][1] + 62] : null;
    const pos = SK.resolveCircle(this.map, (tc ? tc[0] : sx) + rand(-30, 30), (tc ? tc[1] : sy) + rand(tc ? -5 : -30, tc ? 5 : 30), C.PLAYER_R);
    Object.assign(p, { x: pos.x, y: pos.y, hp: C.MAX_HP, alive: true, respawnAt: 0, shieldUntil: initial ? 0 : 0 });
  }

  speedFor(p) {
    const now = Date.now();
    if (p.jailed) return 0.6;
    if (p.role === "p") return (p.bot ? 0.84 : P.POLICE_SPEED) * (now < p.sprintUntil ? 1.2 : 1);
    let k = 1;
    if (p.bag) k *= P.BAG_SPEED;
    if (now < p.sprintUntil) k *= P.SPRINT;
    if (now < p.slowUntil) k *= P.SLOW;
    return k;
  }

  // ---------- jeeps ----------
  carOf(p) { return p.car ? this.cars.find((c) => c.id === p.car) : null; }
  seatsUsed(c) { return (c.driver ? 1 : 0) + c.pax.length; }

  enterCar(p) {
    let best = null, bd = P.CAR_R;
    for (const c of this.cars) {
      if (c.team !== p.role || this.seatsUsed(c) >= P.SEATS) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return false;
    p.steal = null;
    if (!best.driver) { best.driver = p.id; best.csAt = 0; } else best.pax.push(p.id);
    p.car = best.id;
    this.emit({ type: "car_in", id: p.id, veh: best.veh, driver: best.driver === p.id ? 1 : 0, car: best.id });
    return true;
  }

  exitCar(p, quiet) {
    const c = this.carOf(p);
    p.car = null;
    if (!c) return;
    let seat = 0;
    if (c.driver === p.id) { c.driver = c.pax.length ? c.pax.shift() : null; c.csAt = 0; c.rs = (c.rs || 0) + 1; if (!c.driver) c.s = c.vx = c.vy = 0; }
    else { seat = c.pax.indexOf(p.id) + 1; c.pax = c.pax.filter((id) => id !== p.id); }
    // step out on your own side of the jeep
    const side = seat % 2 ? 1 : -1, back = seat >= 2 ? -30 : 10;
    const pos = SK.resolveCircle(this.map, c.x + Math.cos(c.h) * back - Math.sin(c.h) * 55 * side, c.y + Math.sin(c.h) * back + Math.cos(c.h) * 55 * side, C.PLAYER_R);
    p.x = pos.x; p.y = pos.y;
    if (!quiet) this.emit({ type: "car_out", id: p.id });
  }

  // the driver's own screen moves the jeep; accept it if the move is physically possible
  acceptCarState(c, [x, y, h, s], now) {
    const v = SK.VEHICLES[c.veh];
    const since = Math.min(1, (now - (c.csAt || now - 100)) / 1000);
    const from = c.csAt ? [c.ax, c.ay] : [c.x, c.y];
    const inside = x > 0 && y > 0 && x < this.map.world.w && y < this.map.world.h;
    const pos = inside && SK.resolveCircle(this.map, x, y, v.r);
    const ok = inside && Math.hypot(x - from[0], y - from[1]) <= v.max * 1.25 * since + 60 && Math.abs(s) <= v.max * 1.1 && Math.hypot(pos.x - x, pos.y - y) < v.r * 0.6;
    if (!ok) { c.rs = (c.rs || 0) + 1; c.csAt = now; c.ax = c.x; c.ay = c.y; return; }
    c.x = pos.x; c.y = pos.y; c.h = h; c.s = s; c.vx = Math.cos(h) * s; c.vy = Math.sin(h) * s;
    c.csAt = now; c.ax = c.x; c.ay = c.y;
  }

  // ---------- actions ----------
  lootNear(p) {
    let best = null, bd = P.STEAL_R;
    const busy = new Set([...this.players.values()].filter((q) => q.steal && q !== p).map((q) => q.steal.id));
    for (const l of this.loot) { if (!l.ready || busy.has(l.id)) continue; const d = Math.hypot(l.x - p.x, l.y - p.y); if (d < bd) { bd = d; best = l; } }
    return best;
  }

  // E: out of the jeep, else start a theft (thieves), else into a jeep
  useE(p, now) {
    if (p.car) return this.exitCar(p);
    if (p.jailed) return;
    if (p.role === "k" && !p.bag && !p.steal) {
      const l = this.lootNear(p);
      if (l) {
        p.steal = { id: l.id, start: now, until: now + (l.big ? P.STEAL_BIG : P.STEAL_SMALL) };
        if (l.big) {
          const ringing = this.alarms.find((a) => a.id === l.id);
          if (ringing) ringing.until = now + P.ALARM_MS;
          else { this.alarms.push({ id: l.id, x: l.x, y: l.y, until: now + P.ALARM_MS }); this.emit({ type: "alarm", id: p.id, loot: l.id }); }
        }
        if (!p.bot) this.emit({ type: "steal_start", id: p.id, loot: l.id });
        return;
      }
    }
    this.enterCar(p);
  }

  useAbility(p, now) {
    if (now < p.abilityAt || p.jailed || p.car) return;
    if (p.role === "p") {
      p.abilityAt = now + P.WHISTLE_CD;
      let n = 0;
      for (const q of this.players.values()) if (q.role === "k" && !q.jailed && !q.car && Math.hypot(q.x - p.x, q.y - p.y) < P.WHISTLE_R) { q.slowUntil = now + P.WHISTLE_MS; n++; }
      this.emit({ type: "whistle", id: p.id, x: Math.round(p.x), y: Math.round(p.y), n });
    } else {
      p.abilityAt = now + P.SPRINT_CD;
      p.sprintUntil = now + P.SPRINT_MS;
      this.emit({ type: "sprint", id: p.id });
    }
  }

  arrest(t, by, now) {
    if (t.car) this.exitCar(t, true);
    const bag = t.bag;
    Object.assign(t, { jailed: true, bag: null, steal: null, sprintUntil: 0, slowUntil: 0 });
    const j = this.map.jail;
    t.x = j.x + 30 + Math.random() * (j.w - 60); t.y = j.y + 30 + Math.random() * (j.h - 80);
    t.deaths++;
    by.kills++; by.points += 100 + (bag ? 50 : 0); by.coins += 8;
    this.emit({ type: "arrested", id: t.id, by: by.id, name: t.name, byName: by.name, bag: bag ? bag.em : null });
    const thieves = [...this.players.values()].filter((q) => q.role === "k");
    if (thieves.length && thieves.every((q) => q.jailed)) this.endMatch("p");
  }

  jailbreak(p, now) {
    const jailed = [...this.players.values()].filter((q) => q.jailed);
    if (!jailed.length) return;
    const [dx, dy] = this.map.jail.door;
    jailed.forEach((q, i) => {
      const pos = SK.resolveCircle(this.map, dx - 60 + (i % 4) * 40, dy + 30 + Math.floor(i / 4) * 35, C.PLAYER_R);
      Object.assign(q, { jailed: false, x: pos.x, y: pos.y, freeShield: now + P.FREE_SHIELD });
    });
    p.freed += jailed.length; p.points += 60 * jailed.length; p.coins += 4 * jailed.length;
    p.freeShield = now + P.FREE_SHIELD;
    this.emit({ type: "jailbreak", id: p.id, name: p.name, n: jailed.length });
  }

  catches(now) {
    const list = [...this.players.values()];
    const cops = list.filter((q) => q.role === "p");
    for (const t of list) {
      if (t.role !== "k" || t.jailed || now < t.freeShield) continue;
      const tc = this.carOf(t);
      for (const c of cops) {
        const cc = this.carOf(c);
        const d = Math.hypot(c.x - t.x, c.y - t.y);
        let caught = false;
        if (tc) caught = d <= P.CAR_CATCH_R && Math.abs(tc.s) < P.CAR_CATCH_SPEED;
        else if (cc) caught = d <= P.RUNOVER_R && cc.driver === c.id && Math.abs(cc.s) > 60;
        else caught = d <= P.CATCH_R;
        if (caught) {
          if (tc) { for (const id of [tc.driver, ...tc.pax]) { const q = this.players.get(id); if (q && q.role === "k" && !q.jailed) this.arrest(q, c, now); } tc.s = tc.vx = tc.vy = 0; }
          else this.arrest(t, c, now);
          break;
        }
        if (this.phase !== "playing") return;
      }
      if (this.phase !== "playing") return;
    }
  }

  inRect(r, x, y) { return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h; }

  // ---------- loop ----------
  tick(dt) {
    const now = Date.now();
    if (this.bots) this.balanceBots();
    if (this.phase === "playing" && now >= this.phaseEndsAt) this.endMatch("p");
    else if (this.phase === "results" && now >= this.phaseEndsAt) this.startMatch();
    if (this.phase !== "playing") return;
    const list = [...this.players.values()];
    if (list.length < 2) { this.phaseEndsAt = Math.max(this.phaseEndsAt, now + 60000); }
    // always someone on each side
    if (list.length >= 2) {
      if (!list.some((q) => q.role === "p")) { const q = pick(list.filter((x) => !x.jailed)); if (q.car) this.exitCar(q, true); this.resetPlayer(q, "p"); this.spawn(q); this.emit({ type: "new_police", id: q.id, name: q.name }); }
      else if (!list.some((q) => q.role === "k")) { const q = pick(list); if (q.car) this.exitCar(q, true); this.resetPlayer(q, "k"); this.spawn(q); }
    }

    for (const p of list) {
      if (p.input.e) { p.input.e = false; this.useE(p, now); }
      if (p.input.fire) { p.input.fire = false; this.useAbility(p, now); }
    }
    // jeeps
    for (const c of this.cars) {
      const d = c.driver && this.players.get(c.driver);
      if (d) {
        if (d.input.cs) this.acceptCarState(c, d.input.cs, now);
        else if (now - (c.csAt || 0) > 250) SK.driveStep(this.map, c, d.input.th || 0, d.input.st || 0, dt);
        d.input.cs = null;
      } else if (Math.abs(c.s) > 1) SK.driveStep(this.map, c, 0, 0, dt);
    }
    // people on foot
    for (const p of list) {
      const c = this.carOf(p);
      if (c) { p.x = c.x; p.y = c.y; p.a = c.h; p.moving = Math.abs(c.s) > 5; continue; }
      if (p.bot) this.think(p, dt, now);
      const frozen = !!p.steal;
      const pos = frozen ? { x: p.x, y: p.y } : SK.step(this.map, p.x, p.y, p.input.mx, p.input.my, dt, this.speedFor(p));
      p.moving = Math.hypot(pos.x - p.x, pos.y - p.y) > 0.4;
      p.x = pos.x; p.y = pos.y; p.a = p.input.a;
      if (p.jailed) { const j = this.map.jail; p.x = SK.clamp(p.x, j.x + C.PLAYER_R, j.x + j.w - C.PLAYER_R); p.y = SK.clamp(p.y, j.y + C.PLAYER_R, j.y + j.h - C.PLAYER_R); }
    }
    // thefts, deliveries, rescues
    for (const p of list) {
      if (p.role !== "k" || p.jailed) continue;
      if (p.steal) {
        const l = this.loot.find((q) => q.id === p.steal.id);
        if (!l || !l.ready || Math.hypot(l.x - p.x, l.y - p.y) > P.STEAL_R + 20 || p.car) { p.steal = null; continue; }
        if (now >= p.steal.until) {
          p.steal = null; l.ready = false; l.at = now + P.RESTOCK_MS;
          p.bag = { id: l.id, value: l.value, em: l.em, name: l.name };
          this.emit({ type: "stole", id: p.id, name: p.name, loot: l.id, value: l.value });
        }
      }
      if (p.bag && this.inRect(this.map.hideout, p.x, p.y)) {
        const v = p.bag.value;
        this.score += v; p.stolen += v; p.points += Math.round(v / 10); p.coins += Math.round(v / 60);
        this.emit({ type: "delivered", id: p.id, name: p.name, value: v, em: p.bag.em, total: this.score, target: this.target });
        p.bag = null;
        if (this.score >= this.target) { this.endMatch("k"); return; }
      }
      if (!p.car && Math.hypot(p.x - this.map.jail.door[0], p.y - this.map.jail.door[1]) < P.DOOR_R) this.jailbreak(p, now);
    }
    this.catches(now);
    if (this.phase !== "playing") return;
    for (const l of this.loot) if (!l.ready && now >= l.at) { l.ready = true; this.emit({ type: "restock", loot: l.id }); }
    this.alarms = this.alarms.filter((a) => now < a.until);
  }

  setInput(id, inp) {
    const p = this.players.get(id);
    if (!p || p.bot || !inp || typeof inp !== "object") return;
    super.setInput(id, inp);
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? SK.clamp(v, -1, 1) : 0);
    p.input.th = num(inp.th); p.input.st = num(inp.st);
    p.input.fire = !!inp.fire; p.input.reload = false; p.input.sw = false;
    if (inp.e) p.input.e = true;
    const c = this.carOf(p);
    const cs = inp.cs;
    p.input.cs = c && c.driver === p.id && Array.isArray(cs) && cs.length === 4 && cs.every((n) => typeof n === "number" && Number.isFinite(n)) ? cs : null;
  }

  // ---------- bots ----------
  // the roads make a grid; when something's in the way, head for the junction that gets you closer
  route(p, gx, gy, now) {
    const ai = p.ai;
    if (SK.lineClear(this.map, p.x, p.y, gx, gy)) { ai.route = null; return [gx, gy]; }
    if (ai.route && now < ai.routeAt && Math.hypot(ai.route[0] - p.x, ai.route[1] - p.y) > 30) return ai.route;
    const xs = [640, 1800, 3040], ys = [540, 1300, 2140];
    let best = null, bs = Infinity;
    for (const x of xs) for (const y of ys) {
      const d0 = Math.hypot(x - p.x, y - p.y);
      if (d0 < 30) continue;
      const clear = SK.lineClear(this.map, p.x, p.y, x, y);
      const sc = d0 + Math.hypot(gx - x, gy - y) * 1.3 + (clear ? 0 : 4000);
      if (sc < bs) { bs = sc; best = [x, y]; }
    }
    ai.route = best; ai.routeAt = now + 1500;
    return best || [gx, gy];
  }

  go(p, gx, gy, dt, now, away) {
    const ai = p.ai;
    let mx, my;
    if (away) { mx = p.x - away[0]; my = p.y - away[1]; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const [tx, ty] = this.route(p, gx, gy, now); const tl = Math.hypot(tx - p.x, ty - p.y) || 1; mx = mx * 0.7 + ((tx - p.x) / tl) * 0.5; my = my * 0.7 + ((ty - p.y) / tl) * 0.5; }
    else { const [tx, ty] = this.route(p, gx, gy, now); mx = tx - p.x; my = ty - p.y; }
    const len = Math.hypot(mx, my) || 1; mx /= len; my /= len;
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.4) {
      ai.stuck += dt;
      if (ai.stuck > 0.4) { ai.side = ai.side || (Math.random() < 0.5 ? 1 : -1); const t = mx; mx = -my * ai.side; my = t * ai.side; }
      if (ai.stuck > 1.8) { ai.stuck = 0; ai.side = 0; ai.route = null; ai.routeAt = 0; }
    } else ai.stuck = Math.max(0, ai.stuck - dt * 0.5);
    ai.lastX = p.x; ai.lastY = p.y;
    p.input.mx = mx; p.input.my = my; p.input.a = Math.atan2(my, mx);
  }

  think(p, dt, now) {
    const ai = p.ai;
    p.input.mx = 0; p.input.my = 0; p.input.fire = false;
    if (p.jailed) { if (!ai.wp || Math.random() < 0.01) { const j = this.map.jail; ai.wp = [j.x + rand(40, j.w - 40), j.y + rand(40, j.h - 60)]; } this.go(p, ai.wp[0], ai.wp[1], dt, now); return; }
    const list = [...this.players.values()];
    if (p.role === "k") {
      // police close by? run (and sprint)
      let cop = null, cd = 420;
      for (const q of list) if (q.role === "p" && !q.jailed) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < cd && (d < 150 || SK.lineClear(this.map, p.x, p.y, q.x, q.y))) { cd = d; cop = q; } }
      if (p.steal) { if (cop && cd < 320) { ai.avoid = { id: p.steal.id, until: now + 8000 }; ai.plan = null; p.steal = null; } else return; } // drop the job and run if police come
      if (cop && cd < 240 && now >= p.abilityAt && Math.random() < 0.1) p.input.fire = true;
      const H = this.map.hideout;
      let goal;
      if (p.bag) goal = [H.x + H.w / 2, H.y + H.h / 2];
      else {
        const jailed = list.filter((q) => q.jailed).length;
        if (jailed && (ai.rescue ?? (ai.rescue = Math.random() < 0.45))) goal = this.map.jail.door;
        else {
          if (!ai.plan || !this.loot.find((l) => l.id === ai.plan && l.ready)) {
            const ready = this.loot.filter((l) => l.ready && !(ai.avoid && ai.avoid.id === l.id && now < ai.avoid.until));
            let bl = null, bs = -Infinity;
            for (const l of ready) {
              const near = list.filter((q) => q.role === "p" && Math.hypot(q.x - l.x, q.y - l.y) < 500).length;
              const mates = list.filter((q) => q !== p && q.role === "k" && q.ai && q.ai.plan === l.id).length;
              const sc = l.value / (Math.hypot(l.x - p.x, l.y - p.y) + 500) - near * 0.6 - mates * 1.5 + Math.random() * 0.3;
              if (sc > bs) { bs = sc; bl = l; }
            }
            ai.plan = bl ? bl.id : null;
          }
          const l = this.loot.find((q) => q.id === ai.plan);
          if (!l) { if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 50) ai.wp = pick(this.map.spawns).slice(); goal = ai.wp; }
          else {
            goal = [l.x, l.y];
            if (Math.hypot(l.x - p.x, l.y - p.y) < P.STEAL_R - 25 && (!cop || cd > 260)) { p.input.e = true; return; }
          }
        }
      }
      if (!jailedCount(list)) ai.rescue = undefined;
      if (cop && cd < 230 && !p.bag) { const a = Math.atan2(p.y - cop.y, p.x - cop.x); this.go(p, p.x + Math.cos(a) * 300, p.y + Math.sin(a) * 300, dt, now); return; }
      this.go(p, goal[0], goal[1], dt, now, cop ? [cop.x, cop.y] : null);
      return;
    }
    // police: chase a thief they can see (alarms and bags draw them in), else patrol
    let tgt = null, ts = Infinity;
    for (const q of list) {
      if (q.role !== "k" || q.jailed || q.car || (ai.lost && ai.lost.id === q.id && now < ai.lost.until)) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const seen = d < 450 && (d < 140 || SK.lineClear(this.map, p.x, p.y, q.x, q.y));
      const loud = q.steal && this.alarms.some((a) => a.id === q.steal.id);
      if (!seen && !loud) continue;
      const sc = d - (q.bag ? 200 : 0) - (loud ? 300 : 0);
      if (sc < ts) { ts = sc; tgt = q; }
    }
    if (tgt) {
      // a long chase tires them out: let that thief go for a while
      if (!ai.chase || ai.chase.id !== tgt.id) ai.chase = { id: tgt.id, since: now };
      if (now - ai.chase.since > 7000) { ai.lost = { id: tgt.id, until: now + 6000 }; ai.chase = null; }
      const d = Math.hypot(tgt.x - p.x, tgt.y - p.y);
      if (d < 220 && now >= p.abilityAt && Math.random() < 0.03) p.input.fire = true;
      // aim a little ahead of a running thief
      this.go(p, tgt.x, tgt.y, dt, now);
      return;
    }
    const alarm = this.alarms[0];
    if (alarm) { this.go(p, alarm.x, alarm.y, dt, now); return; }
    // one policeman watches the jail gate while someone's inside
    const cops = list.filter((q) => q.role === "p");
    if (jailedCount(list) && cops.length > 1 && cops[0] === p) { const [dx, dy] = this.map.jail.door; if (Math.hypot(dx - p.x, dy + 90 - p.y) > 30) this.go(p, dx, dy + 90, dt, now); return; }
    if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 60) { const l = pick(this.loot); ai.wp = [l.x + rand(-60, 60), l.y + rand(-40, 40)]; }
    this.go(p, ai.wp[0], ai.wp[1], dt, now);
  }

  // ---------- results ----------
  ranking() { return [...this.players.values()].sort((a, b) => b.points - a.points || b.kills - a.kills || a.joinedAt - b.joinedAt); }

  endMatch(winner) {
    if (this.phase === "results") return;
    this.phase = "results";
    this.phaseEndsAt = Date.now() + C.RESULTS_MS;
    for (const p of this.players.values()) {
      if (p.car) this.exitCar(p, true);
      p.lastRole = p.role;
      if (p.role === winner) { p.coins += 30; p.points += 300; }
    }
    const ranking = this.ranking();
    const dm = new Map();
    for (const p of ranking) { const d = dm.get(p.district) || { district: p.district, players: 0, kills: 0, points: 0 }; d.players++; d.kills += p.kills; d.points += p.points; dm.set(p.district, d); }
    this.results = {
      mode: "police", winner, score: this.score, target: this.target,
      players: ranking.map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, kills: p.kills, deaths: p.deaths, points: p.points, coins: p.coins, color: p.color, bot: p.bot, role: p.role, stolen: p.stolen, freed: p.freed })),
      districts: [...dm.values()].sort((a, b) => b.points - a.points),
    };
    this.emit({ type: "match_end", results: this.results });
  }

  // ---------- network ----------
  snapshot() {
    const now = Date.now();
    const snap = super.snapshot();
    snap.mode = "police";
    for (const s of snap.players) {
      const q = this.players.get(s.id);
      if (!q) continue;
      const c = this.carOf(q);
      Object.assign(s, {
        r: q.role, o: q.role === "p" ? "police" : "kallan", hp: C.MAX_HP, al: 1, sh: now < (q.freeShield || 0) ? 1 : 0,
        jl: q.jailed ? 1 : 0, bg: q.bag ? q.bag.em : undefined, bv: q.bag ? q.bag.value : undefined,
        st: q.steal ? +Math.min(1, (now - q.steal.start) / (q.steal.until - q.steal.start)).toFixed(2) : undefined,
        cr: c ? c.id : undefined, cd: c ? (c.driver === q.id ? 1 : 0) : undefined,
        sp: now < q.sprintUntil ? 1 : 0, sl: now < q.slowUntil ? 1 : 0, ab: Math.max(0, q.abilityAt - now), stl: q.stolen, fr: q.freed,
      });
      if (c) s.s = Math.round(c.s);
    }
    snap.bullets = []; snap.pickups = [];
    snap.cars = this.cars.map((c) => [c.id, c.veh, Math.round(c.x), Math.round(c.y), +c.h.toFixed(3), Math.round(c.s), c.driver ? 1 : 0, c.rs || 0, c.pax.length, c.team]);
    snap.loot = this.loot.map((l) => [l.id, l.ready ? 1 : 0, l.ready ? 0 : Math.max(0, l.at - now)]);
    snap.alarms = this.alarms.map((a) => [a.id, a.until - now]);
    snap.score = this.score; snap.target = this.target;
    return snap;
  }

  // police only see thieves near them or in plain sight
  filterFor(snap, viewerId) {
    const v = this.players.get(viewerId);
    if (!v || v.role !== "p" || snap.phase === "results") return snap;
    const loud = new Set(this.alarms.map((a) => a.id));
    const players = snap.players.filter((s) => {
      if (s.r !== "k" || s.jl) return true;
      const q = this.players.get(s.id);
      if (q && q.steal && loud.has(q.steal.id)) return true;
      const d = Math.hypot(s.x - v.x, s.y - v.y);
      return d < 260 || (d < 1500 && SK.lineClear(this.map, v.x, v.y, s.x, s.y));
    });
    return { ...snap, players };
  }
}
function jailedCount(list) { let n = 0; for (const q of list) if (q.jailed) n++; return n; }

module.exports = { PoliceRoom };
