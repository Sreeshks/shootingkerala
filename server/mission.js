"use strict";
/* Team Missions (Quick Play): one team of up to 8 travels down Kerala, Kasaragod to
   Thiruvananthapuram, through 20 missions in 5 chapters. Every mission needs the team:
   gather together, hold pressure plates at the same time, split up to collect, carry a heavy
   uruli with enough hands, share a secret code that each player only sees a piece of, keep
   lamps lit all at once, herd cows, drum in sync, pass a torch before it burns out, and ride
   together to the next town. It runs on the Adventure map, so vehicles, chat, weather and
   everything else from Adventure still work. Bots join to help when the team is small. */
const SK = require("../shared/map.js");
const { AdventureRoom } = require("./adventure.js");
const { C } = SK;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// town = index in the north-to-south list; at = a landmark to use instead of the town square
const MISSIONS = [
  // chapter 1: Kasaragod
  { ch: 1, town: 0, kind: "gather", title: "Ottakkettu", ml: "ഒത്തുകൂടൽ", story: "The yatra starts! Everyone meet at the beacon in Kasaragod.", time: 120 },
  { ch: 1, town: 0, kind: "collect", n: 8, r: 700, title: "Thenga Peruka", ml: "തേങ്ങ പെറുക്കൽ", story: "The storm knocked down coconuts. Split up and pick up all 8.", time: 120 },
  { ch: 1, town: 0, kind: "plates", n: 2, hold: 3, spread: 260, title: "Kotta Vathil", ml: "കോട്ടവാതിൽ", story: "The old fort gate opens only when both stones are pressed at the same time. Hold them for 3 seconds.", time: 120 },
  { ch: 1, town: 0, kind: "code", n: 3, title: "Rahasya Kallu", ml: "രഹസ്യക്കല്ല്", story: "Each carved stone shows one digit to whoever stands on it. Share them in chat and enter the code at the beacon.", time: 160 },
  // chapter 2: Kannur
  { ch: 2, town: 1, kind: "carry", need: 2, dist: 900, title: "Uruli Chumakkal", ml: "ഉരുളി ചുമക്കൽ", story: "The temple's big uruli needs at least 2 people to lift. Carry it to the beacon.", time: 150 },
  { ch: 2, town: 1, kind: "lamps", n: 5, burn: 25, title: "Deepam Kolathal", ml: "ദീപം കൊളുത്തൽ", story: "Light all 5 nilavilakkus. Each one burns 25 seconds; they must all be lit at once.", time: 150 },
  { ch: 2, town: 1, kind: "herd", n: 3, title: "Pashukkale Thirichu", ml: "പശുക്കളെ തിരിച്ച്", story: "3 cows broke out! Walk behind them to push them back into the pen.", time: 180 },
  { ch: 2, town: 1, kind: "convoy", to: 2, title: "Kozhikode Yatra", ml: "കോഴിക്കോട് യാത്ര", story: "Ride to Kozhikode together. Take a bus or jeeps: the whole team must arrive at the beacon.", time: 300 },
  // chapter 3: Kozhikode
  { ch: 3, town: 2, kind: "sync", n: 3, times: 3, title: "Chenda Melam", ml: "ചെണ്ടമേളം", story: "Stand at the 3 chendas and beat them at the same moment. 3 perfect beats!", time: 150 },
  { ch: 3, town: 2, kind: "relay", dist: 1600, heat: 10, title: "Theeppandam", ml: "തീപ്പന്തം", story: "Carry the torch to the beacon. It burns your hand after 10 seconds, so pass it to a teammate!", time: 180 },
  { ch: 3, town: 2, kind: "plates", n: 4, hold: 5, spread: 480, title: "Naalu Vathil", ml: "നാലു വാതിൽ", story: "Four stones, far apart. Hold all four for 5 seconds.", time: 150 },
  { ch: 3, town: 2, kind: "collect", n: 14, r: 1000, title: "Chakka Kalam", ml: "ചക്കക്കാലം", story: "Jackfruit season! Find all 14 before the monkeys do.", time: 150 },
  // chapter 4: Thrissur
  { ch: 4, town: 5, kind: "code", n: 5, title: "Pooram Rahasyam", ml: "പൂരം രഹസ്യം", story: "Five stones this time, spread across Thrissur. Talk, or you'll never guess it.", time: 190 },
  { ch: 4, town: 5, kind: "carry", need: 3, dist: 1400, title: "Thidambu Ezhunnallippu", ml: "തിടമ്പ് എഴുന്നള്ളിപ്പ്", story: "The thidambu needs 3 people to carry. Take it to the beacon.", time: 190 },
  { ch: 4, town: 5, kind: "herd", n: 5, title: "Aanayottam", ml: "ആനയോട്ടം", story: "Five cows ran off during the Pooram. Bring them all back into the pen.", time: 210 },
  { ch: 4, town: 5, kind: "lamps", n: 8, burn: 20, title: "Vilakku Maala", ml: "വിളക്ക് മാല", story: "Eight lamps, 20 seconds each. Split up and keep them all burning at once.", time: 180 },
  // chapter 5: Alappuzha to Thiruvananthapuram
  { ch: 5, town: 7, kind: "relay", dist: 2600, heat: 9, title: "Kayal Theeppandam", ml: "കായൽ തീപ്പന്തം", story: "A longer run by the backwaters. The torch burns faster now: 9 seconds each.", time: 210 },
  { ch: 5, town: 7, kind: "sync", n: 4, times: 5, title: "Panchavadyam", ml: "പഞ്ചവാദ്യം", story: "Four drums, five perfect beats together.", time: 180 },
  { ch: 5, town: 7, kind: "convoy", at: "Kovalam Beach", title: "Kovalam Yatra", ml: "കോവളം യാത്ര", story: "The last ride: everyone to Kovalam Beach together.", time: 360 },
  { ch: 5, at: "Padmanabhaswamy Gopuram", kind: "lamps", n: 10, burn: 18, title: "Lakshadeepam", ml: "ലക്ഷദീപം", story: "The grand finale. Light all 10 lamps at the Gopuram, all at once!", time: 200 },
];
const CHAPTERS = ["Kasaragod", "Kannur", "Kozhikode", "Thrissur", "Alappuzha → Thiruvananthapuram"];
const BRIEF_MS = 6000, AFTER_MS = 5000, WRONG_PENALTY = 15000, SYNC_WINDOW = 700;

