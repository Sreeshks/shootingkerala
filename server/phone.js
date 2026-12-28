"use strict";
/* The phone in the open world: voice calls (sound goes through this server, so it works behind any
   router), messages, "come here" invitations, and booking an auto. */
const SK = require("../shared/map.js");

// ---- calls and messages, per connection ----
const calls = new Map();       // socket id -> { peer, on }
function attach(socket, io, getRoom) {
  const human = (id) => { const r = getRoom(), p = r && r.rideBook && r.players.get(String(id)); return p && !p.bot && p.id !== socket.id ? p : null; }, me = () => { const r = getRoom(); return r && r.players.get(socket.id); }, to = (id, m) => io.to(id).emit("ph", m);
  let sent = [], vn = 0, vAt = 0, rang = 0;
  const end = (why) => { const c = calls.get(socket.id); if (!c) return; calls.delete(socket.id); const o = calls.get(c.peer); if (o && o.peer === socket.id) { calls.delete(c.peer); to(c.peer, { t: "end", why }); } };
  socket.on("ph", (m, cb) => {
    const no = (why) => { if (typeof cb === "function") cb({ ok: false, why }); }, yes = (x) => { if (typeof cb === "function") cb({ ok: true, ...x }); }, now = Date.now(); if (!m || typeof m !== "object") return no(); const p = me(), room = getRoom(); if (!p || !room.rideBook) return no();
    if (m.t === "open") { p.phn = m.on ? 1 : 0; return; }
    if (m.t === "call") { const q = human(m.to); if (!q) return no("gone"); if (calls.has(socket.id) || now - rang < 1500) return no("wait"); if (calls.has(q.id)) return no("busy"); rang = now; calls.set(socket.id, { peer: q.id, on: 0 }); calls.set(q.id, { peer: socket.id, on: 0, ring: 1 }); to(q.id, { t: "ring", id: p.id, n: p.name }); const c = calls.get(socket.id); setTimeout(() => { if (calls.get(socket.id) === c && !c.on) { end("miss"); to(socket.id, { t: "end", why: "miss" }); } }, 30000).unref(); return yes(); }
    const c = calls.get(socket.id);
    if (m.t === "accept") { if (!c || !c.ring) return no(); const o = calls.get(c.peer); if (!o) return no(); c.ring = 0; c.on = o.on = 1; to(c.peer, { t: "on" }); return yes(); }
    if (m.t === "end") { end("end"); return yes(); }
    if (m.t === "msg") { const q = human(m.to), text = String(m.x || "").replace(/\s+/g, " ").trim().slice(0, 160); if (!q) return no("gone"); sent = sent.filter((t) => now - t < 10000); if (!text || sent.length >= 6) return no("wait"); sent.push(now); to(q.id, { t: "msg", id: p.id, n: p.name, x: text }); return yes({ x: text }); }
    if (m.t === "come") { const q = human(m.to); if (!q) return no("gone"); sent = sent.filter((t) => now - t < 10000); if (sent.length >= 6) return no("wait"); sent.push(now); p.asked = p.asked || new Map(); p.asked.set(q.id, now); to(q.id, { t: "come", id: p.id, n: p.name }); return yes(); }
    if (m.t === "go") {        // accept an invitation: appear beside the friend
      const q = human(m.to); if (!q || !q.asked || now - (q.asked.get(p.id) || 0) > 90000) return no("old"); if (!room.pooramFree(p, now) || p.wanted || p.story || p.el != null || q.onTrain != null || q.fly || !q.alive) return no("busy"); q.asked.delete(p.id); if (q.lv >= 1000) { if (p.lv) return no("busy"); room.homeIn(p, q.lv - 1000); return yes(); } const s = room.storySpot(q.x + 60, q.y + 30); p.x = s[0]; p.y = s[1]; p.lv = 0; p.ml = 0; p.shieldUntil = now + 2000; return yes();
    }
    if (m.t === "auto") { const r = room.rideBook(p, m.i); return r.ok ? yes(r) : no(r.why); }
    if (m.t === "noauto") { room.rideDrop(p); return yes(); }
    no();
  });
  // 40 ms pieces of sound, 640 bytes each
  socket.on("pv", (b) => { const c = calls.get(socket.id); if (!c || !c.on || !Buffer.isBuffer(b) || b.length > 1400) return; const now = Date.now(); if (now - vAt > 1000) { vAt = now; vn = 0; } if (++vn > 45) return; io.to(c.peer).volatile.emit("pv", b); });
  return { left: () => end("gone") };
}

