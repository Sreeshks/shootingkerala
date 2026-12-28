"use strict";
/* Inside a house: going in and out, the door bell, visitors, sitting and sleeping, the TV,
   and the owner's furniture. What stands where is kept with the plot in the saved data. */
const SK = require("../shared/map.js"); require("../shared/home.js");
const Store = require("./store.js"), H = SK.HOME, CH = 4, NEAR = 110;

const live = new Map();        // house number -> { tv, ver }: the same in every room
const state = (i) => { if (!live.has(i)) live.set(i, { tv: 0, ver: 1 }); return live.get(i); };
const plotAt = (map, i) => (map.plots || [])[i];
function solids(map, i) { if (!map.homes) map.homes = new Map(); let S = map.homes.get(i); if (!S) { const h = Store.home(plotAt(map, i).id); map.homes.set(i, S = H.solids(h ? h.items : [])); } return S; }

function attach(socket, io, getRoom) {
  const user = (sid) => { const s = io.sockets.sockets.get(sid); return (s && s.data.acct && Store.byToken(s.data.acct)) || null; };
  const owns = (sid, plot) => { const u = user(sid); return !!u && Store.ownerOf(plot.id) === u.name; };
  const to = (id, m) => io.to(id).emit("home", m);
  let rang = 0, asked = 0;
  socket.on("home", (m, cb) => {
    const ans = (r) => { if (typeof cb === "function") cb(r); }, no = (why) => ans({ ok: false, why }), yes = (x) => ans({ ok: true, ...x }), now = Date.now();
    const room = getRoom(), p = room && room.homeTick && !room.noPooram && room.players.get(socket.id); if (!p || !m || typeof m !== "object") return no();
    const inside = p.lv >= H.LV ? p.lv - H.LV : -1, i = inside >= 0 ? inside : m.i | 0, plot = plotAt(room.map, i); if (!plot) return no();
    const mine = owns(socket.id, plot), home = Store.home(plot.id), st = state(i), changed = () => { st.ver++; if (room.map.homes) room.map.homes.delete(i); room.homeStand(i); };
    if (m.t === "get") return home ? yes({ i, ver: st.ver, items: home.items, wall: home.wall, floor: home.floor, open: home.open, mine, owner: Store.ownerOf(plot.id), name: plot.name, ml: plot.ml, tv: st.tv }) : no();
    const near = () => Math.hypot(p.x - plot.door[0], p.y - plot.door[1]) < NEAR, can = (q) => room.pooramFree(q, now) && q.el == null && !q.lv && !(q.story && q.story.said);
    if (inside < 0) {
      if (!home) return no();
      if (m.t === "enter") { if (!can(p)) return no("busy"); if (!near()) return no("far"); if (p.wanted) return no("wanted"); if (!mine && !home.open) return no("shut"); room.homeIn(p, i); return yes({ i }); }
      if (m.t === "ring") {
        if (!can(p) || !near()) return no("far"); if (now - rang < 4000) return no("wait"); rang = now;
        const o = [...room.players.values()].find((q) => !q.bot && owns(q.id, plot)); if (!o) return no("away"); p.rang = { i, at: now }; to(o.id, { t: "ring", id: p.id, n: p.name, i, name: plot.name }); return yes();
      }
      if (m.t === "go") {
        const k = p.askedTo; if (!k || now - k.at > 90000 || k.i !== i) return no("old"); if (!can(p)) return no("busy"); if (p.wanted) return no("wanted"); p.askedTo = null; room.homeIn(p, i); return yes({ i });
      }
      // the owner opens the door from anywhere
      if (m.t === "let") { const q = room.players.get(String(m.id)); if (!mine || !q || !q.rang || q.rang.i !== i || now - q.rang.at > 60000) return no("old"); if (!can(q) || Math.hypot(q.x - plot.door[0], q.y - plot.door[1]) > 400) return no("gone"); q.rang = null; room.homeIn(q, i); to(q.id, { t: "in", i }); return yes(); }
      return no();
    }
    if (m.t === "leave") { room.homeOut(p); return yes(); }
    if (m.t === "up") { if (p.hs) room.homeUp(p); return yes(); }
    if (m.t === "sit") {
      const s = H.seatOf(home.items[m.n | 0], m.s | 0), P = H.at(i); if (!s) return no(); if (Math.hypot(p.x - P.x - s.u, p.y - P.y - s.v) > 95) return no("far");
      if ([...room.players.values()].some((q) => q !== p && q.lv === p.lv && q.hs && q.hs[0] === (m.n | 0) && q.hs[1] === (m.s | 0))) return no("taken");
      p.hs = [m.n | 0, m.s | 0]; p.hsAt = now; p.x = P.x + s.u; p.y = P.y + s.v; p.a = s.a; return yes({ lie: s.lie });
    }
    if (m.t === "use") {
      const it = home.items[m.n | 0], q = it && H.ITEMS[it[0]]; const eat = m.n === "stove" || q && q.use === "eat"; if (!eat) return no(); if (now < (p.ateAt || 0)) return no("full"); p.ateAt = now + 20000; p.en = Math.min(100, p.en + (m.n === "stove" ? 15 : 35)); p.hp = Math.min(SK.C.MAX_HP, p.hp + 25); return yes();
    }
    if (m.t === "tv") { if (!home.items.some((it) => H.ITEMS[it[0]].use === "tv")) return no(); st.tv = Math.max(0, Math.min(CH, m.c | 0)); return yes({ tv: st.tv }); }
    // from here on: only the owner
    if (!mine) return no("owner");
    if (m.t === "let") { const q = room.players.get(String(m.id)); if (!q || !q.rang || q.rang.i !== i || now - q.rang.at > 60000) return no("old"); if (!can(q) || Math.hypot(q.x - plot.door[0], q.y - plot.door[1]) > 400) return no("gone"); q.rang = null; room.homeIn(q, i); to(q.id, { t: "in", i }); return yes(); }
    if (m.t === "ask") { const q = room.players.get(String(m.id)); if (!q || q.bot || q === p) return no("gone"); if (q.lv === p.lv) return no("here"); if (now - asked < 1200) return no("wait"); asked = now; q.askedTo = { i, at: now }; to(q.id, { t: "ask", n: p.name, i, name: plot.name, ml: plot.ml }); return yes(); }
    if (m.t === "out") { const q = room.players.get(String(m.id)); if (!q || q === p || q.lv !== p.lv) return no(); room.homeOut(q); to(q.id, { t: "out" }); return yes(); }
    if (m.t === "door") { home.open = m.o ? 1 : 0; st.ver++; Store.keep(); return yes({ open: home.open }); }
    const item = () => { const it = m.it; return Array.isArray(it) && Object.prototype.hasOwnProperty.call(H.ITEMS, it[0]) ? [it[0], Math.round(+it[1]), Math.round(+it[2]), it[3] | 0] : null; }, pay = (n) => Store.pay(socket.data.acct, n);
    if (m.t === "buy") { const it = item(); if (!it || !H.fits(home.items, it)) return no("room"); if (home.items.length >= H.MAX) return no("max"); const w = pay(H.ITEMS[it[0]].price); if (w == null) return no("money"); home.items.push(it); changed(); Store.keep(); return yes({ wallet: w }); }
    if (m.t === "move") { const n = m.n | 0, it = item(), old = home.items[n]; if (!it || !old || old[0] !== it[0]) return no(); if (!H.fits(home.items, it, n)) return no("room"); home.items[n] = it; changed(); Store.keep(); return yes(); }
    if (m.t === "sell") { const n = m.n | 0, old = home.items[n]; if (!old) return no(); home.items.splice(n, 1); const w = pay(-Math.floor(H.ITEMS[old[0]].price / 2)); changed(); Store.keep(); return yes({ wallet: w }); }
    if (m.t === "paint") { const wall = m.k === "wall", c = m.c | 0, cost = wall ? H.PAINT_COST : H.FLOOR_COST, k = wall ? "wall" : "floor"; if (c < 0 || c >= (wall ? H.PAINT : H.FLOORS).length || home[k] === c) return no(); const w = pay(cost); if (w == null) return no("money"); home[k] = c; st.ver++; Store.keep(); return yes({ wallet: w }); }
    no();
  });
}

