/* The inside of a house you own: rooms, the furniture shop, what fits where, and walking inside.
   Used by the server (rules) and the browser (the same steps, so walking feels right).
   Every house has its own place far outside the map, so nothing in the street can reach it.
   Room coordinates: u to the right (-230…230), v to the front door (-160…160). 32 units = 1 m. */
(function (root, make) { if (typeof module === "object" && module.exports) make(require("./map.js")); else make(root.SK); })(typeof self !== "undefined" ? self : this, function (SK) {
  const W = 230, D = 160, R = 11, LV = 1000, MAX = 40;
  const at = (i) => ({ x: -30000, y: -30000 + i * 1200 });
  // inner walls [u0, v0, u1, v1] and things that come with the house
  const WALLS = [[66, -160, 74, 14], [66, 86, 74, 160], [-230, -34, -140, -26], [-30, -34, 66, -26], [74, -64, 116, -56], [176, -64, 230, -56]];
  const FIXED = [[-230, -160, -66, -126], [196, -160, 224, -122], [80, -160, 112, -136]];
  // floor that stays free: the front door and the openings between rooms
  const KEEP = [[-116, 112, -54, 160], [50, 14, 90, 86], [-140, -46, -30, -14], [116, -78, 176, -42]];
  // walls to hang things on [axis, place, from, to, facing]; windows are left out
  const FACES = [["v", -160, -56, -34, 0], ["v", -160, 34, 66, 0], ["v", 160, -230, -120, 2], ["v", 160, -50, -30, 2], ["v", 160, 32, 66, 2], ["v", 160, 74, 230, 2], ["u", -230, -126, -34, 1], ["u", -230, -26, 34, 1], ["u", -230, 106, 160, 1], ["u", 230, -56, 4, 3], ["u", 230, 76, 160, 3],
    ["u", 66, -160, -34, 3], ["u", 66, -26, 14, 3], ["u", 66, 86, 160, 3], ["u", 74, -56, 14, 1], ["u", 74, 86, 160, 1], ["v", -26, -230, -140, 0], ["v", -26, -30, 66, 0], ["v", -34, -30, 66, 2], ["v", -34, -230, -140, 2], ["v", -56, 74, 116, 0], ["v", -56, 176, 230, 0]];
  const DOOR = [-85, 160], IN = [-85, 128];
  // w along the wall, d away from it, h height; seat: [a, b, height, turn]; lie: a bed
  const CATS = [["seat", "ഇരിക്കാൻ", "🛋️"], ["bed", "കിടക്കാൻ", "🛏️"], ["table", "മേശ", "🪑"], ["elec", "ഇലക്ട്രോണിക്സ്", "📺"], ["deco", "അലങ്കാരം", "🪔"], ["wall", "ചുമരിൽ", "🖼️"]];
  const ITEMS = {
    chair: { ml: "പ്ലാസ്റ്റിക് കസേര", cat: "seat", price: 40, w: 18, d: 18, h: 28, seat: [[0, 1, 14]] },
    easy: { ml: "ചാരുകസേര", cat: "seat", price: 180, w: 24, d: 40, h: 32, seat: [[0, 2, 11]] },
    arm: { ml: "സോഫാ കസേര", cat: "seat", price: 220, w: 32, d: 30, h: 28, seat: [[0, 3, 14]] },
    sofa: { ml: "സോഫ", cat: "seat", price: 450, w: 72, d: 31, h: 28, seat: [[-20, 3, 14], [0, 3, 14], [20, 3, 14]] },
    lsofa: { ml: "വലിയ സോഫ", cat: "seat", price: 850, w: 96, d: 31, h: 28, seat: [[-32, 3, 14], [-11, 3, 14], [11, 3, 14], [32, 3, 14]] },
    swing: { ml: "ആട്ടുകട്ടിൽ", cat: "seat", price: 700, w: 70, d: 34, h: 82, seat: [[-15, 2, 15], [15, 2, 15]] },
    cot: { ml: "കട്ടിൽ", cat: "bed", price: 200, w: 32, d: 66, h: 26, lie: [[0, 0, 15]] },
    bed: { ml: "ഡബിൾ ബെഡ്", cat: "bed", price: 600, w: 58, d: 70, h: 34, lie: [[-13, 0, 17], [13, 0, 17]] },
    king: { ml: "കിംഗ് ബെഡ്", cat: "bed", price: 1200, w: 68, d: 72, h: 42, lie: [[-15, 0, 18], [15, 0, 18]] },
    tea: { ml: "ടീപ്പോയ്", cat: "table", price: 90, w: 34, d: 20, h: 13 },
    desk: { ml: "പഠനമേശ", cat: "table", price: 250, w: 40, d: 36, h: 25, seat: [[0, 9, 14, 2]] },
    dine: { ml: "ഊണുമേശ", cat: "table", price: 500, w: 58, d: 64, h: 28, seat: [[-14, -23, 14, 0], [14, -23, 14, 0], [-14, 23, 14, 2], [14, 23, 14, 2]] },
    side: { ml: "ചെറിയ മേശ", cat: "table", price: 60, w: 16, d: 14, h: 16 },
    tv: { ml: "ടിവി 32″", cat: "elec", price: 400, w: 40, d: 14, h: 40, use: "tv" },
    tvb: { ml: "ടിവി 65″", cat: "elec", price: 1200, w: 74, d: 15, h: 54, use: "tv" },
    fridge: { ml: "ഫ്രിഡ്ജ്", cat: "elec", price: 600, w: 25, d: 24, h: 56, use: "eat" },
    wash: { ml: "വാഷിംഗ് മെഷീൻ", cat: "elec", price: 450, w: 21, d: 21, h: 29 },
    music: { ml: "മ്യൂസിക് സിസ്റ്റം", cat: "elec", price: 350, w: 44, d: 13, h: 32, use: "music" },
    pc: { ml: "ഗെയിമിംഗ് പിസി", cat: "elec", price: 900, w: 46, d: 40, h: 42, seat: [[0, 11, 15, 2]] },
    rug: { ml: "പരവതാനി", cat: "deco", price: 120, w: 80, d: 54, h: 0, flat: 1 },
    pai: { ml: "പുൽപ്പായ", cat: "deco", price: 30, w: 56, d: 36, h: 0, flat: 1 },
    plant: { ml: "ചെടിച്ചട്ടി", cat: "deco", price: 60, w: 15, d: 15, h: 38 },
    vilakku: { ml: "നിലവിളക്ക്", cat: "deco", price: 150, w: 13, d: 13, h: 30 },
    lamp: { ml: "സ്റ്റാൻഡ് ലാമ്പ്", cat: "deco", price: 130, w: 14, d: 14, h: 50 },
    shelf: { ml: "പുസ്തക അലമാര", cat: "deco", price: 220, w: 38, d: 13, h: 64 },
    ward: { ml: "വസ്ത്ര അലമാര", cat: "deco", price: 350, w: 46, d: 20, h: 68, use: "dress" },
    fish: { ml: "അക്വേറിയം", cat: "deco", price: 500, w: 38, d: 16, h: 42 },
    aana: { ml: "തടി ആന", cat: "deco", price: 300, w: 24, d: 14, h: 26 },
    clock: { ml: "ക്ലോക്ക്", cat: "wall", price: 80, w: 14, y: 72, wall: 1 },
    pboat: { ml: "ചിത്രം: കായൽ", cat: "wall", price: 100, w: 34, y: 60, wall: 1 },
    pelep: { ml: "ചിത്രം: ആന", cat: "wall", price: 100, w: 26, y: 60, wall: 1 },
    pkath: { ml: "ചിത്രം: കഥകളി", cat: "wall", price: 140, w: 24, y: 60, wall: 1 },
    netti: { ml: "നെറ്റിപ്പട്ടം", cat: "wall", price: 260, w: 20, y: 60, wall: 1 },
    mirror: { ml: "കണ്ണാടി", cat: "wall", price: 110, w: 18, y: 54, wall: 1 },
  };
  const PAINT = [["#f2ead6", "ക്രീം"], ["#cfe3d2", "ഇളം പച്ച"], ["#c9dcea", "ഇളം നീല"], ["#f3d3c0", "പീച്ച്"], ["#e8d9a0", "മഞ്ഞ"], ["#d9cfe6", "വയലറ്റ്"], ["#b9675a", "ചെങ്കൽ"]], PAINT_COST = 50;
  const FLOORS = ["ചുവന്ന ഓക്സൈഡ്", "വെള്ള ടൈൽ", "തടി", "ആത്തംകുടി ടൈൽ"], FLOOR_COST = 150;
  const START = [["chair", -200, 60, 1], ["chair", -200, 95, 1], ["side", -200, 78, 1], ["cot", 205, 60, 0], ["pai", 130, 110, 0]];

  // a point (a, b) of a thing turned r quarter turns, front = +b
  const turn = (a, b, r) => (r === 0 ? [a, b] : r === 1 ? [b, -a] : r === 2 ? [-a, -b] : [-b, a]);
  const box = (it) => { const q = ITEMS[it[0]], w = it[3] % 2 ? q.d : q.w, d = it[3] % 2 ? q.w : q.d; return [it[1] - w / 2, it[2] - d / 2, it[1] + w / 2, it[2] + d / 2]; };
  const hit = (a, b, m) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
  // hang something: the nearest free stretch of wall, or null
  function snap(k, u, v, front) {      // front: only walls you can see while arranging
    const w = ITEMS[k].w; let best = null, bd = 90;
    for (const F of FACES) { if (F[3] - F[2] < w + 2 || front && F[4] === 2) continue; const along = F[0] === "v" ? u : v, off = Math.abs((F[0] === "v" ? v : u) - F[1]), t = Math.max(F[2] + w / 2 + 1, Math.min(F[3] - w / 2 - 1, along)), d = off + Math.abs(t - along) * 1.5; if (d < bd) { bd = d; best = F[0] === "v" ? [k, Math.round(t), F[1], F[4]] : [k, F[1], Math.round(t), F[4]]; } }
    return best;
  }
  // may this stand here? skip: its own place in the list while it is being moved
  function fits(items, it, skip) {
    const q = ITEMS[it[0]]; if (!q || ![0, 1, 2, 3].includes(it[3]) || !Number.isFinite(it[1]) || !Number.isFinite(it[2])) return false;
    if (q.wall) { const s = snap(it[0], it[1], it[2]); if (!s || s[1] !== it[1] || s[2] !== it[2] || s[3] !== it[3]) return false; return !items.some((o, i) => i !== skip && ITEMS[o[0]].wall && o[3] === it[3] && Math.hypot(o[1] - it[1], o[2] - it[2]) < (ITEMS[o[0]].w + q.w) / 2 + 2); }
    const b = box(it); if (b[0] < -W + 1 || b[2] > W - 1 || b[1] < -D + 1 || b[3] > D - 1) return false;
    if (WALLS.some((w) => hit(b, w, 0)) || FIXED.some((w) => hit(b, w, 0))) return false; if (q.flat) return !items.some((o, i) => i !== skip && ITEMS[o[0]].flat && hit(b, box(o), -1));
    if (KEEP.some((w) => hit(b, w, 0))) return false;
    return !items.some((o, i) => { const p = ITEMS[o[0]]; return i !== skip && !p.wall && !p.flat && hit(b, box(o), 0); });
  }
  const solids = (items) => { const L = [...WALLS, ...FIXED]; for (const it of items || []) { const q = ITEMS[it[0]]; if (q && !q.wall && !q.flat) L.push(box(it)); } return L; };
  const free = (S, u, v) => Math.abs(u) <= W - R && Math.abs(v) <= D - R && !S.some((b) => { const x = Math.max(b[0], Math.min(b[2], u)), y = Math.max(b[1], Math.min(b[3], v)); return (u - x) * (u - x) + (v - y) * (v - y) < R * R; });
  // the nearest place to stand
  function stand(S, u, v) { if (free(S, u, v)) return [u, v]; for (let r = 6; r < 460; r += 6) for (let i = 0, n = 8 + (r >> 2); i < n; i++) { const a = i / n * Math.PI * 2 + 0.8, x = u + Math.cos(a) * r, y = v + Math.sin(a) * r; if (free(S, x, y)) return [x, y]; } return IN; }
  // map.homes: Map of house number -> solids, kept up to date by whoever runs the map
  function step(map, o, mx, my, dt, mul) {
    const i = o.lv - LV, H = at(i), S = (map.homes && map.homes.get(i)) || solids([]), len = Math.hypot(mx, my), sp = SK.C.SPEED * 0.6 * (mul || 1) * dt / Math.max(1, len);
    let u = o.x - H.x, v = o.y - H.y; const du = mx * sp, dv = my * sp;
    if (!free(S, u, v)) [u, v] = stand(S, u, v); else if (free(S, u + du, v + dv)) { u += du; v += dv; } else if (free(S, u + du, v)) u += du; else if (free(S, u, v + dv)) v += dv;
    return { x: H.x + u, y: H.y + v, lv: o.lv };
  }
  // where somebody sits or lies: { u, v, h, a, lie }
  function seatOf(it, s) { const q = it && ITEMS[it[0]], S = q && (q.seat || q.lie || [])[s]; if (!S) return null; const [a, b] = turn(S[0], S[1], it[3]), [fx, fy] = turn(0, 1, (it[3] + (S[3] || 0)) % 4); return { u: it[1] + a, v: it[2] + b, h: S[2], a: Math.atan2(fy, fx), lie: q.lie ? 1 : 0 }; }
  SK.HOME = { W, D, R, LV, MAX, at, WALLS, FIXED, KEEP, FACES, DOOR, IN, CATS, ITEMS, PAINT, PAINT_COST, FLOORS, FLOOR_COST, START, turn, box, snap, fits, solids, free, stand, step, seatOf };
});