// ---- booking an auto ----
const methods = {
  rideBook(p, i) {
    const now = Date.now(), L = SK.rideList(this.map), D = L[i | 0]; if (!D) return { ok: false }; if (!this.pooramFree(p, now) || p.lv || p.el != null || p.story && p.story.said) return { ok: false, why: "busy" }; if (p.wanted) return { ok: false, why: "wanted" }; if (Math.hypot(D.x - p.x, D.y - p.y) < 900) return { ok: false, why: "near" };
    this.rideDrop(p); let q = null; for (let k = 0; k < 16 && !q; k++) { const a = k / 16 * Math.PI * 2 + 0.4, x = p.x + Math.cos(a) * 620, y = p.y + Math.sin(a) * 620, c = SK.resolveCircle(this.map, x, y, 30); if (Math.hypot(c.x - x, c.y - y) < 1 && !SK.inWater(this.map, x, y) && SK.lineClear(this.map, x, y, p.x, p.y)) q = [x, y]; } if (!q) q = this.storySpot(p.x + 150, p.y, 18);
    this.cars.push({ id: this.nextId++, veh: "auto", x: q[0], y: q[1], h: Math.atan2(p.y - q[1], p.x - q[0]), vx: 0, vy: 0, s: 0, alt: 0, fuel: 100, driver: "npc", pax: [], rideFor: p.id, at: now, dest: D }); return { ok: true, fare: SK.rideFare(p, D), name: D.name };
  },
  rideDrop(p) { const i = this.cars.findIndex((c) => c.rideFor === p.id); if (i < 0) return; if (p.car === this.cars[i].id) this.toggleCar(p); this.cars.splice(i, 1); },
  rideTick(dt, now) {
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]; if (!c.rideFor) continue; const p = this.players.get(c.rideFor); if (!p || (!p.alive && !c.leave)) { this.cars.splice(i, 1); continue; }
      const go = (x, y, sp) => { const d = Math.hypot(x - c.x, y - c.y) || 1; c.s += Math.max(-420 * dt, Math.min(220 * dt, sp - c.s)); let e = Math.atan2(y - c.y, x - c.x) - c.h; e = Math.atan2(Math.sin(e), Math.cos(e)); c.h += e * Math.min(1, dt * 3.5); const n = SK.resolveCircle(this.map, c.x + Math.cos(c.h) * c.s * dt, c.y + Math.sin(c.h) * c.s * dt, 26); c.x = n.x; c.y = n.y; return d; };
      if (c.leave) { go(c.x + Math.cos(c.h) * 500, c.y + Math.sin(c.h) * 500, 260); if (now > c.leave) this.cars.splice(i, 1); continue; }
      if (p.car === c.id) {
        if (!c.go) { c.go = now; this.emit({ type: "ride_go", id: p.id, name: c.dest.name, ml: c.dest.ml, fare: SK.rideFare(p, c.dest) }); }
        if (!c.there) { go(c.x + Math.cos(c.h) * 400, c.y + Math.sin(c.h) * 400, 240); if (now - c.go > 2600) { const s = this.storySpot(c.dest.x, c.dest.y, 18); c.x = p.x = s[0]; c.y = p.y = s[1]; c.s = 0; c.there = now; } } else { c.s = 0; if (now - c.there > 1300) { this.toggleCar(p); c.leave = now + 7000; this.emit({ type: "ride_end", id: p.id, name: c.dest.name, ml: c.dest.ml }); } }
        continue;
      }
      if (c.go) { c.leave = now + 5000; continue; }      // got out half way
      const d = Math.hypot(p.x - c.x, p.y - c.y); if (d > 66) { if (!c.here) { go(p.x, p.y, d > 260 ? 330 : d > 120 ? 120 : 60); if (now - c.at > 8000 && d > 88) { const s = this.storySpot(p.x + 48, p.y + 26, 18); c.x = s[0]; c.y = s[1]; } } else { c.s = 0; if (d > 500) c.here = 0; } } else { c.s = 0; if (!c.here) { c.here = now; this.emit({ type: "ride_here", id: p.id }); } }
      if (now - c.at > 120000) this.cars.splice(i, 1);
    }
  },
};
module.exports = { attach, mixin: (Room) => Object.assign(Room.prototype, methods) };