class MissionRoom extends AdventureRoom {
  constructor(code, opts = {}) {
    super(code, opts);
    this.qkey = "mission";   // its own quick-play queue, never mixed with Adventure rooms
    this.cap = 8; this.noPooram = true;
    this.botTarget = 4;
    this.mStart = Math.max(0, Math.min(4, (opts.chapter | 0) - 1)) * 4;
    // testing aid: MISSION_START=n opens rooms at mission n (0-19)
    if (process.env.MISSION_START) this.mStart = Math.max(0, Math.min(MISSIONS.length - 1, +process.env.MISSION_START | 0));
    this.towns = [...this.map.towns].sort((a, b) => a.y - b.y);
    this.stars = [];
    this.beginMission(this.mStart, true);
  }

  balanceBots() {
    // bots help small teams; a full team of friends needs no helpers
    this.botTarget = Math.max(this.humans, 4);
    super.balanceBots();
  }

  // ---------- where things happen ----------
  landmark(name) { return this.map.landmarks.find((l) => l.name === name); }
  centreOf(def) {
    if (def.at) { const l = this.landmark(def.at); if (l) return [l.x, l.y + (l.r || 0) + 140]; }
    const t = this.towns[Math.min(def.town, this.towns.length - 1)];
    return [t.x, t.y];
  }
  // can you walk from (x0, y0) to (x1, y1) in a straight line?
  lineClear(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 30);
    for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; const r = SK.resolveCircle(this.map, x, y, 22); if (Math.hypot(r.x - x, r.y - y) > 1 || SK.inWater(this.map, x, y)) return false; }
    return true;
  }
  spotNear(x, y, rMin, rMax, tries = 60) {
    let fallback = null;
    for (let k = 0; k < tries; k++) {
      const a = Math.random() * Math.PI * 2, d = rand(rMin, rMax);
      const s = this.okSpot(x + Math.cos(a) * d, y + Math.sin(a) * d);
      if (s && (tries === 1 || this.lineClear(x, y, s[0], s[1]))) return s;
      if (s && !fallback) fallback = s;
    }
    if (fallback) return fallback;
    return this.okSpot(x, y) || [Math.round(x), Math.round(y)];
  }
  spotsAround(x, y, n, rMin, rMax, sep) {
    const out = [];
    for (let k = 0; out.length < n && k < n * 80; k++) {
      const s = this.spotNear(x, y, rMin, rMax, 1);
      if (out.some((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) < sep) || !this.lineClear(x, y, s[0], s[1])) continue;
      out.push(s);
    }
    while (out.length < n) out.push(this.spotNear(x, y, rMin, rMax));
    return out;
  }
  // a beacon about `dist` away that you can walk to in a straight line (no walls, water or hills in between)
  clearDest(P, dist) {
    let best = null;
    for (let k = 0; k < 48; k++) {
      const a = Math.PI / 2 + (k < 12 ? rand(-0.35, 0.35) : rand(-Math.PI, Math.PI));
      const s = this.okSpot(P[0] + Math.cos(a) * dist, P[1] + Math.sin(a) * dist);
      if (!s) continue;
      const L = Math.hypot(s[0] - P[0], s[1] - P[1]), n = Math.ceil(L / 30);
      let ok = true;
      for (let i = 1; i < n && ok; i++) { const x = P[0] + (s[0] - P[0]) * i / n, y = P[1] + (s[1] - P[1]) * i / n; const r = SK.resolveCircle(this.map, x, y, 26); if (Math.hypot(r.x - x, r.y - y) > 1 || SK.inWater(this.map, x, y)) ok = false; }
      if (ok) return s;
      if (!best) best = s;
    }
    return best || this.spotNear(P[0], P[1] + dist, 0, 200);
  }
  members() { return [...this.players.values()].filter((p) => p.alive && !(p.jailUntil > Date.now())); }
  team() { return Math.max(1, this.members().length); }
  carOf(p) { return p.car ? this.cars.find((c) => c.id === p.car) : null; }

  // ---------- mission flow ----------
  beginMission(i, first) {
    const now = Date.now();
    const def = MISSIONS[i];
    const [cx, cy] = this.centreOf(def);
    const P = this.okSpot(cx, cy) || this.spotNear(cx, cy, 40, 260);
    const m = { i, def, kind: def.kind, st: "brief", until: now + BRIEF_MS, P, prog: 0, fails: (this.m && this.m.i === i ? this.m.fails : 0) };
    this.m = m;
    const n = this.team();
    if (def.kind === "collect") m.items = this.spotsAround(P[0], P[1], def.n, 120, def.r, 90).map((s, k) => ({ id: k, x: s[0], y: s[1], got: false }));
    else if (def.kind === "plates") {
      const k = Math.min(def.n, n);
      m.plates = [];
      for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2 + 0.4; m.plates.push(this.spotNear(P[0] + Math.cos(a) * def.spread, P[1] + Math.sin(a) * def.spread, 0, 90)); }
      m.hold = 0;
    } else if (def.kind === "code") {
      m.code = Array.from({ length: def.n }, () => (Math.random() * 10) | 0).join("");
      m.tablets = this.spotsAround(P[0], P[1], def.n, 300, 300 + def.n * 160, 220);
      for (const p of this.players.values()) p.mSeen = new Set();
      m.told = new Set();
    } else if (def.kind === "carry") {
      m.need = Math.min(def.need, n);
      m.obj = { x: P[0], y: P[1] };
      m.dest = this.clearDest(P, def.dist);
    } else if (def.kind === "lamps") {
      // at most two lamps per person, in a ring the team can run round
      const k = Math.min(def.n, n * 2);
      m.lamps = this.spotsAround(P[0], P[1], k, 140, 200 + k * 40, 130).map((s) => ({ x: s[0], y: s[1], lit: 0, warm: 0 }));
    }
    else if (def.kind === "herd") {
      m.pen = { x: P[0] - 110, y: P[1] - 110, w: 220, h: 220 };
      m.cows = this.spotsAround(P[0], P[1], def.n, 420, 760, 160).map((s, k) => ({ id: k, x: s[0], y: s[1], a: Math.random() * 6, penned: false }));
    } else if (def.kind === "sync") {
      const k = Math.min(def.n, n);
      m.drums = [];
      for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2; m.drums.push(this.spotNear(P[0] + Math.cos(a) * 170, P[1] + Math.sin(a) * 170, 0, 50)); }
      m.taps = new Map(); m.done = 0; m.lastSync = 0;
    } else if (def.kind === "relay") {
      m.dest = this.clearDest(P, def.dist);
      m.torch = { x: P[0], y: P[1], holder: null, heat: 0, since: 0, coldUntil: 0 };
      m.tired = new Map();
    } else if (def.kind === "convoy") {
      const d = def.at ? this.landmark(def.at) : this.towns[def.to];
      m.dest = this.okSpot(d.x, d.y + (def.at ? (d.r || 0) + 140 : 0)) || this.spotNear(d.x, d.y, 40, 300);
    }
    // a new chapter (or a fresh start): the team bus drops everyone at the beacon
    if (first || def.ch !== (MISSIONS[i - 1] || {}).ch || def.kind !== "convoy") {
      const far = first || def.ch !== (MISSIONS[i - 1] || {}).ch ? 0 : 2600;
      for (const p of this.players.values()) if (Math.hypot(p.x - P[0], p.y - P[1]) > far) this.dropNear(p, P);
    }
    if (!first) this.emit({ type: "m_brief", i, title: def.title, ml: def.ml, story: def.story, ch: def.ch });
  }

  dropNear(p, P) {
    if (p.car) this.toggleCar(p);
    const s = this.spotNear(P[0], P[1], 90, 240, 30);
    p.x = s[0]; p.y = s[1];
  }

  succeed(now) {
    const m = this.m, def = m.def;
    const left = Math.max(0, m.until - now) / (def.time * 1000);
    const stars = left >= 0.5 ? 3 : left >= 0.2 ? 2 : 1;
    this.stars[m.i] = Math.max(this.stars[m.i] || 0, stars);
    const coins = 15 + def.ch * 5 + stars * 5;
    for (const p of this.players.values()) { p.coins += coins; p.points += coins * 10; }
    m.st = "done"; m.until = now + AFTER_MS;
    const chapterDone = !MISSIONS[m.i + 1] || MISSIONS[m.i + 1].ch !== def.ch;
    this.emit({ type: "m_done", i: m.i, title: def.title, stars, coins, chapter: chapterDone ? def.ch : 0, last: !MISSIONS[m.i + 1] });
  }

  fail(now, why) {
    const m = this.m;
    m.st = "fail"; m.until = now + AFTER_MS; m.fails++;
    this.emit({ type: "m_fail", i: m.i, title: m.def.title, why });
  }

  // ---------- each kind of mission ----------
  onFoot(p) { return !p.car; }
  near(p, x, y, r) { return Math.hypot(p.x - x, p.y - y) <= r; }

  updateMission(dt, now) {
    const m = this.m;
    if (!m) return;
    if (m.st === "brief") { if (now >= m.until) { m.st = "active"; m.until = now + m.def.time * 1000; this.emit({ type: "m_go", i: m.i }); } return; }
    if (m.st === "done") {
      if (now < m.until) return;
      if (!MISSIONS[m.i + 1]) { this.finale(); return; }
      this.beginMission(m.i + 1, false); return;
    }
    if (m.st === "fail") { if (now >= m.until) this.beginMission(m.i, false); return; }
    if (now >= m.until) return this.fail(now, "time");
    const team = this.members();
    const humans = team.filter((p) => !p.bot);
    const def = m.def;
    switch (m.kind) {
      case "gather": {
        const inside = team.filter((p) => this.near(p, m.P[0], m.P[1], 170)).length;
        m.prog = inside / team.length;
        if (inside === team.length) this.succeed(now);
        break;
      }
      case "collect": {
        for (const it of m.items) if (!it.got) for (const p of team) if (this.near(p, it.x, it.y, 60)) { it.got = true; this.emit({ type: "m_pick", id: p.id, x: it.x, y: it.y }); break; }
        const got = m.items.filter((it) => it.got).length;
        m.prog = got / m.items.length;
        if (got === m.items.length) this.succeed(now);
        break;
      }
      case "plates": {
        const on = m.plates.map(([x, y]) => team.some((p) => this.onFoot(p) && this.near(p, x, y, 55)));
        m.on = on;
        if (on.every(Boolean)) m.hold += dt; else m.hold = 0;
        m.prog = m.hold / def.hold;
        if (m.hold >= def.hold) this.succeed(now);
        break;
      }
      case "code": {
        m.tablets.forEach(([x, y], k) => {
          for (const p of team) if (this.onFoot(p) && this.near(p, x, y, 70) && !(p.mSeen ||= new Set()).has(k)) {
            p.mSeen.add(k);
            // a bot reads its stone out in chat, so the team can piece the code together
            if (p.bot && !m.told.has(k)) { m.told.add(k); this.botSay(p, `കല്ല് #${k + 1}: ${m.code[k]} 👀`); }
          }
        });
        const seen = new Set(); for (const p of team) for (const k of p.mSeen || []) seen.add(k);
        m.prog = seen.size / m.tablets.length;
        break;
      }
      case "carry": {
        const carriers = team.filter((p) => this.onFoot(p) && this.near(p, m.obj.x, m.obj.y, 130));
        m.carriers = carriers.length;
        if (carriers.length >= m.need) {
          const dx = m.dest[0] - m.obj.x, dy = m.dest[1] - m.obj.y, d = Math.hypot(dx, dy);
          const sp = Math.min(240, 110 + 35 * (carriers.length - m.need));
          const step = Math.min(d, sp * dt);
          m.obj.x += (dx / (d || 1)) * step; m.obj.y += (dy / (d || 1)) * step;
          if (d < 50) { this.succeed(now); break; }
        }
        const total = Math.hypot(m.dest[0] - m.P[0], m.dest[1] - m.P[1]) || 1;
        m.prog = 1 - Math.hypot(m.dest[0] - m.obj.x, m.dest[1] - m.obj.y) / total;
        break;
      }
      case "lamps": {
        for (const L of m.lamps) {
          const by = team.some((p) => this.onFoot(p) && this.near(p, L.x, L.y, 60));
          if (by && L.lit - now < def.burn * 600) { L.warm += dt; if (L.warm >= 0.8) { L.lit = now + def.burn * 1000; L.warm = 0; this.emit({ type: "m_lamp", x: L.x, y: L.y }); } }
          else if (!by) L.warm = 0;
        }
        const lit = m.lamps.filter((L) => L.lit > now).length;
        m.prog = lit / m.lamps.length;
        if (lit === m.lamps.length) this.succeed(now);
        break;
      }
      case "herd": {
        const pen = m.pen;
        for (const cow of m.cows) {
          if (cow.penned) continue;
          let fx = 0, fy = 0, scared = false;
          for (const p of team) { const dx = cow.x - p.x, dy = cow.y - p.y, d = Math.hypot(dx, dy); if (d < 180 && d > 1) { fx += dx / d * (180 - d); fy += dy / d * (180 - d); scared = true; } }
          let mx, my, sp;
          if (scared) { const l = Math.hypot(fx, fy) || 1; mx = fx / l; my = fy / l; sp = 205; }
          else { cow.a += rand(-0.6, 0.6) * dt; mx = Math.cos(cow.a); my = Math.sin(cow.a); sp = 25; }
          const pos = SK.resolveCircle(this.map, cow.x + mx * sp * dt, cow.y + my * sp * dt, 24);
          if (!SK.inWater(this.map, pos.x, pos.y)) { cow.x = pos.x; cow.y = pos.y; }
          if (scared) cow.a = Math.atan2(my, mx);
          if (cow.x > pen.x + 20 && cow.x < pen.x + pen.w - 20 && cow.y > pen.y + 20 && cow.y < pen.y + pen.h - 20) { cow.penned = true; this.emit({ type: "m_cow", x: Math.round(cow.x), y: Math.round(cow.y) }); }
        }
        const done = m.cows.filter((c) => c.penned).length;
        m.prog = done / m.cows.length;
        if (done === m.cows.length) this.succeed(now);
        break;
      }
      case "sync": {
        m.at = m.drums.map(([x, y]) => team.find((p) => this.onFoot(p) && this.near(p, x, y, 60)) || null);
        // bots at a drum answer a human's beat a moment later
        const human = [...m.taps.entries()].find(([id, t]) => { const p = this.players.get(id); return p && !p.bot && now - t < 300; });
        if (human) for (const p of m.at) if (p && p.bot && !(m.taps.get(p.id) > human[1] - 50)) m.taps.set(p.id, human[1] + rand(120, 420));
        if (m.at.every(Boolean) && now - m.lastSync > 1200) {
          const ts = m.at.map((p) => m.taps.get(p.id) || 0);
          const lo = Math.min(...ts), hi = Math.max(...ts);
          if (lo > 0 && hi <= now && hi - lo <= SYNC_WINDOW && now - hi < 900) {
            m.done++; m.lastSync = now; m.taps.clear();
            this.emit({ type: "m_sync", n: m.done, of: def.times, x: m.P[0], y: m.P[1] });
            if (m.done >= def.times) { this.succeed(now); break; }
          }
        }
        m.prog = m.done / def.times;
        break;
      }
      case "relay": {
        const T = m.torch, solo = team.length < 2;
        if (T.holder) {
          const h = this.players.get(T.holder);
          if (!h || !h.alive) { T.holder = null; }
          else {
            T.x = h.x; T.y = h.y; T.heat += dt;
            if (this.near(h, m.dest[0], m.dest[1], 80)) { this.succeed(now); break; }
            if (T.heat >= def.heat && !solo) {
              T.holder = null; T.coldUntil = now + 3000; m.tired.set(h.id, now + 6000);
              this.emit({ type: "m_burn", id: h.id, x: Math.round(T.x), y: Math.round(T.y) });
            } else if (now - T.since > 1000) {
              // hand it to a fresh teammate who is close
              const to = team.find((q) => q.id !== h.id && this.onFoot(q) && this.near(q, h.x, h.y, 60) && !(m.tired.get(q.id) > now));
              if (to) { m.tired.set(h.id, now + 4000); T.holder = to.id; T.heat = 0; T.since = now; this.emit({ type: "m_pass", from: h.id, to: to.id }); }
            }
          }
        } else if (now >= T.coldUntil) {
          const p = team.find((q) => this.onFoot(q) && this.near(q, T.x, T.y, 55) && (solo || !(m.tired.get(q.id) > now)));
          if (p) { T.holder = p.id; T.heat = 0; T.since = now; }
        }
        const total = Math.hypot(m.dest[0] - m.P[0], m.dest[1] - m.P[1]) || 1;
        m.prog = Math.max(0, 1 - Math.hypot(m.dest[0] - T.x, m.dest[1] - T.y) / total);
        break;
      }
      case "convoy": {
        const there = humans.filter((p) => this.near(p, m.dest[0], m.dest[1], 300)).length;
        m.prog = humans.length ? there / humans.length : 0;
        // bots can't drive: they catch up once the first person arrives
        if (there) for (const b of team) if (b.bot && !this.near(b, m.dest[0], m.dest[1], 300)) this.dropNear(b, m.dest);
        if (humans.length && there === humans.length) this.succeed(now);
        break;
      }
    }
  }

  finale() {
    const total = this.stars.reduce((a, s) => a + (s || 0), 0);
    this.emit({ type: "m_final", stars: total, of: MISSIONS.length * 3 });
    for (const p of this.players.values()) { p.coins += 150; p.points += 1500; }
    this.m = null;
    this.endMatch();
  }

  // a player types the code at the beacon
  missionInput(id, inp) {
    const p = this.players.get(id), m = this.m;
    if (!p || !m || m.st !== "active" || !inp || typeof inp !== "object") return;
    const now = Date.now();
    if (m.kind === "code" && typeof inp.code === "string") {
      if (!this.near(p, m.P[0], m.P[1], 130)) return;
      const guess = inp.code.replace(/\D/g, "").slice(0, 8);
      if (guess === m.code) this.succeed(now);
      else { m.until -= WRONG_PENALTY; this.emit({ type: "m_wrong", id: p.id, name: p.name }); }
    } else if (m.kind === "sync" && inp.tap) m.taps.set(p.id, now);
  }

  botSay(p, text) { if (this.sendTo) this.chat(p.id, text, (to, msg) => this.sendTo(to, "chat", msg), true); }

  // no stray dogs and no tiredness on a mission: the team should be busy with the job, not chaya
  spawnCritters() { this.critters = []; }
  updateCritters() {}

  // ---------- room hooks ----------
  startMatch() {
    super.startMatch();
    this.stars = [];
    if (this.towns) this.beginMission(this.mStart || 0, true);
  }

  spawn(p, initial) {
    super.spawn(p, initial);
    if (this.m) { const s = this.spotNear(this.m.P[0], this.m.P[1], 90, 240, 30); p.x = s[0]; p.y = s[1]; }
  }

  // teammates can't hurt each other
  damage(victim, b, now) {
    const sh = this.players.get(b.owner);
    if (sh && sh !== victim) return;
    super.damage(victim, b, now);
  }

  tick(dt) {
    super.tick(dt);
    for (const p of this.players.values()) p.en = 100;
    if (this.phase === "playing") this.updateMission(dt, Date.now());
  }

  // bots pitch in with whatever the mission needs
  think(p, dt) {
    const m = this.m;
    if (!m || m.st !== "active") {
      if (m && Math.hypot(p.x - m.P[0], p.y - m.P[1]) > 400) return this.walkTo(p, m.P[0], m.P[1], dt);
      p.input.mx = p.input.my = 0; return;
    }
    const bots = this.members().filter((q) => q.bot), k = bots.indexOf(p);
    const stay = () => { p.input.mx = 0; p.input.my = 0; };
    const goTo = (x, y, r = 30) => (Math.hypot(x - p.x, y - p.y) < r ? stay() : this.walkTo(p, x, y, dt));
    const now = Date.now();
    switch (m.kind) {
      case "gather": return goTo(m.P[0] + (k - 1) * 40, m.P[1] + 30, 40);
      case "convoy": return stay();
      case "collect": {
        const left = m.items.filter((it) => !it.got);
        if (!left.length) return stay();
        const it = left.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[Math.min(k % 2, left.length - 1)];
        return goTo(it.x, it.y, 10);
      }
      case "plates": {
        // humans take the plates nearest them; bots fill the rest
        const free = m.plates.filter(([x, y]) => !this.members().some((q) => !q.bot && this.near(q, x, y, 60)));
        const pl = free[k % Math.max(1, free.length)];
        return pl ? goTo(pl[0], pl[1], 18) : stay();
      }
      case "code": {
        const t = m.tablets[k % m.tablets.length];
        if (p.mSeen && p.mSeen.has(k % m.tablets.length)) { const n = m.tablets.findIndex((_, j) => !this.members().some((q) => q.mSeen && q.mSeen.has(j))); if (n >= 0) return goTo(m.tablets[n][0], m.tablets[n][1], 20); return goTo(m.P[0] + 60, m.P[1] + 60 * k, 40); }
        return goTo(t[0], t[1], 20);
      }
      case "carry": { const a = (k / Math.max(1, bots.length)) * Math.PI * 2; return goTo(m.obj.x + Math.cos(a) * 55, m.obj.y + Math.sin(a) * 55, 20); }
      case "lamps": {
        // each bot looks after its own lamps, lowest flame first
        const mine = m.lamps.filter((L, j) => j % Math.max(1, bots.length) === k);
        const L = (mine.length ? mine : m.lamps).slice().sort((a, b) => a.lit - b.lit)[0];
        return goTo(L.x, L.y, 20);
      }
      case "herd": {
        const cows = m.cows.filter((c) => !c.penned);
        if (!cows.length) return stay();
        const c = cows[k % cows.length];
        const px = m.pen.x + m.pen.w / 2, py = m.pen.y + m.pen.h / 2, dx = c.x - px, dy = c.y - py, d = Math.hypot(dx, dy) || 1;
        return goTo(c.x + (dx / d) * 120, c.y + (dy / d) * 120, 15);
      }
      case "sync": {
        const free = m.drums.filter(([x, y]) => !this.members().some((q) => !q.bot && this.near(q, x, y, 60)));
        const d = free[k % Math.max(1, free.length)];
        return d ? goTo(d[0], d[1], 15) : stay();
      }
      case "relay": {
        const T = m.torch;
        if (T.holder === p.id) return goTo(m.dest[0], m.dest[1], 10);
        if (!T.holder && now >= T.coldUntil && !(m.tired.get(p.id) > now)) return goTo(T.x, T.y, 10);
        // wait further along the route for a hand-off
        const f = Math.min(0.95, (m.prog || 0) + 0.12 + 0.18 * k);
        return goTo(m.P[0] + (m.dest[0] - m.P[0]) * f, m.P[1] + (m.dest[1] - m.P[1]) * f, 25);
      }
    }
    return stay();
  }

  // ---------- network ----------
  snapshot() {
    const snap = super.snapshot();
    const m = this.m, now = Date.now();
    if (m) {
      const def = m.def;
      const o = { i: m.i, n: MISSIONS.length, ch: def.ch, chn: CHAPTERS[def.ch - 1], t: def.title, ml: def.ml, k: m.kind, st: m.st, left: Math.max(0, m.until - now), story: def.story, P: m.P, pr: +(m.prog || 0).toFixed(3), stars: this.stars, fails: m.fails };
      if (m.kind === "collect") o.items = m.items.filter((it) => !it.got).map((it) => [it.id, it.x, it.y]);
      if (m.kind === "plates") { o.plates = m.plates; o.on = (m.on || []).map((b) => (b ? 1 : 0)); o.hold = +m.hold.toFixed(2); o.need = def.hold; }
      if (m.kind === "code") { o.tabs = m.tablets; o.len = m.code.length; }
      if (m.kind === "carry") { o.obj = [Math.round(m.obj.x), Math.round(m.obj.y)]; o.dest = m.dest; o.cr = m.carriers || 0; o.need = m.need; }
      if (m.kind === "lamps") o.lamps = m.lamps.map((L) => [L.x, L.y, Math.max(0, L.lit - now)]);
      if (m.kind === "herd") { o.pen = m.pen; o.cows = m.cows.map((c) => [c.id, Math.round(c.x), Math.round(c.y), +c.a.toFixed(2), c.penned ? 1 : 0]); }
      if (m.kind === "sync") { o.drums = m.drums; o.at = (m.at || []).map((p) => (p ? 1 : 0)); o.done = m.done; o.times = def.times; }
      if (m.kind === "relay") { o.torch = [Math.round(m.torch.x), Math.round(m.torch.y), m.torch.holder || 0, +m.torch.heat.toFixed(1), def.heat, m.torch.coldUntil > now ? 1 : 0]; o.dest = m.dest; }
      if (m.kind === "convoy") o.dest = m.dest;
      snap.mission = o;
    }
    return snap;
  }

  // each player only sees the digits on the stones they stood on
  filterFor(snap, viewerId) {
    const out = super.filterFor(snap, viewerId);
    const v = this.players.get(viewerId), m = this.m;
    if (out.mission && m && m.kind === "code" && v) out.mission = { ...out.mission, seen: [...(v.mSeen || [])].map((k) => [k, m.code[k]]) };
    return out;
  }
}

module.exports = { MissionRoom, MISSIONS };
