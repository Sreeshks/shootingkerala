"use strict";
/* Story mode: one player's own thread through the shared open world. Goons are real for everybody
   (friends can join the fight); people to talk to, goals and progress belong to the player. */
const SK = require("../shared/map.js"), C = SK.C, { MISSIONS } = require("../shared/story.js");
const R = 14;

const methods = {
  storySpot(x, y, clear = 0) {      // the nearest dry, free place
    const M = this.map, ok = (a, b) => { const c = SK.resolveCircle(M, a, b, R + clear); return !SK.inWater(M, a, b) && Math.hypot(c.x - a, c.y - b) < 1.5 && !(M.trees || []).some((t) => Math.abs(t.x - a) < 60 && Math.abs(t.y - b) < 60 && Math.hypot(t.x - a, t.y - b) < (t.r || 10) + R + clear); };
    for (let r = 0; r < 900; r += 24) for (let k = 0, n = r ? 10 : 1; k < n; k++) { const a = k / n * Math.PI * 2 + r, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (ok(px, py)) return [Math.round(px), Math.round(py)]; } return [Math.round(x), Math.round(y)];
  },
  storyPlace(k) {
    const K = this._sp = this._sp || {}; if (K[k]) return K[k]; const M = this.map, L = (id) => M.landmarks.find((l) => l.id === id), sh = M.stores.find((s) => s.kind === "chaya" && s.town === 5), A = M.airports[2], T = M.thrissur, nh = M.paths.find((p) => p.name === "NH 85").pts[16]; let q;
    if (k === "airport") q = [A.x + 60, A.y + 40]; else if (k === "airport2") q = [A.x + 170, A.y + 110]; else if (k === "shop") q = [sh.x + 10, sh.y + 125]; else if (k === "shop2") q = [sh.x + 150, sh.y + 110]; else if (k === "rail4" || k === "rail5") { const S = M.stations[+k[4]]; q = [S.x + 760, S.y]; }
    else if (k === "fort") { const l = L("fortkochi"); q = [l.x - 280, l.y + 280]; } else if (k === "matt") { const l = L("mattancherry"); q = [l.x, l.y]; } else if (k === "road") q = [nh[0] + 190, nh[1] + 190]; else if (k === "kotta") { const l = L("palakkadfort"); q = [l.x, l.y]; } else if (k === "kotta0") { const l = L("palakkadfort"); q = [l.x, l.y + 980]; }
    else if (k === "police0") { const l = L("jail"); q = [l.x - 420, l.y - 60]; } else if (k === "athi") { const l = L("athirappilly"); q = [l.x + 300, l.y + 420]; } else if (k === "athi0") { const l = L("athirappilly"); q = [l.x + 700, l.y + 700]; } else if (k === "nada") q = [T.cx, T.cy + 1195]; else if (k === "nada0") q = [T.cx - 330, T.cy + 1010]; else q = [sh.x, sh.y];
    return (K[k] = this.storySpot(q[0], q[1], 14));
  },
  // ---- starting, stopping, moving on ----
  storyStart(id, m, paid) {
    const p = this.players.get(id), now = Date.now(); if (!p || p.bot || this.noPooram || !MISSIONS[m | 0]) return { ok: false }; if (!p.alive || p.arrested || p.jailUntil > now || p.fly || p.onTrain != null || p.el != null) return { ok: false, why: "busy" }; if (p.wanted) return { ok: false, why: "wanted" };
    this.storyStop(p); if (p.car) this.toggleCar(p); if (p.job) this.quitJob(p); m |= 0; const M = MISSIONS[m], at = this.storyPlace(M.start); p.ml = 0;
    if (Math.hypot(p.x - at[0], p.y - at[1]) > 700) this.storyMove(p, at[0], at[1]); p.story = { m, i: -1, free: !!paid, t0: now }; p.hp = C.MAX_HP; this.storyNext(p); return { ok: true };
  },
  storyMove(p, x, y) { const s = this.storySpot(x, y); p.x = s[0]; p.y = s[1]; p.lv = 0; p.shieldUntil = Date.now() + 2500; },
  storyStop(p) { const S = p.story; if (!S) return; p.story = null; this.thugs = (this.thugs || []).filter((t) => t.own !== p.id); this.cars = this.cars.filter((c) => !(c.story === p.id && !c.driver) && c.chaseFor !== p.id); for (const c of this.cars) if (c.story === p.id) c.story = null; if (S.stars) p.wanted = false; },
  storyNext(p) {
    const S = p.story, M = MISSIONS[S.m]; S.i++; p.en = 100; if (S.i < M.steps.length) { this.storyStep(p); if (S.i) this.emit({ type: "st_step", id: p.id }); return; }
    const pay = S.free ? 0 : M.pay; p.coins += pay; p.points += pay * 5; const m = S.m; this.storyStop(p); this.emit({ type: "st_done", id: p.id, m, pay });
  },
  storyStep(p) {      // set the step up (again, after a defeat)
    const S = p.story, st = MISSIONS[S.m].steps[S.i], now = Date.now(), at = st.at === "here" ? S.here || [p.x, p.y] : st.at ? this.storyPlace(st.at) : [p.x, p.y]; S.k = st.k; S.x = at[0]; S.y = at[1]; S.r = st.r || (st.k === "talk" ? 75 : 90); S.n = 0; S.of = 0; S.end = 0; S.said = 0; S.at = at; this.thugs = (this.thugs || []).filter((t) => t.own !== p.id); this.cars = this.cars.filter((c) => c.chaseFor !== p.id);
    if (st.veh) this.storyCar(p, st.veh);
    if (st.k === "fight") { S.of = st.n + (st.boss ? 1 : 0); for (let i = 0; i < st.n; i++) this.addThug(p, at, { hp: st.hp, look: i % 4 }); if (st.boss) this.addThug(p, at, { hp: st.bhp, boss: st.boss, chap: st.chap }); }
    if (st.k === "collect" || st.k === "deliver") {
      S.pts = []; S.of = st.n; for (let i = 0, tr = 0; i < st.n && tr < 60; tr++) { const a = (i / st.n) * Math.PI * 2 + 0.6 + tr * 0.17, r = st.k === "deliver" ? 420 + 170 * (i % 2) : st.rad * (0.72 + 0.28 * (i % 2)), q = this.storySpot(at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, 6); if (S.pts.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 120)) continue; S.pts.push(q); i++; } S.of = S.pts.length;
      if (st.guards) S.pts.concat([at]).slice(0, st.guards).forEach((q, i) => this.addThug(p, q, { hp: 50, look: i, guard: 1 })); if (st.time) S.end = now + st.time * 1000; [S.x, S.y] = S.pts[0]; S.r = 60;
    }
    if (st.k === "chase") { const P = this.map.paths.find((q) => q.name === "NH 85").pts; S.r = 0; this.cars.push({ id: this.nextId++, veh: "jeep", x: P[24][0], y: P[24][1], h: 0, vx: 0, vy: 0, s: 0, alt: 0, fuel: 100, driver: "story", pax: [], chaseFor: p.id, path: P, pi: 24 }); S.hold = 0; S.t = now; }
    if (st.k === "evade") { S.stars = 1; S.t = now; this.raiseWanted(p, now, st.stars); }
  },
  storyCar(p, veh) {
    const old = this.cars.find((c) => c.story === p.id); if (old && old.driver) return; if (old) this.cars.splice(this.cars.indexOf(old), 1); let q = null; const r = SK.VEHICLES[veh].r + 4; for (let d = 90; d < 700 && !q; d += 40) for (let k = 0; k < 12 && !q; k++) { const a = k / 12 * Math.PI * 2, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, c = SK.resolveCircle(this.map, x, y, r); if (Math.hypot(c.x - x, c.y - y) < 1 && !SK.inWater(this.map, x, y)) q = [x, y]; }
    if (q) this.cars.push({ id: this.nextId++, veh, x: q[0], y: q[1], h: Math.atan2(p.y - q[1], p.x - q[0]) + Math.PI / 2, vx: 0, vy: 0, s: 0, alt: 0, fuel: 100, driver: null, pax: [], story: p.id });
  },
  // the player has heard the lines / skips a long drive / gives up
  storyAct(id, what) {
    const p = this.players.get(id), S = p && p.story; if (!S) return { ok: false }; const st = MISSIONS[S.m].steps[S.i];
    if (what === "quit") { this.storyStop(p); return { ok: true }; }
    if (what === "talk") { if (S.k !== "talk" || p.car || !p.alive || Math.hypot(p.x - S.x, p.y - S.y) > S.r + 40) return { ok: false }; S.said = Date.now(); { const a = Math.atan2(p.y - S.y, p.x - S.x); for (let k = 0; k < 12; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, x = S.x + Math.cos(b) * 66, y = S.y + Math.sin(b) * 66, c = SK.resolveCircle(this.map, x, y, R); if (Math.hypot(c.x - x, c.y - y) < 1) { p.x = x; p.y = y; break; } } } p.shieldUntil = Date.now() + 60000; return { ok: true, m: S.m, i: S.i }; }
    if (what === "heard") { if (S.k !== "talk" || !S.said) return { ok: false }; p.shieldUntil = Date.now() + 1500; this.storyNext(p); return { ok: true }; }
    if (what === "skip") {
      if (!["go", "drive", "talk"].includes(S.k) || !p.alive || p.arrested || p.fly || p.wanted || Math.hypot(p.x - S.x, p.y - S.y) < 1800) return { ok: false }; if (p.onTrain != null) { p.onTrain = null; p.tk = p.mt = null; }
      const c = p.car && this.cars.find((q) => q.id === p.car); if (c && c.driver !== p.id) this.toggleCar(p); const s = this.storySpot(S.x + (st.r > 500 ? 60 : 340), S.y + 40, c ? 26 : 0); p.x = s[0]; p.y = s[1]; p.lv = 0;
      if (c && c.driver === p.id) { c.x = c.ax = s[0]; c.y = c.ay = s[1]; c.s = c.vx = c.vy = 0; c.alt = c.alt0 = 0; c.fl = 0; c.rs = (c.rs || 0) + 1; c.csAt = Date.now(); } else if (S.k === "drive") this.storyCar(p, st.veh); return { ok: true };
    }
    return { ok: false };
  },
  storyFail(p, why) { const S = p.story; S.fail = Date.now(); this.emit({ type: "st_fail", id: p.id, why }); this.thugs = (this.thugs || []).filter((t) => t.own !== p.id); S.again = Date.now() + 2600; },
  storyTick(dt, now) {
    for (const p of this.players.values()) {
      const S = p.story; if (!S) continue; const st = MISSIONS[S.m].steps[S.i], d = Math.hypot(p.x - S.x, p.y - S.y);
      if (!p.alive || p.arrested || p.jailUntil > now) { if (!S.again) this.storyFail(p, p.alive ? "jail" : "dead"); S.again = now + 800; continue; }
      if (S.again) { if (now < S.again) continue; S.again = 0; if (st.k === "evade") p.wanted = false; const q = st.at && st.at !== "here" ? S.at : S.here || S.at; if (p.car && st.k !== "chase") this.toggleCar(p); if (st.k === "fight" || Math.hypot(p.x - q[0], p.y - q[1]) > 900) { if (p.car) this.toggleCar(p); this.storyMove(p, q[0] + (st.k === "fight" || st.guards ? 420 : 60), q[1] + 60); } p.hp = C.MAX_HP; this.storyStep(p); continue; }
      if (S.k === "go") { if (d < S.r && p.onTrain == null) this.storyNext(p); }
      else if (S.k === "drive") { const c = p.car && this.cars.find((q) => q.id === p.car); if (d < S.r && c && Math.abs(c.s || 0) < 260) { this.toggleCar(p); this.storyNext(p); } }
      else if (S.k === "fight") { const left = this.thugs.filter((t) => t.own === p.id && t.hp > 0); S.n = S.of - left.length; const n = left.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (n) { S.x = n.x; S.y = n.y; } else if (!S.won) S.won = now; if (!n && now - S.won > 1500) { S.won = 0; this.storyNext(p); } }
      else if (S.k === "collect" || S.k === "deliver") {
        if (S.end && now > S.end) { this.storyFail(p, "time"); continue; }
        if (!p.car && d < S.r) { S.hold = (S.hold || 0) + dt; if (S.k === "deliver" || S.hold > 0.9) { S.hold = 0; S.n++; this.emit({ type: "st_got", id: p.id, n: S.n, of: S.of, k: S.k, x: S.x, y: S.y }); if (S.n >= S.of) { this.storyNext(p); continue; } [S.x, S.y] = S.pts[S.n]; } } else S.hold = 0;
      } else if (S.k === "chase") this.storyChase(p, S, dt, now);
      else if (S.k === "evade") { const run = Math.hypot(p.x - S.at[0], p.y - S.at[1]), hot = this.cars.some((c) => c.policeChase === p.id && Math.hypot(c.x - p.x, c.y - p.y) < 900); S.pr = Math.min(1, run / 4000); if (now - S.t > 6000 && !hot && run > 4000 || !p.wanted && run > 1500) { S.stars = 0; p.wanted = false; this.emit({ type: "wanted", id: p.id, name: p.name, stars: 0 }); this.storyNext(p); } else if (!p.wanted && now - S.t > 3000) this.raiseWanted(p, now, 1); }
    }
    this.thugTick(dt, now);
  },
  storyChase(p, S, dt, now) {
    const c = this.cars.find((q) => q.chaseFor === p.id); if (!c) return; const d = Math.hypot(c.x - p.x, c.y - p.y); S.x = Math.round(c.x); S.y = Math.round(c.y); const wait = now - S.t < 4000 || (!p.car && d < 900 && now - S.t < 25000);
    const want = wait ? 0 : d > 1500 ? 230 : d > 700 ? 330 : 400 - Math.min(110, (now - S.t) / 900); c.s += Math.max(-300 * dt, Math.min(260 * dt, want - c.s)); const P = c.path; let left = c.s * dt;
    while (left > 0 && c.pi < P.length - 1) { const q = P[c.pi + 1], dx = q[0] - c.x, dy = q[1] - c.y, l = Math.hypot(dx, dy); if (l <= left) { c.x = q[0]; c.y = q[1]; c.pi++; left -= l; } else { c.x += dx / l * left; c.y += dy / l * left; left = 0; } }
    { const q = P[Math.min(P.length - 1, c.pi + 2)], a = Math.atan2(q[1] - c.y, q[0] - c.x); let e = a - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); c.h += e * Math.min(1, dt * 4); } c.vx = Math.cos(c.h) * c.s; c.vy = Math.sin(c.h) * c.s; const f = SK.flyAt(this.map, c.x, c.y); c.alt = f && Math.abs(f.v) < f.f.hw ? f.h : 0;
    if (!wait && p.car && d < 210) S.hold = Math.min(3, (S.hold || 0) + dt * (d < 110 ? 2 : 1)); else S.hold = Math.max(0, (S.hold || 0) - dt * 0.4); S.pr = S.hold / 3;
    if (d > 5200 || c.pi >= P.length - 2) { this.storyFail(p, "away"); return; }
    if (S.hold >= 3) { S.here = this.storySpot(c.x - Math.sin(c.h) * 170, c.y + Math.cos(c.h) * 170, 10); this.cars.splice(this.cars.indexOf(c), 1); this.cars.push({ id: this.nextId++, veh: "jeep", x: c.x, y: c.y, h: c.h, vx: 0, vy: 0, s: 0, alt: 0, fuel: 60, driver: null, pax: [], story: p.id }); if (p.car) this.toggleCar(p); S.pr = 0; this.storyNext(p); }
  },
  // ---- goons ----
  addThug(p, at, o) { const a = Math.random() * 6.3, q = this.storySpot(at[0] + Math.cos(a) * (o.guard ? 70 : 60 + Math.random() * 90), at[1] + Math.sin(a) * (o.guard ? 70 : 60 + Math.random() * 90)); this.thugs.push({ id: this.nextId++, own: p.id, x: q[0], y: q[1], hx: q[0], hy: q[1], a, hp: o.hp, max: o.hp, look: o.look || 0, boss: o.boss || null, chap: o.chap, guard: o.guard, cd: Date.now() + 900 + Math.random() * 1200, stun: 0 }); },
  thugTick(dt, now) {
    if (!this.thugs || !this.thugs.length) return; const by = new Map();
    for (const t of this.thugs) {
      if (t.hp <= 0) continue; const p = this.players.get(t.own); if (!p || !p.story) { t.gone = now; t.hp = 0; continue; }
      const car = p.car && this.cars.find((c) => c.id === p.car); if (car && Math.abs(car.s || 0) > 150 && Math.hypot(car.x - t.x, car.y - t.y) < 46) this.thugHit(t, p, { dmg: 60, knock: 70, vx: car.vx || Math.cos(car.h), vy: car.vy || Math.sin(car.h), k: "car" }, now);
      const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1; if (now < t.stun || !p.alive || p.car || p.shieldUntil > now + 5000) { t.v = 0; continue; }
      if (t.guard && !t.mad) { if (d < 230) { for (const o of this.thugs) if (o.own === t.own && Math.hypot(o.x - t.x, o.y - t.y) < 260) o.mad = 1; this.emit({ type: "st_seen", id: p.id }); } else { t.a += Math.sin(now / 1500 + t.id) * dt * 0.8; continue; } } if (d > 1100) { t.v = 0; continue; }
      const n = by.get(t.own) || 0; by.set(t.own, n + 1); const ring = n < 2 || t.boss ? 40 : 105; t.a = Math.atan2(dy, dx); let vx = 0, vy = 0; const sp = t.boss ? 150 : 132; if (d > ring + 8) { vx = dx / d; vy = dy / d; } else if (d < ring - 14) { vx = -dx / d * 0.6; vy = -dy / d * 0.6; } else if (ring > 60) { vx = -dy / d * 0.4; vy = dx / d * 0.4; }
      for (const o of this.thugs) if (o !== t && o.hp > 0) { const ex = t.x - o.x, ey = t.y - o.y, e = Math.hypot(ex, ey); if (e < 34 && e > 0.1) { vx += ex / e * 0.7; vy += ey / e * 0.7; } }
      const l = Math.hypot(vx, vy); if (l > 0.05) { const k = Math.min(1, l) * sp * dt / l, q = SK.resolveCircle(this.map, t.x + vx * k, t.y + vy * k, R); t.x = q.x; t.y = q.y; }
      if (t.hit && now >= t.hit) { t.hit = 0; if (d < 66 && now >= p.shieldUntil) { const S = SK.STRIKES[t.hk]; this.emit({ type: "ouch", id: p.id, by: null, k: t.hk, x: Math.round(p.x), y: Math.round(p.y) }); this.damage(p, { owner: null, dmg: Math.round(S.dmg * (t.boss ? 1 : 0.6)), knock: t.boss ? 14 : 4, vx: dx, vy: dy }, now); } }
      if (d < 56 && now > t.cd && !t.hit) { t.hk = (t.boss ? ["punchR", "punchL", "kick"] : ["punchR", "punchL", "slap"])[Math.floor(Math.random() * 3)]; t.hit = now + SK.STRIKES[t.hk].at + 90; t.cd = now + (t.boss ? 1000 : 1500) + Math.random() * 900; this.emit({ type: "th_strike", id: t.id, k: t.hk }); }
    }
    this.thugs = this.thugs.filter((t) => t.hp > 0 || !t.gone || now - t.gone < 5000);
  },
  thugHit(t, p, b, now) {
    if (t.hp <= 0) return; let dmg = b.dmg; const last = t.chap && b.k !== "chap" && b.k !== "chappal"; if (last && t.hp - dmg < 12) { dmg = Math.max(0, t.hp - 12); if (!t.told || now - t.told > 6000) { t.told = now; this.emit({ type: "st_chap", id: t.own }); } }
    t.hp -= dmg; t.mad = 1; t.stun = now + (t.boss ? 260 : 480); t.hit = 0; const l = Math.hypot(b.vx || 0, b.vy || 0) || 1, q = SK.resolveCircle(this.map, t.x + (b.vx || 0) / l * (b.knock || 0), t.y + (b.vy || 0) / l * (b.knock || 0), R); t.x = q.x; t.y = q.y;
    this.emit({ type: "th_hit", id: t.id, by: p ? p.id : null, k: b.k, dmg, x: Math.round(t.x), y: Math.round(t.y), down: t.hp <= 0 ? 1 : 0 }); if (t.hp <= 0) { t.gone = now; if (p) { p.coins += 3; p.points += 30; } }
  },
  thugNear(p, a, reach) { let b = null, bd = reach; for (const t of this.thugs || []) { if (t.hp <= 0) continue; const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy); if (d < bd && dx * Math.cos(a) + dy * Math.sin(a) > d * 0.5) { bd = d; b = t; } } return b && { t: b, d: bd }; },
  thugBullets(dt, now) {
    if (!this.thugs || !this.thugs.some((t) => t.hp > 0)) return;
    this.bullets = this.bullets.filter((b) => { const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt; if (b.owner == null) return true; for (const t of this.thugs) if (t.hp > 0 && SK.segDist(t.x, t.y, b.x, b.y, nx, ny) < R + 4) { this.thugHit(t, this.players.get(b.owner), { dmg: b.dmg, knock: b.knock || 6, vx: b.vx, vy: b.vy, k: b.kind }, now); return false; } return true; });
  },
  storySnap(out, v, now) {
    const S = v.story; if (S) { const st = MISSIONS[S.m].steps[S.i], o = (out.story = { m: S.m, i: S.i, k: S.k, x: Math.round(S.x), y: Math.round(S.y), r: S.r }); if (S.of) { o.n = S.n; o.of = S.of; } if (S.end) o.end = Math.max(0, S.end - now); if (S.pr) o.pr = +S.pr.toFixed(2); if (S.again) o.f = 1; if (st.who) o.a = S.at; if (S.pts) o.pts = S.pts; }
    const th = (this.thugs || []).filter((t) => Math.abs(t.x - v.x) < 2200 && Math.abs(t.y - v.y) < 2200); if (th.length) out.th = th.map((t) => [t.id, Math.round(t.x), Math.round(t.y), +t.a.toFixed(2), Math.max(0, Math.round(t.hp / t.max * 100)), t.boss || t.look, t.own === v.id ? 1 : 0]); return out;
  },
};
module.exports = (Room) => Object.assign(Room.prototype, methods);
