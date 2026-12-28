"use strict";
/* Adventure mode: explore the whole of Kerala. No guns: walk the hills, collect coins and fruit,
   discover famous places, and take jobs in the towns (draw water, deliver tea, pluck coconuts,
   fish, pluck tea) for money. Walking and working use energy; tea and food in the town shops
   bring it back. 20-minute sessions; most points tops the LED boards. */
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { C } = SK;

const ADV = {
  MATCH_MS: 20 * 60 * 1000,
  CAP: { coin: 2000, manga: 420, chakka: 240, thenga: 540 },
  EN_WALK: 0.22,    // energy per second walking
  EN_WORK: 1.4,     // energy per second working
  STATION_R: 85,    // how close to stand to take a job or use a shop
  STORE_R: 150,
  ITEMS: {
    coin: { coins: 5, heal: 0 },
    manga: { coins: 2, heal: 25 },
    chakka: { coins: 5, heal: 40 },
    thenga: { coins: 3, heal: 15 },
  },
  TREE_FOR: { manga: "mango", chakka: "jack", thenga: "coconut" },
  DISCOVER_COINS: 20,
  VIEW: 1700,
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const CHAT_R = 1300;
const BOT_LINES = {
  hi: ["ഹായ്! 👋", "നമസ്കാരം 🙏", "ഹലോ, എന്താ വിശേഷം?", "ആഹാ, ആരാ ഇത്! 😄"],
  chaya: ["ചായ ഞാൻ വാങ്ങിത്തരാം ☕", "ഒരു കട്ടൻ ആയാലോ? ☕", "ചായക്കട അടുത്ത് തന്നെ ഉണ്ട്"],
  where: ["Munnar-ലേക്ക് പോവാ 🏔️", "കടയിലേക്ക്, പഴംപൊരി വാങ്ങാൻ 😋", "ബീച്ചിലേക്ക് 🌊", "എങ്ങോട്ടുമില്ല, ചുമ്മാ കറങ്ങുന്നു"],
  thanks: ["സാരമില്ല 😊", "ഓ, അതൊന്നും വേണ്ട 🙏"],
  bye: ["ശരി, പിന്നെ കാണാം 👋", "പോയിട്ട് വാ!"],
  any: ["ഹഹ 😂", "സത്യം 👍", "ശരിയാ", "അത് കൊള്ളാല്ലോ!", "പോടാ 😄", "എനിക്കറിയില്ല 🤷", "വാ, ഒരുമിച്ച് പോകാം 🚗"],
};
function botReply(text) {
  const t = text.toLowerCase();
  const k = /\b(hi|hello|hai|hey|namaskaram)\b|ഹായ്|ഹലോ|നമസ്/.test(t) ? "hi" : /chaya|chai|tea|ചായ/.test(t) ? "chaya"
    : /evide|where|എവിടെ|എങ്ങോട്ട്/.test(t) ? "where" : /thanks|thank|nanni|നന്ദി/.test(t) ? "thanks" : /bye|poyi|പോട്ടെ|കാണാം/.test(t) ? "bye" : "any";
  const L = BOT_LINES[k];
  return L[(Math.random() * L.length) | 0];
}

class AdventureRoom extends Room {
  constructor(code, opts) {
    super(code, { ...opts, mapId: "keralam" });
    this.mode = "adventure";
    this.cap = 50;
    this.botTarget = 3;
    this.weather = "clear";
    this.weatherAt = 0; this.dayCount = 0;
    this.tod = process.env.ADV_TOD ? +process.env.ADV_TOD : 0.28; // 0..1 time of day (0.25 morning, 0.75 sunset, 0.95..0.15 night); ADV_TOD for testing
    // three Kerala Express trains run the coastal line, stopping at every station
    const rwN = (this.map.railway || []).length;
    this.trains = [0.05, 0.3, 0.55, 0.8].map((f, k) => ({ u: f * Math.max(0, rwN - 1), dir: k % 2 ? -1 : 1, waitUntil: 0, x: 0, y: 0, h: Math.PI / 2, lastStop: -1 }));
    this.train = this.trains[0];
    this.stationU = (this.map.stations || []).map((st) => {
      let best = 0, bd = Infinity;
      (this.map.railway || []).forEach(([x, y], i) => { const d = Math.hypot(x - st.x, y - st.y); if (d < bd) { bd = d; best = i; } });
      return best;
    });
    this.portalReady = new Map();
    this.savedAdventurers = new Map();
    this.critters = [];
    this.parkCars();
    this.spawnCritters();
  }

  spawnCritters() {
    this.critters = [];
    for (const tw of this.map.towns || []) {
      for (let i = 0; i < 3; i++) {
        const x = tw.x + rand(-260, 260), y = tw.y + rand(-260, 260);
        this.critters.push({ id: this.nextId++, kind: "dog", x, y, hx: x, hy: y, a: rand(0, Math.PI * 2), scaredUntil: 0, biteAt: 0 });
      }
      const cx = tw.x + rand(-180, 180), cy = tw.y + rand(-180, 180);
      this.critters.push({ id: this.nextId++, kind: "cow", x: cx, y: cy, hx: cx, hy: cy, a: rand(0, Math.PI * 2), scaredUntil: 0 });
    }
    const pts = this.map.paths ? this.map.paths[0].pts : [];
    for (let i = 15; i < pts.length; i += Math.max(20, Math.floor(pts.length / 18))) {
      const [x, y] = pts[i];
      this.critters.push({ id: this.nextId++, kind: i % 2 ? "cow" : "dog", x: x + rand(-40, 40), y, hx: x, hy: y, a: rand(0, Math.PI * 2), scaredUntil: 0, biteAt: 0 });
    }
  }

  // vehicles parked by the highway, boats along the coast & lakes, planes & helicopters at airports
  parkCars() {
    this.cars = [];
    const kinds = ["auto", "car", "jeep", "bike", "scooty", "auto", "car", "bus"];
    for (const [x, y, h, veh] of (this.map.welcome && this.map.welcome.park) || []) this.cars.push({ id: this.nextId++, veh, x, y, h, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [], welcome: true });
    const pts = this.map.paths ? this.map.paths[0].pts : this.map.spawns;
    for (let i = 4; i < pts.length - 2; i += Math.max(1, Math.floor(pts.length / 100))) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const h = Math.atan2(y1 - y0, x1 - x0), side = i % 2 ? 1 : -1;
      const x = x0 - Math.sin(h) * 92 * side, y = y0 + Math.cos(h) * 92 * side;
      if (SK.inWater(this.map, x, y)) continue;
      this.cars.push({ id: this.nextId++, veh: kinds[this.cars.length % kinds.length], x, y, h, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
    }
    // speedboats moored along the Arabian Sea coast and backwater lakes
    if (this.map.coastX) {
      for (let y = 2400; y < this.map.world.h - 1500; y += 7500) {
        const x = this.map.coastX(y) - 55;
        this.cars.push({ id: this.nextId++, veh: "boat", x, y, h: Math.PI / 2, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
      }
    }
    for (const z of this.map.zones || []) {
      if (z.type !== "water" || z.shape === "poly") continue;
      const bx = z.shape === "ellipse" ? z.cx : z.x + z.w / 2;
      const by = z.shape === "ellipse" ? z.cy : z.y + z.h / 2;
      this.cars.push({ id: this.nextId++, veh: by > this.map.world.h * 0.55 ? "houseboat" : "boat", x: bx, y: by, h: 0, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
    }
    // aeroplanes on the runways and helicopters on the helipads of Kerala's 4 airports
    for (const ap of this.map.airports || []) {
      this.cars.push({ id: this.nextId++, veh: "plane", x: ap.x, y: ap.y - 720, h: Math.PI / 2, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
      this.cars.push({ id: this.nextId++, veh: "plane", x: ap.x, y: ap.y + 720, h: -Math.PI / 2, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
      this.cars.push({ id: this.nextId++, veh: "heli", x: ap.helipad.x, y: ap.helipad.y, h: Math.PI, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
    }
    // extra helicopters near scenic landmarks (Bekal & Munnar)
    for (const id of ["bekal", "munnar"]) {
      const lm = (this.map.landmarks || []).find((l) => l.id === id);
      if (lm) this.cars.push({ id: this.nextId++, veh: "heli", x: lm.x + 180, y: lm.y, h: 0, vx: 0, vy: 0, s: 0, alt: 0, driver: null, pax: [] });
    }
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (p && p.car) this.toggleCar(p);
    super.removePlayer(id);
  }

  seatsOf(c) { return (SK.VEHICLES[c.veh] || {}).seats || 1; }

  // one driver, the rest ride along; when the driver gets out a passenger takes the wheel
  toggleCar(p) {
    if (p.car) {
      const c = this.cars.find((q) => q.id === p.car);
      p.car = null;
      if (c) {
        let seat = 0;
        if (c.driver === p.id) { c.driver = c.pax.length ? c.pax.shift() : null; c.csAt = 0; c.rs = (c.rs || 0) + 1; if (!c.driver) { c.s = c.vx = c.vy = 0; c.alt = 0; } }
        else { seat = c.pax.indexOf(p.id) + 1; c.pax = c.pax.filter((x) => x !== p.id); }
        const side = seat % 2 ? 1 : -1, back = -seat * 12;
        const pos = SK.resolveCircle(this.map, c.x + Math.cos(c.h) * back - Math.sin(c.h) * 55 * side, c.y + Math.sin(c.h) * back + Math.cos(c.h) * 55 * side, C.PLAYER_R);
        p.x = pos.x; p.y = pos.y;
      }
      this.emit({ type: "car_out", id: p.id });
      return;
    }
    let best = null, bd = 90;
    for (const c of this.cars) { if ((c.driver ? 1 : 0) + c.pax.length >= this.seatsOf(c)) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    if (!best) return;
    p.car = best.id;
    if (!best.driver) { best.driver = p.id; best.csAt = 0; } else best.pax.push(p.id);
    this.emit({ type: "car_in", id: p.id, veh: best.veh, driver: best.driver === p.id ? 1 : 0 });
  }

  // the driver's own screen moves the car/boat/aircraft; accept it if the move is physically possible
  acceptCarState(p, c, [x, y, h, s, alt = 0], now) {
    const v = SK.VEHICLES[c.veh] || SK.VEHICLES.auto;
    const since = Math.min(1, (now - (c.csAt || now - 100)) / 1000);
    const from = c.csAt ? [c.ax, c.ay] : [c.x, c.y];
    const room = v.max * 1.5 * Math.max(since, 0.08) + 180;
    const inside = x > 0 && y > 0 && x < this.map.world.w && y < this.map.world.h;
    const airborne = v.air && alt > 80;
    const pos = inside && (airborne ? { x: SK.clamp(x, v.r, this.map.world.w - v.r), y: SK.clamp(y, v.r, this.map.world.h - v.r) } : SK.resolveCircle(this.map, x, y, v.r));
    const ok = inside && Math.hypot(x - from[0], y - from[1]) <= room && Math.abs(s) <= v.max * 1.1 && Math.hypot(pos.x - x, pos.y - y) < v.r * 0.6;
    if (!ok) {
      // impossible jump: keep the server's car and tell the driver to resync
      c.rs = (c.rs || 0) + 1; c.csAt = now; c.ax = c.x; c.ay = c.y;
      return;
    }
    c.x = pos.x; c.y = pos.y; c.h = h; c.s = s; c.alt = v.air ? Math.max(0, Math.min(1000, Number(alt) || 0)) : 0;
    c.vx = Math.cos(h) * s; c.vy = Math.sin(h) * s;
    c.csAt = now; c.ax = c.x; c.ay = c.y;
  }

  // E: do jail work if jailed, ignore if under arrest, else get out of a car, else portal/job/car
  useE(p) {
    if (p.arrested) return;
    if (p.onTrain != null) { this.trainLeave(p.id); return; }
    if (p.jailUntil > Date.now()) { this.jailAction(p.id, "work"); return; }
    if (p.car) return this.toggleCar(p);
    if (this.portalAt(p)) return; // handled by portal_join on client
    const st = this.stationNear(p);
    if (st) return this.takeJob(p, st);
    this.toggleCar(p);
  }

  stationNear(p) {
    let best = null, bd = ADV.STATION_R;
    for (const j of this.map.jobs || []) { const d = Math.hypot(j.x - p.x, j.y - p.y); if (d < bd) { bd = d; best = j; } }
    return best;
  }

  // ---------- jobs ----------
  okSpot(x, y) {
    const r = SK.resolveCircle(this.map, x, y, C.PLAYER_R);
    return Math.hypot(r.x - x, r.y - y) < 2 && !SK.inWater(this.map, x, y) ? [Math.round(x), Math.round(y)] : null;
  }

  takeJob(p, st) {
    if (p.job) { this.emit({ type: "job_busy", id: p.id }); return; }
    if (p.en < 8) { this.emit({ type: "job_tired", id: p.id }); return; }
    const J = SK.JOBS[st.kind], town = this.map.towns[st.town];
    const steps = [];
    const S = (x, y, work, label, r = 55) => steps.push({ x: Math.round(x), y: Math.round(y), work, label, r });
    if (st.kind === "kinar") {
      const h = pick(town.houses);
      S(st.x, st.y, 3, "Draw water from the well");
      S(h[0], h[1], 1, "Carry the water to the marked house");
    } else if (st.kind === "chaya") {
      const far = this.map.spawns.filter(([x, y]) => { const d = Math.hypot(x - st.x, y - st.y); return d > 450 && d < 1100; });
      const [cx, cy] = far.length ? pick(far) : pick(town.houses);
      S(st.x, st.y, 2, "Pour the chaya");
      S(cx, cy, 0, "Take the chaya to the customer, quick!", 60);
    } else if (st.kind === "thenga") {
      const near = this.map.trees.filter((t) => t.kind === "coconut").map((t) => [Math.hypot(t.x - st.x, t.y - st.y), t]).filter(([d]) => d < 1600).sort((a, b) => a[0] - b[0]).slice(0, 9).map(([, t]) => t);
      near.sort(() => Math.random() - 0.5);
      let n = 0;
      for (const t of near) {
        if (n >= 3) break;
        const a = Math.atan2(st.y - t.y, st.x - t.x);
        const spot = this.okSpot(t.x + Math.cos(a) * (t.r + 30), t.y + Math.sin(a) * (t.r + 30));
        if (spot) { n++; S(spot[0], spot[1], 2.5, `Pluck coconuts (${n}/3)`, 45); }
      }
      S(st.x, st.y, 1, "Bring the coconuts back to sell");
    } else if (st.kind === "meen") {
      S(town.shore[0], town.shore[1], 5, "Fish at the beach", 70);
      S(st.x, st.y, 1, "Sell the fish in town");
    } else if (st.kind === "tea") {
      const z = st.zone;
      for (let n = 1, tries = 0; n <= 3 && tries < 80; tries++) {
        const spot = this.okSpot(z.x + 40 + Math.random() * (z.w - 80), z.y + 40 + Math.random() * (z.h - 80));
        if (spot) { S(spot[0], spot[1], 2.5, `Pluck tea leaves (${n}/3)`, 45); n++; }
      }
      S(st.x, st.y, 1, "Take the leaves to the factory");
    }
    p.job = { kind: st.kind, station: st.id, steps, i: 0, prog: 0, ends: J.time ? Date.now() + J.time * 1000 : 0 };
    this.emit({ type: "job_take", id: p.id, kind: st.kind });
  }

  quitJob(p) {
    if (!p.job) return;
    p.job = null;
    this.emit({ type: "job_quit", id: p.id });
  }

  updateJob(p, dt, now) {
    const job = p.job;
    if (job.ends && now > job.ends) { p.job = null; this.emit({ type: "job_fail", id: p.id, kind: job.kind }); return; }
    if (p.car) return;
    const st = job.steps[job.i];
    if (Math.hypot(st.x - p.x, st.y - p.y) > st.r) return;
    if (st.work) {
      if (p.moving || p.en <= 0) return;
      job.prog += dt;
      p.en = Math.max(0, p.en - ADV.EN_WORK * dt);
      if (job.prog < st.work) return;
    }
    job.i++; job.prog = 0;
    if (job.i < job.steps.length) { this.emit({ type: "job_step", id: p.id, i: job.i }); return; }
    const J = SK.JOBS[job.kind];
    let pay = J.pay;
    if (job.ends && job.ends - now > 25000) pay += 10; // quick delivery tip
    p.coins += pay; p.points += pay * 10; p.jobsDone = (p.jobsDone || 0) + 1;
    p.job = null;
    this.emit({ type: "job_done", id: p.id, kind: job.kind, pay, x: Math.round(p.x), y: Math.round(p.y) });
  }

  // food and drinks: the client pays from the wallet; the server checks you're at a shop
  buy(id, itemId) {
    const p = this.players.get(id);
    const item = SK.FOODS.find((f) => f.id === itemId);
    if (!p || !item || this.phase === "results") return { ok: false };
    const at = (this.map.stores || []).some((s) => item.at.includes(s.kind) && Math.hypot(s.x - p.x, s.y - p.y) < ADV.STORE_R);
    if (!at) return { ok: false, why: "far" };
    p.en = Math.min(100, p.en + item.en);
    this.emit({ type: "ate", id: p.id, item: item.id });
    return { ok: true, en: Math.round(p.en) };
  }

  // broke at a chayakkada? wash dishes to earn ₹15
  washDishes(id) {
    const p = this.players.get(id);
    const now = Date.now();
    if (!p || this.phase === "results" || p.jailUntil > now) return { ok: false };
    const at = (this.map.stores || []).some((s) => s.kind === "chaya" && Math.hypot(s.x - p.x, s.y - p.y) < ADV.STORE_R);
    if (!at) return { ok: false, why: "far" };
    if (now - (p.washAt || 0) < 2500) return { ok: false, why: "wait" };
    p.washAt = now;
    p.coins += 15; p.points += 30;
    this.emit({ type: "dishes", id: p.id, coins: 15 });
    return { ok: true, coins: 15 };
  }

  // book a flight ticket inside an airport terminal to travel to another Kerala airport
  flyTo(id, airportId) {
    const p = this.players.get(id);
    const now = Date.now();
    if (!p || this.phase === "results" || p.jailUntil > now || p.arrested) return { ok: false };
    const at = (this.map.stores || []).some((s) => s.kind === "airport" && Math.hypot(s.x - p.x, s.y - p.y) < ADV.STORE_R + 60);
    if (!at) return { ok: false, why: "far" };
    const ap = (this.map.airports || []).find((a) => a.id === airportId);
    if (!ap) return { ok: false, why: "bad" };
    if (p.car) this.toggleCar(p);
    p.x = ap.x + 225; p.y = ap.y; p.a = Math.PI;
    this.unlockAch(p, "first_flight", "✈️ Sky Traveller", "Flew across Kerala Airlines!");
    this.emit({ type: "flew", id: p.id, name: ap.name, code: ap.code, ml: ap.ml });
    return { ok: true, name: ap.name, code: ap.code };
  }

  speedFor(p) { return SK.tiredSpeed(p.en); }

  tick(dt) {
    const now = Date.now();
    // advance day/night cycle (1 full Kerala day = 4 minutes) & AI Kerala Express train
    if (this.phase === "playing") this.tod = (this.tod + dt / 720) % 1;     // one Kerala day = 12 minutes
    this.updateTrain(dt, now);
    // dynamic Kerala climate: clear -> rain (mazha) -> mist (thanupp)
    // weather follows the day like Kerala's: each day is planned once (some days dry, some with an
    // afternoon or evening shower, early-morning mist now and then), so the sky changes only a few times a day
    if (this.phase === "playing") {
      const day = Math.floor((this.dayCount || 0));
      if (this.tod < (this._lastTod ?? this.tod)) this.dayCount = (this.dayCount || 0) + 1;
      this._lastTod = this.tod;
      if (this.planDay !== this.dayCount) {
        this.planDay = this.dayCount; void day;
        const wet = Math.random() < 0.5, start = rand(0.5, 0.66);
        this.dayPlan = { rain: wet ? [start, start + rand(0.07, 0.16)] : null, mist: Math.random() < 0.45 ? [0.14, rand(0.22, 0.3)] : null };
      }
      const P = this.dayPlan, t = this.tod;
      const want = process.env.ADV_WEATHER ? process.env.ADV_WEATHER : P && P.rain && t >= P.rain[0] && t < P.rain[1] ? "rain" : P && P.mist && t >= P.mist[0] && t < P.mist[1] ? "mist" : "clear";
      if (want !== this.weather && now >= (this.weatherAt || 0)) {
        this.weather = want; this.weatherAt = now + 40000;       // never flip again within 40 s
        this.emit({ type: "weather", w: this.weather });
      }
    }
    for (const p of this.players.values()) { p._px = p.x; p._py = p.y; }
    for (const p of this.players.values()) {
      if (p.input.e) { p.input.e = false; if (this.phase !== "results") this.useE(p); }
      if (p.jailUntil > 0 && now >= p.jailUntil) this.releaseJail(p, "time");
      const c = p.car && this.cars.find((q) => q.id === p.car);
      if (p.onTrain != null) { p.input.mx = 0; p.input.my = 0; p.input.fire = false; continue; }
      if (p.sitChair != null) { if (p.input.mx || p.input.my) p.sitChair = null; else { const ch = this.map.chairs[p.sitChair]; p.x = ch.x; p.y = ch.y; p.a = ch.a; p.input.fire = false; continue; } }
      if (c && c.driver !== p.id) { p.input.cs = null; p.x = c.x; p.y = c.y; p.a = c.h; p.input.mx = 0; p.input.my = 0; continue; }
      if (c) {
        if (p.input.cs) this.acceptCarState(p, c, p.input.cs, now);
        // no word from the driver for a moment (lag): keep it rolling on the server
        else if (now - (c.csAt || 0) > 250) SK.driveStep(this.map, c, p.input.th || 0, p.input.st || 0, dt);
        p.input.cs = null;
        p.x = c.x; p.y = c.y; p.a = c.h;
        p.input.mx = 0; p.input.my = 0;
      }
    }
    // police jeeps chasing killers & driving them to Central Jail
    const J = this.map.jail;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (!c.policeChase) continue;
      if (c.despawnAt && now >= c.despawnAt) { this.cars.splice(i, 1); continue; }
      if (c.policeChase === "parked") continue;
      if (c.policeChase === "toJail") {
        const t = this.players.get(c.arresting);
        if (!t || !J) { this.cars.splice(i, 1); continue; }
        const dx = J.outX - c.x, dy = J.outY - c.y, d = Math.hypot(dx, dy);
        if (d < 90) {
          this.lockInJail(t, c, now);
        } else {
          c.h = Math.atan2(dy, dx);
          c.s = Math.max(620, Math.min(4800, d / 4.5));
          const step = Math.min(d, c.s * dt);
          c.x += Math.cos(c.h) * step; c.y += Math.sin(c.h) * step;
          t.x = c.x; t.y = c.y; t.a = c.h;
        }
        continue;
      }
      const t = this.players.get(c.policeChase);
      if (!t || !t.alive || t.arrested || t.jailUntil > now || !t.wanted) { this.cars.splice(i, 1); continue; }
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
      if (d < 85 && !(t.car && (this.cars.find((q) => q.id === t.car)?.alt || 0) > 80)) {
        this.arrestPlayer(t, c, now);
      } else {
        c.h = Math.atan2(dy, dx);
        const air = c.veh === "heli";
        c.s = Math.min(air ? 430 : 380, (c.s || 0) + 160 * dt);   // police build up speed gently
        const step = Math.min(d, c.s * dt);
        const pos = SK.resolveCircle(this.map, c.x + Math.cos(c.h) * step, c.y + Math.sin(c.h) * step, 30);
        c.x = pos.x; c.y = pos.y;
      }
    }
    // stars fade if you keep out of trouble and away from the police
    for (const p of this.players.values()) {
      if (!p.wanted || p.arrested) continue;
      const close = this.cars.some((c) => c.policeChase === p.id && Math.hypot(c.x - p.x, c.y - p.y) < 900);
      if (close) p.wantedAt = Math.max(p.wantedAt || 0, now - 15000);
      if (now - (p.wantedAt || now) > 25000) {
        const st = (p.wanted === true ? 1 : p.wanted) - 1;
        p.wanted = st > 0 ? st : false; p.wantedAt = now;
        this.emit({ type: "wanted", id: p.id, name: p.name, stars: st > 0 ? st : 0 });
      }
    }
    super.tick(dt);
    // bodies: players and bots push each other apart instead of walking through (not in team
    // missions, where the team has to stand together on stones and pass things hand to hand)
    if (!this.missions && this.constructor.name !== "MissionRoom") {
      const list = [...this.players.values()].filter((q) => q.alive && !q.car && q.onTrain == null && !(q.jailUntil > now));
      const R = C.PLAYER_R * 2 - 2;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
        const d = Math.hypot(dx, dy); if (d >= R || d < 0.01) continue;
        const k = (R - d) / 2, ux = dx / d, uy = dy / d;
        const pa = SK.resolveCircle(this.map, a.x - ux * k, a.y - uy * k, C.PLAYER_R), pb = SK.resolveCircle(this.map, b.x + ux * k, b.y + uy * k, C.PLAYER_R);
        a.x = pa.x; a.y = pa.y; b.x = pb.x; b.y = pb.y;
      }
    }
    for (const p of this.players.values()) {
      if (p.jailUntil > now && J) {
        p.x = SK.clamp(p.x, J.x + 26, J.x + J.w - 26);
        p.y = SK.clamp(p.y, J.y + 26, J.y + J.h - 26);
      }
      const c = p.car && this.cars.find((q) => q.id === p.car);
      if (c) { p.x = c.x; p.y = c.y; }
      if (p.onTrain != null) { const T = this.trains[p.onTrain]; if (T) { p.x = T.x - Math.cos(T.h) * 120; p.y = T.y - Math.sin(T.h) * 120; p.a = T.h; } }
      const moved = Math.hypot(p.x - p._px, p.y - p._py);
      p.moving = moved > 0.4;
      if (this.phase === "results") continue;
      if (!c && p.moving) p.en = Math.max(0, p.en - ADV.EN_WALK * dt);
      if (p.taxi && Math.hypot(p.x - p.taxi.destX, p.y - p.taxi.destY) < 200) {
        const tx = p.taxi; p.taxi = null;
        p.coins += tx.pay; p.points += tx.pay * 10;
        this.unlockAch(p, "first_taxi", "🚕 Pro Driver", "Completed a Kerala Taxi fare!");
        this.emit({ type: "taxi_done", id: p.id, name: tx.name, pay: tx.pay });
      }
      if (c && c.driver === p.id) {
        if (c.fuel == null) c.fuel = 100;
        if (Math.abs(c.s) > 40) c.fuel = Math.max(0, c.fuel - 0.55 * dt);
        if (c.fuel < 99 && (this.map.pumps || []).some((pm) => Math.hypot(pm.x - c.x, pm.y - c.y) < 145)) {
          c.fuel = 100;
          this.emit({ type: "refuel", id: p.id, x: Math.round(c.x), y: Math.round(c.y) });
        }
      }
      if (p.job) this.updateJob(p, dt, now);
      if (!p.bot && this.portalReady.has(p.id)) {
        const pt = this.portalAt(p);
        if (!pt || this.portalReady.get(p.id) !== pt.game) this.portalReady.delete(p.id);
      }
    }
    this.updateCritters(dt, now);
  }

  updateTrain(dt, now) {
    const rw = this.map.railway;
    if (!rw || rw.length < 2) return;
    const end = rw.length - 1;
    for (const T of this.trains) {
      if (now >= T.waitUntil) {
        const before = T.u;
        T.u += T.dir * dt * 4.4;                     // about 660 units a second
        if (T.u >= end) { T.u = end; T.dir = -1; T.waitUntil = now + 6000; T.lastStop = -1; }
        else if (T.u <= 0) { T.u = 0; T.dir = 1; T.waitUntil = now + 6000; T.lastStop = -1; }
        else {
          // stop at a station we just reached (not the one we're leaving)
          for (let k = 0; k < this.stationU.length; k++) {
            const su = this.stationU[k];
            if (k !== T.lastStop && (before - su) * (T.u - su) <= 0) { T.u = su; T.waitUntil = now + 16000; T.lastStop = k; break; }
          }
        }
      }
      const i = Math.min(end - 1, Math.max(0, Math.floor(T.u))), f = T.u - i;
      const [x0, y0] = rw[i], [x1, y1] = rw[i + 1];
      T.x = x0 + (x1 - x0) * f; T.y = y0 + (y1 - y0) * f;
      T.h = Math.atan2((y1 - y0) * T.dir, (x1 - x0) * T.dir);
    }
  }

  // get on a train standing at the platform, ride it, get off at any station it stops at
  trainBoard(id) {
    const p = this.players.get(id), now = Date.now();
    if (!p || p.jailUntil > now || p.arrested || p.onTrain != null) return { ok: false };
    const sts = this.map.stations || [];
    let k = -1; sts.forEach((st, i) => { if (Math.hypot(st.x + 90 - p.x, st.y - p.y) < 330) k = i; });
    if (k < 0) return { ok: false, why: "far" };
    const ti = this.trains.findIndex((T) => now < T.waitUntil && T.lastStop === k);
    if (ti < 0) return { ok: false, why: "none" };
    if (p.car) this.toggleCar(p);
    if (p.job) this.quitJob(p);
    p.onTrain = ti;
    this.emit({ type: "train_board", id: p.id, st: sts[k].name });
    return { ok: true, st: sts[k].name };
  }
  // sit down on a beach chair; walking gets you up again
  sit(id, i) {
    const p = this.players.get(id), ch = (this.map.chairs || [])[i];
    if (!p || !ch || p.car || p.onTrain != null || Math.hypot(ch.x - p.x, ch.y - p.y) > 90) return { ok: false };
    p.sitChair = i; p.x = ch.x; p.y = ch.y; p.a = ch.a;
    return { ok: true };
  }
  trainLeave(id) {
    const p = this.players.get(id), now = Date.now();
    if (!p || p.onTrain == null) return { ok: false };
    const T = this.trains[p.onTrain];
    if (!(now < T.waitUntil) || T.lastStop < 0) return { ok: false, why: "moving" };
    const st = this.map.stations[T.lastStop];
    p.onTrain = null;
    const pos = SK.resolveCircle(this.map, st.x + 85, st.y + rand(-80, 80), C.PLAYER_R);
    p.x = pos.x; p.y = pos.y;
    this.emit({ type: "train_off", id: p.id, st: st.name, ml: st.ml });
    return { ok: true, st: st.name };
  }

  buyHouse(id, houseId) {
    const p = this.players.get(id);
    const h = (this.map.forSale || []).find((q) => q.id === houseId);
    if (!p || !h) return { ok: false };
    if (Math.hypot(p.x - h.x, p.y - h.y) > 190) return { ok: false, why: "far" };
    p.home = h;
    this.unlockAch(p, "homeowner", "🏡 Homeowner", "Bought your own Kerala Tharavadu!");
    this.emit({ type: "house_bought", id: p.id, name: h.name, ml: h.ml });
    return { ok: true, name: h.name };
  }

  // a vehicle of your own at your gate (one at a time: the last one goes)
  spawnVehicleAt(id, x, y, veh = "jeep") {
    const p = this.players.get(id);
    if (!p || !SK.VEHICLES[veh] || SK.VEHICLES[veh].air || veh === "pjeep" || veh === "kjeep") veh = "jeep";
    if (!p) return { ok: false };
    if (p.ownCar) { const i = this.cars.findIndex((c) => c.id === p.ownCar && !c.driver && !c.pax.length); if (i >= 0) this.cars.splice(i, 1); }
    const pos = SK.resolveCircle(this.map, x + rand(-30, 30), y + rand(-30, 30), SK.VEHICLES[veh].r);
    const c = { id: this.nextId++, veh, x: pos.x, y: pos.y, h: 0, vx: 0, vy: 0, s: 0, alt: 0, fuel: 100, driver: null, pax: [] };
    this.cars.push(c); p.ownCar = c.id;
    return { ok: true, veh };
  }

  garageSpawn(id, veh = "jeep") {
    const p = this.players.get(id);
    if (!p || !p.home || !SK.VEHICLES[veh]) return { ok: false };
    if (Math.hypot(p.x - p.home.x, p.y - p.home.y) > 260) return { ok: false, why: "far" };
    const pos = SK.resolveCircle(this.map, p.home.x + 110, p.home.y, SK.VEHICLES[veh].r);
    this.cars.push({ id: this.nextId++, veh, x: pos.x, y: pos.y, h: 0, vx: 0, vy: 0, s: 0, alt: 0, fuel: 100, driver: null, pax: [] });
    return { ok: true, veh };
  }

  unlockAch(p, key, title, desc) {
    if (!p || p.bot) return;
    if (!p.ach) p.ach = new Set();
    if (p.ach.has(key)) return;
    p.ach.add(key);
    p.coins += 25; p.points += 250;
    this.emit({ type: "ach", id: p.id, title, desc, bonus: 25 });
  }

  trainTravel(id, stnId) {
    const p = this.players.get(id);
    const st = (this.map.stations || []).find((q) => q.id === stnId);
    if (!p || !st || p.jailUntil > Date.now() || p.arrested) return { ok: false };
    if (!(this.map.stations || []).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 220)) return { ok: false, why: "far" };
    if (p.car) this.toggleCar(p);
    p.x = st.x + 60; p.y = st.y;
    this.emit({ type: "train_go", id: p.id, name: st.name, ml: st.ml });
    return { ok: true, name: st.name };
  }

  startTaxi(id) {
    const p = this.players.get(id);
    if (!p || !p.car || p.arrested || p.jailUntil > Date.now()) return { ok: false };
    if (p.taxi) { p.taxi = null; return { ok: true, cancelled: true }; }
    const pool = [...(this.map.towns || []), ...(this.map.airports || []), ...(this.map.stations || [])].filter((t) => Math.hypot(t.x - p.x, t.y - p.y) > 2500);
    if (!pool.length) return { ok: false };
    const dest = pick(pool);
    const d = Math.hypot(dest.x - p.x, dest.y - p.y);
    const pay = Math.min(160, Math.max(35, Math.round(d / 450)));
    p.taxi = { destX: dest.x, destY: dest.y, name: dest.name, pay };
    this.emit({ type: "taxi_start", id: p.id, name: dest.name, pay });
    return { ok: true, name: dest.name, pay };
  }

  // thozhal: stand at a shrine and pray. A blessing: energy back, a few points, once in 2 minutes per shrine.
  pray(id) {
    const p = this.players.get(id);
    const now = Date.now();
    if (!p || !p.alive || p.car || p.arrested || p.jailUntil > now) return { ok: false };
    const sh = (this.map.shrines || []).find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 95);
    if (!sh) return { ok: false, why: "far" };
    p.prayed = p.prayed || {};
    if (now - (p.prayed[sh.id] || 0) < 120000) { p.prUntil = now + 3500; return { ok: true, again: true, name: sh.name, ml: sh.ml }; }
    p.prayed[sh.id] = now;
    p.prUntil = now + 3500; p.prA = sh.a;
    p.en = Math.min(100, p.en + 30); p.points += 25;
    if (Object.keys(p.prayed).length >= 3) this.unlockAch(p, "bhaktan", "🙏 Bhaktan", "Prayed at three temples");
    this.emit({ type: "prayed", id: p.id, name: sh.name, ml: sh.ml });
    return { ok: true, name: sh.name, ml: sh.ml };
  }

  castFish(id) {
    const p = this.players.get(id);
    const now = Date.now();
    if (!p || p.arrested || p.jailUntil > now) return { ok: false };
    if (now - (p.fishAt || 0) < 3000) return { ok: false, why: "wait" };
    const c = p.car && this.cars.find((q) => q.id === p.car);
    const onBoat = c && (c.veh === "boat" || c.veh === "houseboat");
    const nearWater = onBoat || SK.inWater(this.map, p.x, p.y) || (this.map.coastX && Math.abs(p.x - this.map.coastX(p.y)) < 240);
    if (!nearWater) return { ok: false, why: "water" };
    p.fishAt = now;
    const roll = Math.random();
    const catchIt = roll < 0.2 ? ["Karimeen 🐟", 18] : roll < 0.5 ? ["Chemmeen 🦐", 12] : roll < 0.85 ? ["Ayila 🐟", 8] : ["Old Chappal 🩴", 1];
    p.coins += catchIt[1]; p.points += catchIt[1] * 10;
    this.unlockAch(p, "first_fish", "🎣 Kerala Angler", "Caught your first fish!");
    this.emit({ type: "fished", id: p.id, fish: catchIt[0], coins: catchIt[1] });
    return { ok: true, fish: catchIt[0], coins: catchIt[1] };
  }

  updateCritters(dt, now) {
    const humans = [...this.players.values()].filter((p) => !p.bot && p.alive && !(p.jailUntil > now));
    for (const cr of this.critters) {
      // bullets scare dogs away ("adich odipikanam")
      if (cr.kind === "dog") {
        for (const b of this.bullets || []) {
          if (Math.hypot(b.x - cr.x, b.y - cr.y) < 38) {
            cr.scaredUntil = now + 9000;
            const owner = this.players.get(b.owner);
            if (owner) { owner.coins += 3; owner.points += 15; this.emit({ type: "dog_scared", id: owner.id, x: cr.x, y: cr.y }); }
            break;
          }
        }
      }
      let near = null, nd = 200;
      for (const p of humans) {
        const d = Math.hypot(p.x - cr.x, p.y - cr.y);
        if (d < nd) { nd = d; near = p; }
        if (cr.kind === "dog" && p.input.fire && d < 115 && !(cr.scaredUntil > now)) {
          cr.scaredUntil = now + 9000;
          p.coins += 3; p.points += 15;
          this.emit({ type: "dog_scared", id: p.id, x: cr.x, y: cr.y });
        }
        if (p.car && d < 65) cr.scaredUntil = now + 6000;
      }
      if (cr.kind === "dog" && cr.scaredUntil > now && near) {
        cr.a = Math.atan2(cr.y - near.y, cr.x - near.x);
        cr.x = SK.clamp(cr.x + Math.cos(cr.a) * 290 * dt, 40, this.map.world.w - 40);
        cr.y = SK.clamp(cr.y + Math.sin(cr.a) * 290 * dt, 40, this.map.world.h - 40);
      } else if (cr.kind === "dog" && near && !near.car) {
        cr.a = Math.atan2(near.y - cr.y, near.x - cr.x);
        if (nd > 26) {
          cr.x += Math.cos(cr.a) * 205 * dt; cr.y += Math.sin(cr.a) * 205 * dt;
        } else if (now - (cr.biteAt || 0) > 4000) {
          cr.biteAt = now;
          near.en = Math.max(20, near.en - 4);
          near.hp = Math.max(40, near.hp - 4);
          cr.scaredUntil = now + 7000;                 // one nip, then it runs off barking
          this.emit({ type: "dog_bite", id: near.id, x: cr.x, y: cr.y });
        }
      } else {
        // gentle wandering around home spot
        if (Math.hypot(cr.x - cr.hx, cr.y - cr.hy) > 220) cr.a = Math.atan2(cr.hy - cr.y, cr.hx - cr.x);
        else if (Math.random() < 0.02) cr.a += rand(-1.2, 1.2);
        const spd = cr.kind === "cow" ? 28 : 55;
        cr.x = SK.clamp(cr.x + Math.cos(cr.a) * spd * dt, 40, this.map.world.w - 40);
        cr.y = SK.clamp(cr.y + Math.sin(cr.a) * spd * dt, 40, this.map.world.h - 40);
      }
    }
  }

  portalAt(p) {
    if (!p || p.car || p.arrested || p.jailUntil > Date.now()) return null;
    for (const pt of this.map.portals || []) if (Math.hypot(p.x - pt.x, p.y - pt.y) < pt.r) return pt;
    return null;
  }

  portalJoin(id, startNow = false) {
    const p = this.players.get(id);
    const pt = this.portalAt(p);
    if (!p || !pt) return { ok: false };
    this.portalReady.set(p.id, pt.game);
    const inRing = [...this.players.values()].filter((q) => !q.bot && this.portalAt(q) === pt);
    const ready = inRing.filter((q) => this.portalReady.get(q.id) === pt.game);
    if (startNow || (inRing.length > 0 && ready.length === inRing.length)) {
      for (const q of inRing) this.portalReady.delete(q.id);
      return { ok: true, launch: true, game: pt.game, players: inRing.map((q) => q.id) };
    }
    return { ok: true, launch: false, game: pt.game, ready: ready.length, total: inRing.length };
  }

  saveForPortal(id, token) {
    const p = this.players.get(id);
    if (!p) return;
    this.holdUntil = Date.now() + 25 * 60 * 1000;
    this.savedAdventurers.set(token, {
      x: p.x, y: p.y, a: p.a, coins: p.coins, points: p.points,
      items: { ...p.items }, found: [...p.found], en: p.en, jobsDone: p.jobsDone || 0,
    });
  }

  kill(killer, victim, now) {
    super.kill(killer, victim, now);
    if (!killer || killer === victim || killer.bot) return;
    this.raiseWanted(killer, now, 1);
  }

  // stars: each one brings more police; at 3+ a helicopter joins
  raiseWanted(killer, now, add) {
    const before = killer.wanted === true ? 1 : (killer.wanted || 0);
    killer.wanted = Math.min(5, before + add);
    killer.wantedAt = now;
    const jeeps = this.cars.filter((c) => c.policeChase === killer.id && c.veh === "pjeep").length;
    if (jeeps >= Math.ceil(killer.wanted / 2) && !(killer.wanted >= 3 && !this.cars.some((c) => c.policeChase === killer.id && c.veh === "heli"))) { this.emit({ type: "wanted", id: killer.id, name: killer.name, stars: killer.wanted }); return; }
    const a = Math.random() * Math.PI * 2;
    const pos = SK.resolveCircle(this.map, killer.x + Math.cos(a) * 1100, killer.y + Math.sin(a) * 1100, 30);
    this.cars.push({
      id: this.nextId++, veh: "pjeep", team: "p", x: pos.x, y: pos.y, h: Math.atan2(killer.y - pos.y, killer.x - pos.x),
      vx: 0, vy: 0, s: 120, alt: 0, driver: "police", pax: [], policeChase: killer.id, spawnedAt: now,
    });
    if (killer.wanted >= 3 && !this.cars.some((c) => c.policeChase === killer.id && c.veh === "heli")) {
      this.cars.push({
        id: this.nextId++, veh: "heli", team: "p", x: killer.x + 650, y: killer.y - 650, h: Math.atan2(650, -650),
        vx: 0, vy: 0, s: 150, alt: 360, driver: "police", pax: [], policeChase: killer.id, spawnedAt: now,
      });
    }
    this.emit({ type: "wanted", id: killer.id, name: killer.name, stars: killer.wanted });
  }

  // you shot someone on the street (your screen saw the hit): the police want you
  civKill(id, x, y) {
    const p = this.players.get(id), now = Date.now();
    if (!p || p.bot || this.phase !== "playing" || p.jailUntil > now || p.arrested) return { ok: false };
    if (Math.hypot((+x || 0) - p.x, (+y || 0) - p.y) > 1400 || now - (p.civAt || 0) < 700) return { ok: false };
    p.civAt = now;
    this.raiseWanted(p, now, 1);
    return { ok: true, stars: p.wanted };
  }

  arrestPlayer(p, jeep, now) {
    if (p.car) this.toggleCar(p);
    if (p.job) this.quitJob(p);
    p.wanted = false;
    p.arrested = true;
    p.car = jeep.id;
    jeep.pax = [p.id];
    jeep.policeChase = "toJail";
    jeep.arresting = p.id;
    this.emit({ type: "arrested", id: p.id, name: p.name });
  }

  lockInJail(p, jeep, now) {
    const J = this.map.jail;
    p.arrested = false;
    p.car = null;
    jeep.pax = [];
    p.jailUntil = now + 60000;
    p.jailWorkAt = 0;
    if (J) {
      p.x = J.workX + rand(-35, 35); p.y = J.workY + rand(-35, 35);
      jeep.x = J.outX - 40; jeep.y = J.outY + 60; jeep.h = 0; jeep.s = 0;
      jeep.policeChase = "parked"; jeep.despawnAt = now + 8000;
    }
    this.emit({ type: "jailed", id: p.id, name: p.name, sec: 60 });
  }

  releaseJail(p, how) {
    const J = this.map.jail;
    p.jailUntil = 0; p.wanted = false;
    if (J) { p.x = J.outX; p.y = J.outY; }
    this.emit({ type: "freed", id: p.id, name: p.name, how });
  }

  jailAction(id, act) {
    const p = this.players.get(id);
    const now = Date.now();
    if (!p || !(p.jailUntil > now)) return { ok: false };
    if (act === "fine") {
      if (p.coins < 100) return { ok: false, why: "coins" };
      p.coins -= 100;
      this.releaseJail(p, "fine");
      return { ok: true, how: "fine" };
    }
    if (act === "work") {
      if (now - (p.jailWorkAt || 0) < 1200) return { ok: false, why: "wait" };
      p.jailWorkAt = now;
      p.jailUntil -= 15000;
      p.coins += 2;
      if (p.jailUntil <= now) this.releaseJail(p, "work");
      else this.emit({ type: "jail_work", id: p.id, left: Math.ceil((p.jailUntil - now) / 1000) });
      return { ok: true, left: Math.max(0, Math.ceil((p.jailUntil - now) / 1000)) };
    }
    return { ok: false };
  }

  setInput(id, inp) {
    super.setInput(id, inp);
    const p = this.players.get(id);
    if (!p) return;
    if (p.jailUntil > Date.now() || p.car) { p.input.fire = false; p.input.reload = false; p.input.sw = false; }
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? SK.clamp(v, -1, 1) : 0);
    p.input.th = num(inp.th); p.input.st = num(inp.st);
    if (inp.e) p.input.e = true;
    const cs = inp.cs;
    p.input.cs = Array.isArray(cs) && (cs.length === 4 || cs.length === 5) && cs.every((n) => typeof n === "number" && Number.isFinite(n)) ? cs : null;
    if (inp.jq) this.quitJob(p);
  }

  // bots are fellow explorers: walk to nearby pickups or the next landmark
  think(p, dt) {
    const ai = p.ai;
    p.input.fire = false;
    // tired: walk to the nearest shop and have a chaya
    if (p.en < 22) {
      let s = null, sd = Infinity;
      for (const q of this.map.stores || []) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < sd) { sd = d; s = q; } }
      if (s && sd < ADV.STORE_R - 40) { p.en = Math.min(100, p.en + 55); p.coins = Math.max(0, p.coins - 10); this.emit({ type: "ate", id: p.id, item: "sarbath" }); }
      else if (s) return this.walkTo(p, s.x, s.y, dt);
    }
    // working a job: go to the next spot and stay still there
    if (p.job) {
      const st = p.job.steps[p.job.i];
      if (Math.hypot(st.x - p.x, st.y - p.y) < st.r * 0.5) { p.input.mx = 0; p.input.my = 0; return; }
      return this.walkTo(p, st.x, st.y, dt);
    }
    // sometimes head to a job station
    if (ai.goJob) {
      const j = (this.map.jobs || []).find((q) => q.id === ai.goJob);
      if (j && Math.hypot(j.x - p.x, j.y - p.y) < 50) { this.takeJob(p, j); ai.goJob = null; p.input.mx = p.input.my = 0; return; }
      if (j) return this.walkTo(p, j.x, j.y, dt);
      ai.goJob = null;
    }
    if (!ai.nextJobAt) ai.nextJobAt = Date.now() + rand(8000, 30000);
    if (Date.now() > ai.nextJobAt) {
      ai.nextJobAt = Date.now() + rand(30000, 70000);
      const near = (this.map.jobs || []).filter((j) => j.kind !== "chaya" && Math.hypot(j.x - p.x, j.y - p.y) < 2600);
      if (near.length) { ai.goJob = pick(near).id; return; }
    }
    let best = null, bd = 520;
    for (const m of this.pickups) {
      const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) ai.wp = [best.x, best.y];
    else if (!ai.wp || Math.hypot(ai.wp[0] - p.x, ai.wp[1] - p.y) < 50) {
      const l = pick(this.map.landmarks);
      ai.wp = [l.x + rand(-80, 80), l.y + rand(-80, 80)];
    }
    let mx = ai.wp[0] - p.x, my = ai.wp[1] - p.y;
    const len = Math.hypot(mx, my) || 1;
    mx /= len; my /= len;
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5) {
      ai.stuck += dt;
      if (ai.stuck > 0.6) { const s = pick(this.map.spawns); ai.wp = [s[0], s[1]]; ai.stuck = 0; }
    } else ai.stuck = 0;
    ai.lastX = p.x; ai.lastY = p.y;
    p.input.mx = mx; p.input.my = my; p.input.a = Math.atan2(my, mx);
  }

  walkTo(p, x, y, dt) {
    const ai = p.ai;
    let mx = x - p.x, my = y - p.y;
    const len = Math.hypot(mx, my) || 1;
    mx /= len; my /= len;
    const now = Date.now();
    if (ai.detourUntil > now) {
      // walking round something: go sideways (and a little back) along the wall for a while
      const t = mx; mx = -my * ai.side - mx * 0.25; my = t * ai.side - my * 0.25;
    } else if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5) {
      ai.stuck += dt;
      if (ai.stuck > 0.4) { ai.side = ai.side ? -ai.side * (Math.random() < 0.7 ? 1 : -1) : (Math.random() < 0.5 ? 1 : -1); ai.detourUntil = now + 900 + Math.random() * 1400; ai.stuck = 0; ai.tries = (ai.tries || 0) + 1; }
      if (ai.tries > 8) { ai.tries = 0; ai.side = 0; if (p.job) this.quitJob(p); ai.goJob = null; }
    } else { ai.stuck = Math.max(0, ai.stuck - dt); if (Math.random() < dt * 0.2) ai.tries = 0; }
    ai.lastX = p.x; ai.lastY = p.y;
    p.input.mx = mx; p.input.my = my; p.input.a = Math.atan2(my, mx);
  }

  startMatch() {
    super.startMatch();
    this.mode = "adventure";
    this.phaseEndsAt = Date.now() + 365 * 24 * 60 * 60 * 1000; // endless open world
    this.pickups = [];
    this.nextSpawn = 0;
    for (const p of this.players.values()) { p.items = { coin: 0, manga: 0, chakka: 0, thenga: 0 }; p.found = new Set(); p.en = 100; p.job = null; p.jobsDone = 0; p.jailUntil = 0; p.wanted = false; }
    for (let i = 0; i < 1500; i++) this.spawnPickup();
    for (const p of this.players.values()) p.shieldUntil = 0;
  }

  addPlayer(info) {
    const p = super.addPlayer(info);
    // walk about with free hands; Q brings out a gun
    if (!p.bot) { p.loadout = ["kai", ...p.loadout.filter((w) => w !== "kai")]; p.wi = 0; p.weapon = "kai"; p.ammo = 99; p.ammoBy.kai = 99; }
    const saved = info && info.returnToken && this.savedAdventurers.get(info.returnToken);
    if (saved) {
      p._returned = true;
      this.savedAdventurers.delete(info.returnToken);
      p.x = saved.x; p.y = saved.y; p.a = saved.a;
      p.coins = saved.coins; p.points = saved.points;
      p.items = saved.items; p.found = new Set(saved.found);
      p.en = saved.en; p.jobsDone = saved.jobsDone;
    } else {
      p.items = { coin: 0, manga: 0, chakka: 0, thenga: 0 };
      p.found = new Set();
      p.en = 100; p.job = null; p.jobsDone = 0;
    }
    return p;
  }

  // testing aid: ADV_SPAWN="x,y" puts human players at that spot
  spawn(p, initial) {
    super.spawn(p, initial);
    // everyone starts at the Welcome to Kerala gate
    const W = this.map.welcome;
    if (initial && W && !p.bot && !p._returned && this.constructor.name !== "MissionRoom") { const [x, y] = W.spawn[Math.floor(Math.random() * W.spawn.length)]; Object.assign(p, SK.resolveCircle(this.map, x, y, C.PLAYER_R)); p.a = Math.atan2(W.hy, W.hx); }
    if (process.env.ADV_SPAWN && !p.bot) { const [x, y, a] = process.env.ADV_SPAWN.split(",").map(Number); Object.assign(p, SK.resolveCircle(this.map, x, y, C.PLAYER_R)); if (!isNaN(a)) p.a = a; }
  }

  ranking() {
    return [...this.players.values()].sort((a, b) => b.points - a.points || b.coins - a.coins || a.joinedAt - b.joinedAt);
  }

  // leader = most points
  updateLeader() {
    const top = this.ranking()[0];
    const id = top && top.points > 0 ? top.id : null;
    if (id && id !== this.leaderId) this.emit({ type: "new_leader", id: top.id, name: top.name, district: top.district });
    this.leaderId = id;
  }

  spawnPickup() {
    const counts = { coin: 0, manga: 0, chakka: 0, thenga: 0 };
    for (const m of this.pickups) counts[m.kind]++;
    const kinds = Object.keys(ADV.CAP).filter((k) => counts[k] < ADV.CAP[k]);
    if (!kinds.length) return;
    const kind = pick(kinds);
    let x, y;
    for (let tries = 0; tries < 12; tries++) {
      if (kind === "coin") {
        y = rand(60, this.map.world.h - 60);
        const c = this.map.coastX ? this.map.coastX(y) : 300;
        x = c + 180 + rand(0, (this.map.world.w - 300) - c);
      }
      else {
        const trees = this.map.trees.filter((t) => t.kind === ADV.TREE_FOR[kind]);
        const t = pick(trees); const a = rand(0, Math.PI * 2), d = rand(t.r + 22, t.canopy);
        x = t.x + Math.cos(a) * d; y = t.y + Math.sin(a) * d;
      }
      const r = SK.resolveCircle(this.map, x, y, 12);
      if (Math.hypot(r.x - x, r.y - y) < 1 && !SK.inWater(this.map, x, y)) {
        this.pickups.push({ id: this.nextId++, kind, x: Math.round(x), y: Math.round(y) });
        return;
      }
    }
  }

  updatePickups(now) {
    if (now > this.nextSpawn) { this.spawnPickup(); this.spawnPickup(); this.nextSpawn = now + 1200; }
    const list = [...this.players.values()].filter((p) => p.alive);
    this.pickups = this.pickups.filter((m) => {
      for (const p of list) {
        if (Math.abs(p.x - m.x) > 40 || Math.abs(p.y - m.y) > 40) continue;
        if (Math.hypot(p.x - m.x, p.y - m.y) < C.PLAYER_R + 16) {
          const it = ADV.ITEMS[m.kind];
          p.coins += it.coins;
          p.points += it.coins * 10;
          p.en = Math.min(100, p.en + it.heal * 0.6);
          p.items[m.kind]++;
          this.emit({ type: "pickup", id: p.id, kind: m.kind, x: m.x, y: m.y, coins: it.coins, heal: it.heal });
          return false;
        }
      }
      return true;
    });
    // discovering famous places
    for (const p of list) for (const l of this.map.landmarks) {
      if (p.found.has(l.id)) continue;
      if (Math.hypot(p.x - l.x, p.y - l.y) < l.r) {
        p.found.add(l.id);
        p.coins += ADV.DISCOVER_COINS;
        p.points += 200;
        this.emit({ type: "discover", id: p.id, place: l.id, name: l.name, ml: l.ml, count: p.found.size, total: this.map.landmarks.length });
      }
    }
    this.updateLeader();
  }

  endMatch() {
    this.phase = "results";
    this.phaseEndsAt = Date.now() + C.RESULTS_MS;
    this.bullets = [];
    const ranking = this.ranking();
    const dm = new Map();
    for (const p of ranking) {
      const d = dm.get(p.district) || { district: p.district, players: 0, kills: 0, points: 0, coins: 0 };
      d.players++; d.kills += p.kills; d.points += p.points; d.coins += p.coins; dm.set(p.district, d);
    }
    this.results = {
      mode: "adventure",
      players: ranking.map((p, i) => ({ id: p.id, place: i + 1, name: p.name, district: p.district, kills: p.kills, deaths: p.deaths, points: p.points, coins: p.coins, color: p.color, bot: p.bot, places: p.found.size, items: p.items, jobs: p.jobsDone || 0 })),
      districts: [...dm.values()].sort((a, b) => b.points - a.points),
    };
    this.emit({ type: "match_end", results: this.results });
  }

  // nearby chat: everyone within earshot hears it; a bot close by may answer
  chat(id, text, send, fromBot) {
    const p = this.players.get(id);
    if (!p) return;
    const msg = { id, n: p.name, d: p.district, b: p.bot ? 1 : 0, t: text };
    for (const q of this.players.values()) if (!q.bot && Math.hypot(q.x - p.x, q.y - p.y) <= CHAT_R) send(q.id, msg);
    if (fromBot) return;
    let bot = null, bd = 520;
    for (const q of this.players.values()) { if (!q.bot) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bot = q; } }
    if (!bot || Math.random() > 0.7) return;
    const reply = botReply(text);
    setTimeout(() => { if (this.players.has(bot.id)) this.chat(bot.id, reply, send, true); }, 1100 + Math.random() * 1400);
  }

  snapshot() {
    const snap = super.snapshot();
    snap.mode = "adventure";
    const byId = this.players;
    const now = Date.now();
    for (const p of snap.players) { const q = byId.get(p.id); if (q) { p.dc = q.found.size; p.it = [q.items.coin, q.items.manga, q.items.chakka, q.items.thenga]; p.en = Math.round(q.en); p.jd = q.jobsDone || 0; if (q.job) p.jk = q.job.kind; if (q.jailUntil > now) p.jl = Math.ceil((q.jailUntil - now) / 1000); if (q.wanted) p.wn = q.wanted === true ? 1 : q.wanted; if (q.arrested) p.ar = 1; if (q.home) p.hm = q.home.id; if (q.prUntil > now) p.pr = 1; if (q.onTrain != null) p.tn = q.onTrain; if (q.sitChair != null) p.si = 1; } }
    snap.places = this.map.landmarks.length;
    snap.w = this.weather;
    snap.tod = +this.tod.toFixed(3);
    snap.trs = this.trains.map((T) => [Math.round(T.x), Math.round(T.y), +T.h.toFixed(2), now < T.waitUntil ? 1 : 0, T.lastStop, T.dir, Math.max(0, Math.round((T.waitUntil - now) / 1000))]);
    for (const p of snap.players) { const q = byId.get(p.id); if (q && q.car) { p.cr = q.car; const c = this.cars.find((x) => x.id === q.car) || {}; p.s = Math.round(c.s || 0); p.cd = c.driver === q.id ? 1 : 0; } }
    snap.cars = this.cars.map((c) => [c.id, c.veh, Math.round(c.x), Math.round(c.y), +c.h.toFixed(3), Math.round(c.s), c.driver ? 1 : 0, c.rs || 0, c.pax.length, c.team || 0, Math.round(c.alt || 0), Math.round(c.fuel ?? 100)]);
    return snap;
  }

  // only send pickups near each player, plus their own discovered places
  filterFor(snap, viewerId) {
    const v = this.players.get(viewerId);
    if (!v) return snap;
    const pt = this.portalAt(v);
    let portal = null;
    if (pt) {
      const inRing = [...this.players.values()].filter((q) => !q.bot && this.portalAt(q) === pt);
      const ready = inRing.filter((q) => this.portalReady.get(q.id) === pt.game);
      portal = { g: pt.game, in: inRing.length, r: ready.length, me: this.portalReady.get(v.id) === pt.game ? 1 : 0 };
    }
    const now = Date.now();
    return {
      ...snap,
      portal,
      tx: v.taxi ? [Math.round(v.taxi.destX), Math.round(v.taxi.destY), v.taxi.name, v.taxi.pay] : null,
      cars: snap.cars.filter((c) => c[0] === v.car || c[6] || (Math.abs(c[2] - v.x) < 4200 && Math.abs(c[3] - v.y) < 4200)),
      critters: this.critters.filter((c) => Math.abs(c.x - v.x) < ADV.VIEW && Math.abs(c.y - v.y) < ADV.VIEW).map((c) => [c.id, c.kind, Math.round(c.x), Math.round(c.y), +c.a.toFixed(2), c.scaredUntil > now ? 1 : 0]),
      pickups: snap.pickups.filter(([, x, y]) => Math.abs(x - v.x) < ADV.VIEW && Math.abs(y - v.y) < ADV.VIEW),
      found: [...v.found],
      job: v.job ? { k: v.job.kind, i: v.job.i, n: v.job.steps.length, x: v.job.steps[v.job.i].x, y: v.job.steps[v.job.i].y, r: v.job.steps[v.job.i].r, w: v.job.steps[v.job.i].work, pr: +v.job.prog.toFixed(2), lb: v.job.steps[v.job.i].label, end: v.job.ends ? v.job.ends - snap.t : 0 } : null,
    };
  }
}

module.exports = { AdventureRoom, ADV };
