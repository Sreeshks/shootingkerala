"use strict";
/* The police of the open world, at a human pace: somebody phones them, a jeep comes from far away
   along the road with its siren on, it has to stop beside you to catch you, and the ride to the
   station is a normal drive (with a cut in the middle, like in films). */
const SK = require("../shared/map.js"), C = SK.C;
const CALL = [0, 11000, 9000, 7000, 6000, 5000], NEED = [0, 1, 1, 2, 2, 3], MAX = 300, HOLD = 2.1;      // ms before they come, jeeps per star count, top speed, seconds beside you

const methods = {
  // stars: each one brings more police, but nobody is there at once
  raiseWanted(p, now, add) {
    const was = p.wanted === true ? 1 : p.wanted || 0; p.wanted = Math.min(5, was + add); p.wantedAt = now; if (!was) { p.copAt = now + CALL[p.wanted]; p.bust = 0; } else p.copAt = Math.min(p.copAt || Infinity, now + CALL[p.wanted]);
    this.emit({ type: "wanted", id: p.id, name: p.name, stars: p.wanted });
  },
  copSpot(p) {      // a place on a road, out of sight but not too far
    let best = null, bs = 1e9; for (const q of this.map.paths || []) { const P = q.pts, st = Math.max(1, Math.floor(P.length / 160)); for (let i = 0; i < P.length; i += st) { const d = Math.hypot(P[i][0] - p.x, P[i][1] - p.y), s = Math.abs(d - 2100) + Math.random() * 500; if (d > 1500 && d < 3200 && s < bs && !SK.inWater(this.map, P[i][0], P[i][1])) { bs = s; best = P[i]; } } }
    if (!best) { const a = Math.random() * 6.3; best = [p.x + Math.cos(a) * 1900, p.y + Math.sin(a) * 1900]; } return SK.resolveCircle(this.map, best[0], best[1], 30);
  },
  copCome(p, now) {
    if (now < (p.copAt || 0)) return; const mine = this.cars.filter((c) => c.policeChase === p.id), jeeps = mine.filter((c) => c.veh === "pjeep").length, n = p.wanted; const add = (veh, q, alt) => this.cars.push({ id: this.nextId++, veh, team: "p", x: q.x, y: q.y, h: Math.atan2(p.y - q.y, p.x - q.x), vx: 0, vy: 0, s: 60, alt, driver: "police", pax: [], policeChase: p.id, spawnedAt: now });
    if (jeeps < NEED[n]) { add("pjeep", this.copSpot(p), 0); p.copAt = now + 9000; if (!jeeps) this.emit({ type: "cops_come", id: p.id }); } else if (n >= 4 && !mine.some((c) => c.veh === "heli")) { add("heli", { x: p.x + 1900, y: p.y - 1500 }, 380); p.copAt = now + 9000; } else p.copAt = now + 3000;
  },
  // drive towards a point round whatever stands in the way; the wheel turns only so fast
  copDrive(c, x, y, want, dt, turn = 2.6) {
    const goal = Math.atan2(y - c.y, x - c.x), d = Math.hypot(x - c.x, y - c.y), free = (a, l) => { const px = c.x + Math.cos(a) * l, py = c.y + Math.sin(a) * l, q = SK.resolveCircle(this.map, px, py, 28); return Math.hypot(q.x - px, q.y - py) < 2 && !SK.inWater(this.map, px, py); }; let a = goal; const near = Math.min(d, 110);
    if (!free(goal, near) || !free(goal, near * 0.5)) { const s = c.side || 1; for (const o of [0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.9, -1.9]) if (free(goal + o * s, 110) && free(goal + o * s, 55)) { a = goal + o * s; c.side = Math.sign(o) * s; break; } }
    let e = a - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); c.h += Math.max(-turn * dt, Math.min(turn * dt, e)); const v = want * (1 - 0.55 * Math.min(1, Math.abs(e) / 1.4)); c.s += Math.max(-420 * dt, Math.min(130 * dt, v - c.s)); const q = SK.resolveCircle(this.map, c.x + Math.cos(c.h) * c.s * dt, c.y + Math.sin(c.h) * c.s * dt, 28); const moved = Math.hypot(q.x - c.x, q.y - c.y); c.x = q.x; c.y = q.y;
    c.stuck = moved < c.s * dt * 0.3 ? (c.stuck || 0) + dt : 0; if (c.stuck > 1) { c.stuck = 0; c.h += 1.4 * (c.side || 1); c.side = -(c.side || 1); } return d;
  },
  copTick(dt, now) {
    const J = this.map.jail;
    for (const p of this.players.values()) if (p.wanted && p.alive && !p.arrested && !(p.jailUntil > now) && !p.fly && p.onTrain == null) { this.copCome(p, now); p.bust = Math.max(0, (p.bust || 0) - dt * 0.5); } else p.bust = 0;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]; if (!c.policeChase) continue; if (c.despawnAt && now >= c.despawnAt) { this.cars.splice(i, 1); continue; } if (c.policeChase === "parked") continue;
      if (c.policeChase === "toJail") {
        const t = this.players.get(c.arresting); if (!t || !J) { this.cars.splice(i, 1); continue; } const age = now - c.jt;
        if (age < 1500) c.s = 0; else if (age < 5200) this.copDrive(c, c.x + Math.cos(c.h) * 400, c.y + Math.sin(c.h) * 400, 210, dt);
        else if (!c.cut) { c.cut = 1; const q = SK.resolveCircle(this.map, J.road[0], J.road[1], 28); c.x = q.x; c.y = q.y; c.h = Math.atan2(J.gate[1] - c.y, J.gate[0] - 70 - c.x); c.s = 0; }
        else if (age > 6400) { if (!c.leg && Math.hypot(J.gate[0] - 70 - c.x, J.gate[1] - c.y) < 70) c.leg = 1; const g = c.leg ? [J.outX, J.outY] : [J.gate[0] - 70, J.gate[1]], d = this.copDrive(c, g[0], g[1], c.leg && Math.hypot(J.outX - c.x, J.outY - c.y) < 230 ? 110 : 210, dt); if (c.leg && d < 80 || age > 17000) { this.lockInJail(t, c, now); continue; } }
        t.x = c.x; t.y = c.y; t.a = c.h; continue;
      }
      const t = this.players.get(c.policeChase); if (!t || !t.alive || t.arrested || t.jailUntil > now) { this.cars.splice(i, 1); continue; }
      if (!t.wanted) { c.gone = c.gone || now; this.copDrive(c, c.x + Math.cos(c.h) * 500, c.y + Math.sin(c.h) * 500, 190, dt); if (now - c.gone > 7000) this.cars.splice(i, 1); continue; }      // lost you: drives away
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy); if (d > 4200 && c.veh === "pjeep") { this.cars.splice(i, 1); t.copAt = Math.max(t.copAt || 0, now + 5000); continue; }
      if (c.veh === "heli") { let e = Math.atan2(dy, dx) - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); c.h += Math.max(-1.1 * dt, Math.min(1.1 * dt, e)); c.s += Math.max(-200 * dt, Math.min(90 * dt, (d > 420 ? 340 : 120) - c.s)); c.x += Math.cos(c.h) * c.s * dt; c.y += Math.sin(c.h) * c.s * dt; continue; }
      const car = t.car && this.cars.find((q) => q.id === t.car), high = (car && (car.alt || 0) > 80) || (t.lv || 0) > 0; this.copDrive(c, t.x, t.y, d < 95 ? 0 : d < 260 ? 150 : MAX * (d > 1400 ? 1.1 : 1), dt);
      if (d < 135 && !high && !(car && Math.abs(car.s || 0) > 70)) { t.bust = Math.min(HOLD, t.bust + dt * 1.5); if (t.bust >= HOLD) this.arrestPlayer(t, c, now); }
    }
  },
};
module.exports = (Room) => Object.assign(Room.prototype, methods);