const methods = {
  homeIn(p, i) { const P = H.at(i), s = H.stand(solids(this.map, i), H.IN[0] + (Math.random() - 0.5) * 24, H.IN[1]); p.hs = null; p.ch = 0; p.x = P.x + s[0]; p.y = P.y + s[1]; p.a = -Math.PI / 2; p.lv = H.LV + i; p.homeAt = i; p.input.mx = p.input.my = 0; p.input.fire = false; },
  homeOut(p) { const plot = plotAt(this.map, p.lv - H.LV), o = { N: [0, -30], S: [0, 30], W: [-30, 0], E: [30, 0] }[plot.gs]; const s = SK.resolveCircle(this.map, plot.door[0] + o[0], plot.door[1] + o[1], 14); p.hs = null; p.homeAt = null; p.lv = 0; p.x = s.x; p.y = s.y; p.a = Math.atan2(o[1], o[0]); p.input.mx = p.input.my = 0; p.shieldUntil = Date.now() + 1500; },
  homeUp(p) { p.hs = null; const i = p.lv - H.LV, P = H.at(i), s = H.stand(solids(this.map, i), p.x - P.x, p.y - P.y); p.x = P.x + s[0]; p.y = P.y + s[1]; },
  homeStand(i) { for (const p of this.players.values()) if (p.lv === H.LV + i && p.hs) this.homeUp(p); },
  // before anybody moves: true while this player sits or sleeps
  homeTick(p, dt, now) {
    if (!(p.lv >= H.LV)) { if (p.homeAt != null) { const k = p.homeAt; p.homeAt = null; p.hs = null; if (p.x < -20000) { p.lv = H.LV + k; this.homeOut(p); } } return false; }
    const i = p.lv - H.LV, P = H.at(i); if (Math.abs(p.x - P.x) > 300 || Math.abs(p.y - P.y) > 230) { p.lv = 0; p.homeAt = null; p.hs = null; return false; }
    solids(this.map, i); p.input.fire = false; p.shieldUntil = Math.max(p.shieldUntil, now + 200); p.wanted = false;
    if (!p.hs) return false;
    if ((p.input.mx || p.input.my) && now - p.hsAt > 350) { this.homeUp(p); return false; }
    const h = Store.home(plotAt(this.map, i).id), it = h && h.items[p.hs[0]], s = H.seatOf(it, p.hs[1]); if (!s) { this.homeUp(p); return false; }
    p.x = P.x + s.u; p.y = P.y + s.v; p.a = s.a; p.input.mx = p.input.my = 0; if (s.lie && now - p.hsAt > 1500) { p.en = Math.min(100, p.en + 9 * dt); p.hp = Math.min(SK.C.MAX_HP, p.hp + 8 * dt); } return true;
  },
  homeSnap(p) { if (!(p.lv >= H.LV)) return undefined; const s = state(p.lv - H.LV); return [p.lv - H.LV, s.ver, s.tv]; },
};
module.exports = { attach, mixin: (Room) => Object.assign(Room.prototype, methods) };
