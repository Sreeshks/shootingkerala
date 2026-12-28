"use strict";
/* Thrissur Pooram, every other evening of the game's calendar at the south gate of Vadakkunnathan:
   gathering → melam (keep the beat) → kudamattam (two teams change umbrellas) → vedikettu.
   The time of day drives it, so everybody in a room sees the same thing at the same moment. */
const SK = require("../shared/map.js");
const { PHASES, KUDA_COLS, ROUND, WINDOW } = SK.POORAM;
const EVERY = 2;                      // days between two poorams
const NEAR = 2600;

const methods = {
  pooramTick(now) {
    const T = this.map.thrissur; if (!T || this.noPooram) return;
    const on = (this.dayCount || 0) % EVERY === 0, ph = on ? PHASES.find((q) => this.tod >= q.a && this.tod < q.b) : null; let P = this.pm;
    if (!ph) { if (P) this.pooramEnd(now); return; }
    if (!P) P = this.pm = { ph: null, s: [0, 0], ride: new Map(), k: Array.from({ length: 14 }, (_, i) => (i < 7 ? 0 : 1)), call: null, n: 0, heat: 0, there: new Map(), last: now };
    if (P.ph !== ph.id) this.pooramPhase(ph, now);
    const dt = Math.min(0.5, (now - P.last) / 1000); P.last = now; P.heat = Math.max(0, P.heat - dt * 0.9);
    for (const p of this.players.values()) {
      if (p.bot) continue; if (Math.hypot(p.x - T.cx, p.y - T.cy - 930) < NEAR) P.there.set(p.id, (P.there.get(p.id) || 0) + dt);
      if (p.el != null && (!p.alive || p.car || p.jailUntil > now || p.arrested)) this.pooramOff(p); if (p.ml && (!p.alive || p.car || p.input.mx || p.input.my || P.ph !== "melam")) p.ml = 0;
    }
    for (const [i, id] of P.ride) { const p = this.players.get(id); if (!p || p.el !== i) P.ride.delete(i); }
    if (P.ph === "kuda") this.kudaTick(P, now);
  },
  pooramPhase(ph, now) {
    const P = this.pm, was = P.ph; P.ph = ph.id; P.t0 = now; P.t1 = now + (ph.b - this.tod) * 720000; P.seed = Math.floor(Math.random() * 1e6) + 1;
    if (was === "kuda") this.kudaDone(now);
    if (ph.id === "kuda") { P.s = [0, 0]; P.n = 0; P.call = null; P.next = now + 3000; P.got = new Map(); }
    this.emit({ type: "pooram", ph: ph.id });
  },
  // ---- kudamattam: everybody on an elephant copies the umbrella that is called
  kudaTick(P, now) {
    if (now >= P.next && P.t1 - now > ROUND) {
      const len = P.n < 5 ? 1 : P.n < 11 ? 2 : 3, q = []; let last = P.call ? P.call.q[P.call.q.length - 1] : -1; for (let i = 0; i < len; i++) { let c; do c = Math.floor(Math.random() * KUDA_COLS.length); while (c === last); q.push(c); last = c; }
      P.n++; P.next = now + ROUND; P.call = { n: P.n, q, at: now, end: now + WINDOW, step: new Map(), done: new Set() };
      // elephants without a player: the riders are good, not perfect. Both sides are equally good
      P.auto = []; for (let i = 0; i < 14; i++) if (!P.ride.has(i) && Math.random() < 0.84) P.auto.push([now + 900 + len * 450 + Math.random() * 1900, i]);
    }
    if (P.call && P.auto) P.auto = P.auto.filter(([t, i]) => { if (now < t) return true; if (!P.ride.has(i)) this.kudaUp(P, i, now); return false; });
  },
  kudaUp(P, i, now) { const C = P.call; if (!C || C.done.has(i)) return 0; C.done.add(i); P.k[i] = C.q[C.q.length - 1]; const v = 10 * C.q.length + Math.round(10 * Math.max(0, (C.end - now) / WINDOW)); P.s[i < 7 ? 0 : 1] += v; return v; },
  kudaDone() {
    const P = this.pm, [a, b] = P.s, win = a === b ? -1 : a > b ? 0 : 1; this.emit({ type: "pooram_win", win, s: [a, b] });
    for (const [i, id] of P.ride) { const p = this.players.get(id); if (!p) continue; const won = win === (i < 7 ? 0 : 1), pay = (won ? 40 : 15) + Math.min(60, (P.got.get(id) || 0) * 4); p.coins += pay; p.points += pay * 5; this.emit({ type: "pooram_pay", id, c: pay, why: won ? "win" : "kuda" }); }
  },
  pooramEnd(now) {
    const P = this.pm; if (P.ph === "kuda") this.kudaDone(now);
    for (const [id, s] of P.there) { const p = this.players.get(id); if (!p || s < 30) continue; p.coins += 50; p.points += 250; this.emit({ type: "pooram_pay", id, c: 50, why: "there" }); }
    for (const p of this.players.values()) { if (p.el != null) this.pooramOff(p); p.ml = 0; }
    this.pm = null; this.emit({ type: "pooram", ph: "end" });
  },
  pooramOff(p) { if (p.el == null) return; const e = this.map.thrissur.elephants[p.el]; if (this.pm) this.pm.ride.delete(p.el); p.el = null; if (e && p.alive && !p.jailUntil) { p.x = e.x; p.y = e.y + Math.sin(e.a) * 96; } },
  pooramFree(p, now) { return p.alive && !p.car && p.onTrain == null && !p.fly && !p.arrested && !(p.jailUntil > now) && !(p.downUntil > now); },
  // everything a player can do there; answers { ok, ... }
  pooramAct(id, what, v, off) {
    const p = this.players.get(id), P = this.pm, now = Date.now(), T = this.map.thrissur, no = (why) => ({ ok: false, why }); if (!p || !T) return no();
    if (what === "back") { if (!p.pmBack || !this.pooramFree(p, now)) return no(); this.pooramOff(p); p.ml = 0; p.x = p.pmBack[0]; p.y = p.pmBack[1]; p.lv = 0; p.pmBack = null; return { ok: true }; }
    if (!P || !this.pooramFree(p, now)) return no(p.car ? "car" : "busy");
    if (what === "go") {
      if (Math.hypot(p.x - T.cx, p.y - T.cy - 930) < 1500) return no("here"); if (p.wanted) return no("wanted"); p.pmBack = [p.x, p.y]; p.lv = 0; const s = Math.random() < 0.5 ? -1 : 1, w = SK.resolveCircle(this.map, T.cx + s * (148 + Math.random() * 24), T.cy + 890 + Math.random() * 80, 14); p.x = w.x; p.y = w.y; p.shieldUntil = now + 3000; return { ok: true };
    }
    if (what === "up") {
      const e = T.elephants[v | 0]; if (!e || P.ph === "vedi" || Math.abs(((v | 0) % 7) - 3) > 2 || Math.hypot(e.x - p.x, e.y - p.y) > 150) return no(); if (P.ride.has(v | 0)) return no("taken");
      if (p.el != null) P.ride.delete(p.el); p.ml = 0; p.el = v | 0; P.ride.set(p.el, id); p.x = e.x; p.y = e.y; p.a = e.a; return { ok: true };
    }
    if (what === "down") { this.pooramOff(p); return { ok: true }; }
    if (what === "kuda") {
      const C = P.call; if (p.el == null || P.ph !== "kuda" || !C || now > C.end + 250 || C.done.has(p.el)) return no(); const s = C.step.get(p.el) || 0;
      if (C.q[s] !== (v | 0)) { C.step.set(p.el, 0); return { ok: false, why: "wrong", s: 0 }; } P.k[p.el] = v | 0; if (s + 1 < C.q.length) { C.step.set(p.el, s + 1); return { ok: true, s: s + 1 }; }
      const got = this.kudaUp(P, p.el, now); P.got.set(id, (P.got.get(id) || 0) + 1); return { ok: true, s: s + 1, got };
    }
    if (what === "drum") { if (P.ph !== "melam" || p.el != null || Math.hypot(p.x - T.cx, p.y - T.cy - 930) > 190) return no(); p.ml = p.ml ? 0 : 1; if (p.ml && p.mlRun !== P.seed) { p.mlRun = P.seed; p.mlScore = 0; p.mlPaid = 0; p.mlSet = new Set(); } return { ok: true, on: p.ml }; }
    if (what === "beat") {
      if (P.ph !== "melam" || !p.ml) return no(); const B = this.pooramBeats(P), i = v | 0, o = Math.abs(Number(off)); if (B[i] === undefined || p.mlSet.has(i) || Math.abs(now - P.t0 - B[i]) > 900 || !(o <= 220)) return no(); p.mlSet.add(i); const s = o < 95 ? 2 : 1; p.mlScore += s; P.heat = Math.min(10, P.heat + s * 0.8);
      const due = Math.min(60, Math.floor(p.mlScore / 3)); if (due > p.mlPaid) { p.coins += due - p.mlPaid; p.points += (due - p.mlPaid) * 5; p.mlPaid = due; } return { ok: true, s, c: due };
    }
    if (what === "fire") { if (P.ph !== "vedi" || now < (p.vediAt || 0) || Math.hypot(p.x - T.cx + 380, p.y - T.cy - 930) > 150) return no(); p.vediAt = now + 2200; if (p.vediRun !== P.seed) { p.vediRun = P.seed; p.vediN = 0; } if (p.vediN++ < 10) { p.coins += 2; p.points += 10; } this.emit({ type: "vedi", id, s: Math.floor(Math.random() * 1e6) }); return { ok: true }; }
    return no();
  },
  pooramBeats(P) { if (P.bFor !== P.seed) { P.bFor = P.seed; P.beats = SK.melamBeats(P.t1 - P.t0); } return P.beats; },
  pooramSnap(now) { const P = this.pm; if (!P) return null; const s = { p: P.ph, t: [P.t0, Math.round(P.t1)], sd: P.seed, k: P.k.join(""), h: Math.round(P.heat) }; if (P.ph === "kuda") { s.s = P.s; if (P.call && now < P.call.end + 400) s.c = [P.call.n, P.call.q, P.call.end]; } return s; },
};
module.exports = (Room) => Object.assign(Room.prototype, methods);
