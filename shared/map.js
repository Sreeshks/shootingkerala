/* Shared between server (Node) and browser.
   Game constants, all maps, and collision helpers.
   Every helper takes the map as its first argument. */
(function (root) {
  "use strict";

  const C = {
    PLAYER_R: 18,
    SPEED: 230,
    MAX_HP: 100,
    RESPAWN_MS: 5000,
    SHIELD_MS: 2000,
    MATCH_MS: 5 * 60 * 1000,
    RESULTS_MS: 15000,
    MAX_PLAYERS: 10,
    KILL_POINTS: 100,
    KILL_COINS: 10,
    LEADER_BONUS: 20,
    STREAK_BONUS: { 3: 20, 5: 50 },
    TICK_HZ: 30,
    SNAP_HZ: 20,
    MANGO_EVERY_MS: 30000,
    MANGO_HEAL: 25,
  };

  // price in coins (0 = free). pellets > 1 = shotgun spread; boom = explodes with this radius
  const WEAPONS = {
    pistol:  { id: "pistol",  name: "Pistol",      ml: "പിസ്റ്റൾ",   emoji: "🔫", price: 0,    dmg: 20, interval: 330,  mag: 12, reload: 1500, speed: 950,  range: 760,  spread: 0.035, desc: "Reliable starter gun" },
    chappal: { id: "chappal", name: "Chappal",     ml: "ചെരുപ്പ്",   emoji: "🩴", price: 50,   dmg: 35, interval: 650,  mag: 2,  reload: 1100, speed: 650,  range: 460,  spread: 0.02,  desc: "Throw your slipper. Hurts more than you think" },
    smg:     { id: "smg",     name: "SMG",         ml: "എസ്.എം.ജി",  emoji: "🔫", price: 150,  dmg: 12, interval: 95,   mag: 30, reload: 1900, speed: 1000, range: 650,  spread: 0.09,  desc: "Sprays bullets fast, short range" },
    shotgun: { id: "shotgun", name: "Shotgun",     ml: "ഷോട്ട്ഗൺ",  emoji: "💥", price: 250,  dmg: 9,  interval: 800,  mag: 6,  reload: 2200, speed: 900,  range: 420,  spread: 0.2, pellets: 6, desc: "6 pellets. Deadly up close" },
    rifle:   { id: "rifle",   name: "Rifle",       ml: "റൈഫിൾ",     emoji: "🎯", price: 400,  dmg: 25, interval: 190,  mag: 24, reload: 2000, speed: 1150, range: 900,  spread: 0.04,  desc: "Strong all-rounder" },
    thenga:  { id: "thenga",  name: "Thenga Bomb", ml: "തേങ്ങാ ബോംബ്", emoji: "🥥", price: 500, dmg: 70, interval: 1500, mag: 3,  reload: 2500, speed: 600,  range: 520,  spread: 0.02, boom: 120, desc: "Throw a coconut that explodes" },
    sniper:  { id: "sniper",  name: "Sniper",      ml: "സ്നൈപ്പർ",   emoji: "🔭", price: 700,  dmg: 90, interval: 1300, mag: 5,  reload: 2600, speed: 1800, range: 1600, spread: 0.004, desc: "One shot, almost one kill" },
    chakka:  { id: "chakka",  name: "Chakka Bomb", ml: "ചക്ക ബോംബ്", emoji: "🍈", price: 1000, dmg: 100, interval: 2500, mag: 2, reload: 3000, speed: 480,  range: 400,  spread: 0.02, boom: 170, desc: "Heavy jackfruit. Huge blast" },
  };

  // outfits are looks only (no power). Colours used by the 3D model.
  const OUTFITS = {
    mundu:     { id: "mundu",     name: "Mundu & banian",  ml: "മുണ്ട്",        emoji: "🤍", price: 0,    top: "#f4f1e6", bottom: "#f4f1e6", border: "#c9962b", desc: "Classic white mundu with a gold border" },
    lungi:     { id: "lungi",     name: "Lungi",           ml: "ലുങ്കി",        emoji: "🟦", price: 100,  top: "#f4f1e6", bottom: "#2d5fa8", check: "#16386e", border: "#16386e", desc: "Blue checked lungi" },
    jersey:    { id: "jersey",    name: "Football jersey", ml: "ജേഴ്സി",        emoji: "⚽", price: 200,  top: "#f5d000", bottom: "#1f4fa3", border: "#1f4fa3", shorts: true, desc: "Yellow jersey, blue shorts" },
    police:    { id: "police",    name: "Kerala Police",   ml: "പോലീസ്",       emoji: "👮", price: 300,  top: "#b59a5b", bottom: "#a88d50", border: "#5b4a24", cap: "#2a3a6b", belt: true, desc: "Khaki uniform with a cap" },
    fisher:    { id: "fisher",    name: "Fisherman",       ml: "മീൻപിടുത്തക്കാരൻ", emoji: "🎣", price: 300, top: "#c94b3a", bottom: "#e07b2e", border: "#7a3a14", headband: true, desc: "Orange lungi and a towel tied on the head" },
    kasavu:    { id: "kasavu",    name: "Kasavu & neriyathu", ml: "കസവ്",       emoji: "✨", price: 600,  top: "#fbf6e6", bottom: "#fbf6e6", border: "#e0b23a", shawl: "#e0b23a", desc: "Festival white with a wide gold kasavu" },
    kathakali: { id: "kathakali", name: "Kathakali",       ml: "കഥകളി",        emoji: "🎭", price: 1500, top: "#c8302a", bottom: "#fbf6e6", border: "#c8302a", face: "#2f9e4a", crown: true, skirt: true, desc: "Green face paint, big crown and the full skirt" },
  };
  const EXTRAS = { glasses: { id: "glasses", name: "Cooling glass", ml: "കൂളിങ് ഗ്ലാസ്", emoji: "😎", price: 80, desc: "Looks cool on every outfit" } };

  const DISTRICTS = [
    "Thiruvananthapuram", "Kollam", "Pathanamthitta", "Alappuzha", "Kottayam", "Idukki", "Ernakulam",
    "Thrissur", "Palakkad", "Malappuram", "Kozhikode", "Wayanad", "Kannur", "Kasaragod",
  ];

  function segDistRaw(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
    let t = l2 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  }

  // zone types: how the ground behaves
  const ZONE = {
    paddy: { speed: 0.68 },
    tea: { speed: 0.8 },
    water: { speed: 0.45, swim: true },
    bridge: { speed: 1 },
  };

  // house walls with doorways
  function house(x, y, w, h, doors = "bl", t = 24, gap = 110) {
    const out = [];
    const side = (has, horiz, x0, y0, len) => {
      if (!has) { out.push(horiz ? { x: x0, y: y0, w: len, h: t, kind: "house" } : { x: x0, y: y0, w: t, h: len, kind: "house" }); return; }
      const a = (len - gap) / 2;
      if (horiz) { out.push({ x: x0, y: y0, w: a, h: t, kind: "house" }, { x: x0 + a + gap, y: y0, w: len - a - gap, h: t, kind: "house" }); }
      else { out.push({ x: x0, y: y0, w: t, h: a, kind: "house" }, { x: x0, y: y0 + a + gap, w: t, h: len - a - gap, kind: "house" }); }
    };
    side(doors.includes("t"), true, x, y, w);
    side(doors.includes("b"), true, x, y + h - t, w);
    side(doors.includes("l"), false, x, y + t, h - 2 * t);
    side(doors.includes("r"), false, x + w - t, y + t, h - 2 * t);
    return out;
  }
  const coco = (list) => list.map(([x, y]) => ({ x, y, r: 15, canopy: 72, kind: "coconut" }));
  const mango = (x, y) => ({ x, y, r: 26, canopy: 112, kind: "mango" });
  const euca = (list) => list.map(([x, y]) => ({ x, y, r: 11, canopy: 50, kind: "euca" }));

  // =====================================================================
  // GRAMAM — the village (free)
  // =====================================================================
  const GRAMAM = {
    id: "gramam", name: "Gramam", ml: "ഗ്രാമം", price: 0,
    desc: "Village with a paddy field, temple-style pond, old tharavadu and the tea shop.",
    world: { w: 2400, h: 1600 },
    theme: { grass: "#5c9a48", outer: "#4f8a3f", sky: "#cfe9f3", fog: [700, 2600], swatch: ["#5c9a48", "#86b85a", "#4b9cbf"] },
    zones: [
      { type: "paddy", shape: "rect", x: 80, y: 80, w: 760, h: 520 },
      { type: "water", shape: "ellipse", cx: 520, cy: 1160, rx: 270, ry: 170 },
    ],
    roads: [{ x: 0, y: 660, w: 2400, h: 80 }],
    floors: [{ x: 1700, y: 120, w: 550, h: 440, kind: "redoxide" }, { x: 2040, y: 230, w: 120, h: 120, kind: "courtyard" }],
    rects: [
      { x: 1700, y: 120, w: 550, h: 24, kind: "house" },
      { x: 1700, y: 536, w: 200, h: 24, kind: "house" },
      { x: 2010, y: 536, w: 240, h: 24, kind: "house" },
      { x: 1700, y: 120, w: 24, h: 150, kind: "house" },
      { x: 1700, y: 380, w: 24, h: 180, kind: "house" },
      { x: 2226, y: 120, w: 24, h: 440, kind: "house" },
      { x: 1960, y: 144, w: 24, h: 150, kind: "house" },
      { x: 1960, y: 400, w: 24, h: 136, kind: "house" },
      { x: 1100, y: 830, w: 230, h: 140, kind: "shop", sign: ["ചായക്കട", "CHAYAKADA"] },
      { x: 1115, y: 990, w: 200, h: 18, kind: "bench" },
      { x: 920, y: 260, w: 24, h: 220, kind: "laterite" },
      { x: 1320, y: 1110, w: 230, h: 24, kind: "laterite" },
      { x: 640, y: 880, w: 210, h: 24, kind: "laterite" },
      { x: 2020, y: 860, w: 24, h: 230, kind: "laterite" },
      { x: 1420, y: 470, w: 190, h: 24, kind: "laterite" },
      { x: 260, y: 1440, w: 220, h: 24, kind: "laterite" },
      { x: 1180, y: 1360, w: 24, h: 160, kind: "laterite" },
      { x: 1560, y: 1300, w: 74, h: 46, kind: "auto", color: "#f4c430" },
      { x: 1665, y: 1320, w: 74, h: 46, kind: "auto", color: "#2f9e5b" },
      { x: 1770, y: 1290, w: 74, h: 46, kind: "auto", color: "#f4c430" },
    ],
    trees: [
      ...coco([[1960, 1180], [2100, 1150], [2250, 1200], [1900, 1340], [2050, 1310], [2200, 1360], [2320, 1460], [1980, 1480], [2130, 1500],
        [200, 960], [860, 1060], [880, 1290], [140, 1300], [900, 120], [880, 560], [1240, 180], [1600, 760], [1460, 940], [720, 1500], [1050, 1520], [1580, 120], [2330, 760]]),
      mango(300, 790), mango(1250, 330),
    ],
    props: [
      { kind: "pillar", x: 2040, y: 230 }, { kind: "pillar", x: 2160, y: 230 }, { kind: "pillar", x: 2040, y: 350 }, { kind: "pillar", x: 2160, y: 350 },
      { kind: "thulasi", x: 2100, y: 290 },
      { kind: "steps", x: 520, y: 990, w: 140 },
    ],
    spawns: [[180, 700], [600, 700], [1000, 700], [1450, 700], [1900, 700], [2300, 700], [1840, 330], [2100, 330], [1000, 1250], [1400, 1250], [2300, 1050], [600, 1450], [450, 300], [1150, 560], [1700, 1050], [2250, 1560]],
    labels: [
      [460, 340, "Padam"], [520, 1160, "Kulam"], [1975, 460, "Tharavadu"], [1215, 800, "Chayakada"], [1700, 1250, "Auto stand"],
      [2120, 1420, "Thengin thoppu"], [300, 690, "Mavu"], [1250, 230, "Mavu"], [1200, 700, "Road"],
    ],
  };

  // =====================================================================
  // KAYAL — Alappuzha backwaters
  // =====================================================================
  const kayalTrees = [];
  for (let x = 80; x < 2400; x += 170) {
    if (Math.abs(x - 615) < 90 || Math.abs(x - 1755) < 90 || Math.abs(x - 1210) < 130) continue;
    kayalTrees.push([x, 600], [x + 60, 985]);
  }
  const KAYAL = {
    id: "kayal", name: "Kayal", ml: "കായൽ", price: 300,
    desc: "Alappuzha backwaters. Fight over two bridges, hide behind houseboats, cross the Kuttanad paddy.",
    world: { w: 2400, h: 1600 },
    theme: { grass: "#55984a", outer: "#4a8a40", sky: "#d6ecf2", fog: [700, 2700], swatch: ["#55984a", "#3d86a8", "#86b85a"] },
    zones: [
      { type: "water", shape: "rect", x: -20, y: 640, w: 2440, h: 300 },
      { type: "bridge", shape: "rect", x: 560, y: 630, w: 110, h: 320 },
      { type: "bridge", shape: "rect", x: 1700, y: 630, w: 110, h: 320 },
      { type: "bridge", shape: "rect", x: 1120, y: 620, w: 180, h: 90 },
      { type: "paddy", shape: "rect", x: 200, y: 1080, w: 900, h: 420 },
      { type: "paddy", shape: "rect", x: 1350, y: 1100, w: 700, h: 380 },
    ],
    roads: [{ x: 0, y: 520, w: 2400, h: 60 }, { x: 0, y: 1010, w: 2400, h: 50 }],
    floors: [
      { x: 560, y: 630, w: 110, h: 320, kind: "wood" }, { x: 1700, y: 630, w: 110, h: 320, kind: "wood" },
      { x: 1120, y: 560, w: 180, h: 150, kind: "wood" },
      { x: 250, y: 160, w: 320, h: 240, kind: "redoxide" }, { x: 1700, y: 140, w: 360, h: 250, kind: "redoxide" }, { x: 2080, y: 1110, w: 280, h: 260, kind: "redoxide" },
    ],
    rects: [
      // bridge railings
      { x: 560, y: 650, w: 10, h: 280, kind: "rail" }, { x: 660, y: 650, w: 10, h: 280, kind: "rail" },
      { x: 1700, y: 650, w: 10, h: 280, kind: "rail" }, { x: 1800, y: 650, w: 10, h: 280, kind: "rail" },
      // kettuvallam (houseboats) moored in the kayal
      { x: 140, y: 700, w: 270, h: 92, kind: "boat" }, { x: 900, y: 820, w: 280, h: 92, kind: "boat" },
      { x: 1330, y: 680, w: 250, h: 88, kind: "boat" }, { x: 2000, y: 790, w: 270, h: 92, kind: "boat" },
      // boat jetty shop
      { x: 1100, y: 400, w: 220, h: 120, kind: "shop", sign: ["ബോട്ട് ജെട്ടി", "BOAT JETTY"] },
      { x: 1130, y: 540, w: 160, h: 16, kind: "bench" },
      // houses
      ...house(250, 160, 320, 240, "bl"),
      ...house(1700, 140, 360, 250, "br"),
      ...house(2080, 1110, 280, 260, "tl"),
      // laterite walls
      { x: 800, y: 250, w: 24, h: 200, kind: "laterite" }, { x: 1450, y: 300, w: 180, h: 24, kind: "laterite" },
      { x: 2200, y: 430, w: 140, h: 24, kind: "laterite" }, { x: 1200, y: 1150, w: 24, h: 220, kind: "laterite" },
      { x: 600, y: 1530, w: 260, h: 24, kind: "laterite" }, { x: 1700, y: 1520, w: 220, h: 24, kind: "laterite" },
      { x: 50, y: 1150, w: 24, h: 200, kind: "laterite" },
    ],
    trees: [...coco(kayalTrees), ...coco([[100, 100], [700, 80], [1000, 160], [2300, 100], [1550, 460], [2300, 1520], [140, 1540], [1250, 1500]]),
      mango(560, 330), mango(1230, 1290), mango(2250, 300)],
    props: [],
    spawns: [[120, 480], [450, 470], [950, 470], [1400, 470], [2000, 470], [2330, 480], [400, 280], [1880, 270], [1000, 1030], [300, 1040], [1500, 1040], [2250, 1040], [700, 1480], [1300, 1560], [2000, 1560], [2220, 1240]],
    labels: [
      [1200, 870, "Kayal"], [615, 600, "Palam"], [1755, 600, "Palam"], [1210, 380, "Boat jetty"], [275, 690, "Kettuvallam"],
      [650, 1290, "Kuttanad padam"], [1700, 1290, "Padam"], [410, 280, "Veedu"], [1880, 265, "Veedu"], [2220, 1240, "Veedu"],
    ],
  };

  // =====================================================================
  // MUNNAR — tea estate in the hills
  // =====================================================================
  const munnarRects = [];
  // tea hedges in rows with gaps to walk through
  function hedgeRows(x, y, w, h, step = 95) {
    let row = 0;
    for (let yy = y + 40; yy < y + h - 20; yy += step, row++) {
      const gapAt = row % 2 ? [0.3, 0.72] : [0.5];
      let start = x + 20;
      for (const g of gapAt) {
        const gx = x + w * g;
        munnarRects.push({ x: start, y: yy, w: gx - 45 - start, h: 26, kind: "hedge" });
        start = gx + 45;
      }
      munnarRects.push({ x: start, y: yy, w: x + w - 20 - start, h: 26, kind: "hedge" });
    }
  }
  hedgeRows(80, 80, 1000, 600);
  hedgeRows(1300, 960, 1000, 560);
  hedgeRows(100, 1040, 820, 480);
  const MUNNAR = {
    id: "munnar", name: "Munnar", ml: "മൂന്നാർ", price: 600,
    desc: "Misty tea estate. Use the tea hedges as cover, take the bungalow, watch the lake.",
    world: { w: 2400, h: 1600 },
    theme: { grass: "#4f8f45", outer: "#457f3d", sky: "#dfe8ec", fog: [380, 1900], swatch: ["#3f7f3a", "#2f6a30", "#dfe8ec"] },
    zones: [
      { type: "tea", shape: "rect", x: 80, y: 80, w: 1000, h: 600 },
      { type: "tea", shape: "rect", x: 1300, y: 960, w: 1000, h: 560 },
      { type: "tea", shape: "rect", x: 100, y: 1040, w: 820, h: 480 },
      { type: "water", shape: "ellipse", cx: 2060, cy: 560, rx: 230, ry: 125 },
    ],
    roads: [{ x: 0, y: 800, w: 2400, h: 70 }, { x: 1120, y: 0, w: 60, h: 800 }, { x: 1000, y: 870, w: 60, h: 730 }],
    floors: [{ x: 1250, y: 120, w: 460, h: 340, kind: "wood" }],
    rects: [
      ...munnarRects,
      ...house(1250, 120, 460, 340, "bl"),
      { x: 1470, y: 144, w: 24, h: 150, kind: "house" },
      { x: 1260, y: 580, w: 260, h: 150, kind: "shop", sign: ["തേയില ഫാക്ടറി", "TEA FACTORY"] },
      { x: 1540, y: 600, w: 60, h: 40, kind: "crate" }, { x: 1560, y: 660, w: 50, h: 50, kind: "crate" },
      { x: 1830, y: 880, w: 30, h: 28, kind: "stone" },
      { x: 1950, y: 300, w: 200, h: 24, kind: "stone" }, { x: 2280, y: 180, w: 24, h: 200, kind: "stone" },
      { x: 1200, y: 1000, w: 24, h: 200, kind: "stone" }, { x: 600, y: 760, w: 200, h: 24, kind: "stone" },
      { x: 1700, y: 760, w: 70, h: 44, kind: "auto", color: "#2f6fb0" },
    ],
    trees: [
      ...euca([[60, 760], [300, 740], [520, 900], [880, 930], [1240, 900], [1500, 890], [1950, 900], [2250, 900],
        [1160, 60], [1100, 300], [1100, 560], [1800, 120], [2150, 120], [2350, 700], [1800, 700], [2300, 1560], [1250, 1560], [60, 1560], [960, 1560], [960, 1100]]),
      mango(1900, 420), mango(1150, 1300),
    ],
    props: [],
    spawns: [[100, 835], [500, 835], [900, 835], [1350, 835], [1850, 835], [2300, 835], [1150, 220], [1600, 380], [1950, 200], [2300, 1000], [1030, 1300], [1030, 1000], [600, 720], [1150, 720], [1350, 1545], [2345, 460]],
    labels: [
      [580, 380, "Thottam"], [1800, 1240, "Thottam"], [510, 1280, "Thottam"], [1480, 290, "Bungalow"], [1390, 560, "Tea factory"],
      [2060, 560, "Thadakam"], [1200, 835, "Road"],
    ],
  };


  // =====================================================================
  // RACE — vehicles and the Kerala Circuit track
  // =====================================================================
  const VEHICLES = {
    auto:   { id: "auto",   name: "Auto rickshaw", ml: "ഓട്ടോ",   emoji: "🛺", max: 520, accel: 430, turn: 2.6, grip: 0.86, r: 26, mass: 1.2, desc: "Balanced and easy to drive" },
    bike:   { id: "bike",   name: "Classic bike",  ml: "ബൈക്ക്",  emoji: "🏍️", max: 640, accel: 470, turn: 2.8, grip: 0.74, r: 20, mass: 0.8, desc: "Fastest top speed, slides in corners" },
    scooty: { id: "scooty", name: "Scooty",        ml: "സ്കൂട്ടി", emoji: "🛵", max: 480, accel: 640, turn: 3.1, grip: 0.9,  r: 18, mass: 0.7, desc: "Quickest start, low top speed" },
    jeep:   { id: "jeep",   name: "Hill jeep",     ml: "ജീപ്പ്",   emoji: "🚙", max: 560, accel: 420, turn: 2.5, grip: 0.97, r: 30, mass: 1.7, desc: "Grips corners like it's on a Munnar ghat" },
    bus:    { id: "bus",    name: "KSRTC bus",     ml: "ബസ്",     emoji: "🚌", max: 470, accel: 300, turn: 1.9, grip: 0.95, r: 44, mass: 3.6, desc: "Slow, but pushes everyone out of the way" },
  };
  const RACE = { LAPS: 3, COUNTDOWN_MS: 5000, AFTER_FIRST_MS: 30000, MAX_MS: 6 * 60 * 1000, COINS: [50, 30, 20], FINISH_COINS: 10, OFFTRACK: 0.55, WATER: 0.3 };

  // closed Catmull-Rom spline through the control points, sampled about every `stepLen` px
  function buildTrack(points, width, startAt = null, stepLen = 30) {
    const n = points.length, dense = [];
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const steps = Math.max(2, Math.round(segLen / stepLen));
      for (let k = 0; k < steps; k++) {
        const t = k / steps, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    // rotate so the start line (first dense point) is nearest to `startAt`
    if (startAt) {
      let bi = 0, bd = Infinity;
      dense.forEach((p, i) => { const d = Math.hypot(p[0] - startAt[0], p[1] - startAt[1]); if (d < bd) { bd = d; bi = i; } });
      dense.push(...dense.splice(0, bi));
    }
    const cps = [];
    for (let i = 0; i < dense.length; i += 6) cps.push(i);
    return { points, width, dense, cps };
  }

  let rseed = 4242;
  const rrand = () => ((rseed = (rseed * 16807) % 2147483647) / 2147483647);

  const circuitTrack = buildTrack([
    [500, 300], [1500, 260], [2400, 300], [2720, 480], [2760, 820], [2540, 1020], [2700, 1300], [2520, 1640],
    [1700, 1720], [900, 1720], [420, 1600], [280, 1250], [560, 1020], [1000, 1120], [1300, 900], [1000, 700], [450, 640], [300, 450],
  ], 150, [1150, 270]);
  const CIRCUIT = {
    id: "circuit", name: "Kerala Circuit", ml: "കേരള സർക്യൂട്ട്", price: 0, race: true,
    desc: "3 laps past paddy fields, a canal bridge, the chayakada hairpin and the backwaters.",
    world: { w: 3000, h: 2000 },
    theme: { grass: "#5c9a48", outer: "#4f8a3f", sky: "#cfe9f3", fog: [900, 3200], swatch: ["#5c9a48", "#555", "#4b9cbf"] },
    track: circuitTrack,
    zones: [
      { type: "water", shape: "rect", x: -20, y: 1850, w: 3040, h: 170 },
      { type: "water", shape: "rect", x: 1950, y: 1500, w: 150, h: 360 },
      { type: "bridge", shape: "rect", x: 1950, y: 1600, w: 150, h: 200 },
      { type: "paddy", shape: "rect", x: 1500, y: 450, w: 850, h: 420 },
      { type: "paddy", shape: "rect", x: 1500, y: 1100, w: 780, h: 380 },
    ],
    roads: [], floors: [{ x: 1950, y: 1600, w: 150, h: 200, kind: "wood" }],
    rects: [
      { x: 1060, y: 1300, w: 230, h: 140, kind: "shop", sign: ["ചായക്കട", "CHAYAKADA"] },
      { x: 1075, y: 1460, w: 200, h: 18, kind: "bench" },
      ...house(620, 1300, 300, 220, "tr"),
      { x: 2900, y: 900, w: 24, h: 300, kind: "laterite" }, { x: 1400, y: 1000, w: 24, h: 160, kind: "laterite" },
      { x: 800, y: 860, w: 200, h: 24, kind: "laterite" }, { x: 60, y: 900, w: 24, h: 300, kind: "laterite" },
      { x: 1700, y: 110, w: 74, h: 46, kind: "auto", color: "#f4c430" }, { x: 1800, y: 100, w: 74, h: 46, kind: "auto", color: "#2f9e5b" },
    ],
    trees: [mango(1250, 560), mango(1420, 1330)],
    props: [],
    spawns: [],
    labels: [[1150, 170, "Start"], [1215, 1270, "Chayakada"], [700, 1100, "Hairpin"], [2025, 1560, "Canal palam"], [1500, 1930, "Kayal"],
      [1900, 660, "Padam"], [1900, 1290, "Padam"], [2780, 1150, "Chicane"]],
  };
  // bridge rails where the track crosses the canal
  {
    const near = circuitTrack.dense.reduce((b, p) => (Math.abs(p[0] - 2025) < Math.abs(b[0] - 2025) && p[1] > 1400 ? p : b), [0, 0]);
    const off = circuitTrack.width / 2 + 14;
    CIRCUIT.rects.push({ x: 1950, y: near[1] - off - 6, w: 150, h: 12, kind: "rail" }, { x: 1950, y: near[1] + off - 6, w: 150, h: 12, kind: "rail" });
  }

  // coconut trees lining the circuit (deterministic, so server and browser agree)
  {
    const t = circuitTrack, dense = t.dense, placed = [];
    const onTrackRaw = (x, y, extra) => { for (let i = 0; i < dense.length; i++) { const a = dense[i], b = dense[(i + 1) % dense.length]; if (segDistRaw(x, y, a[0], a[1], b[0], b[1]) < t.width / 2 + extra) return true; } return false; };
    for (let i = 0; i < dense.length; i += 4) {
      const a = dense[i], b = dense[(i + 1) % dense.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      for (const side of [1, -1]) {
        if (rrand() < 0.35) continue;
        const off = t.width / 2 + 70 + rrand() * 80;
        const x = a[0] - (dy / l) * off * side, y = a[1] + (dx / l) * off * side;
        if (x < 40 || y < 40 || x > CIRCUIT.world.w - 40 || y > CIRCUIT.world.h - 40) continue;
        if (onTrackRaw(x, y, 45)) continue;
        if (CIRCUIT.zones.some((z) => z.type === "water" && x > z.x - 30 && x < z.x + z.w + 30 && y > z.y - 30 && y < z.y + z.h + 30)) continue;
        if (CIRCUIT.rects.some((r) => x > r.x - 40 && x < r.x + r.w + 40 && y > r.y - 40 && y < r.y + r.h + 40)) continue;
        if (placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < 90)) continue;
        placed.push([Math.round(x), Math.round(y)]);
      }
    }
    CIRCUIT.trees.push(...coco(placed));
  }

  const MAPS = { gramam: GRAMAM, kayal: KAYAL, munnar: MUNNAR };
  const RACE_MAPS = { circuit: CIRCUIT };
  const MAP_LIST = [GRAMAM, KAYAL, MUNNAR];
  for (const m of [...MAP_LIST, CIRCUIT]) m.mangoTrees = m.trees.filter((t) => t.kind === "mango");
  const getMap = (id) => MAPS[id] || RACE_MAPS[id] || GRAMAM;

  // ---------------- helpers ----------------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function inZone(z, x, y) {
    if (z.shape === "ellipse") { const dx = (x - z.cx) / z.rx, dy = (y - z.cy) / z.ry; return dx * dx + dy * dy < 1; }
    return x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h;
  }
  // top-most zone under a point (later zones win, so bridges sit over water)
  function zoneAt(map, x, y) {
    for (let i = map.zones.length - 1; i >= 0; i--) if (inZone(map.zones[i], x, y)) return map.zones[i];
    return null;
  }
  function inWater(map, x, y) { const z = zoneAt(map, x, y); return !!(z && ZONE[z.type].swim); }
  function speedFactor(map, x, y) { const z = zoneAt(map, x, y); return z ? ZONE[z.type].speed : 1; }

  function resolveCircle(map, x, y, r) {
    for (let iter = 0; iter < 2; iter++) {
      for (const b of map.rects) {
        const nx = clamp(x, b.x, b.x + b.w), ny = clamp(y, b.y, b.y + b.h);
        const dx = x - nx, dy = y - ny, d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          if (d2 === 0) {
            const left = x - b.x, right = b.x + b.w - x, top = y - b.y, bottom = b.y + b.h - y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) x = b.x - r; else if (m === right) x = b.x + b.w + r;
            else if (m === top) y = b.y - r; else y = b.y + b.h + r;
          } else { const d = Math.sqrt(d2); x = nx + (dx / d) * r; y = ny + (dy / d) * r; }
        }
      }
      for (const t of map.trees) {
        const dx = x - t.x, dy = y - t.y, rr = r + t.r, d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0) { const d = Math.sqrt(d2); x = t.x + (dx / d) * rr; y = t.y + (dy / d) * rr; }
      }
    }
    return { x: clamp(x, r, map.world.w - r), y: clamp(y, r, map.world.h - r) };
  }

  function step(map, x, y, mx, my, dt, speedMul = 1) {
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const sp = C.SPEED * speedFactor(map, x, y) * speedMul;
    return resolveCircle(map, x + mx * sp * dt, y + my * sp * dt, C.PLAYER_R);
  }

  function blocksBullet(map, x, y) {
    if (x < 0 || y < 0 || x > map.world.w || y > map.world.h) return true;
    for (const b of map.rects) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
    for (const t of map.trees) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy < t.r * t.r) return true; }
    return false;
  }

  function lineClear(map, x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 10);
    for (let i = 1; i < n; i++) { const t = i / n; if (blocksBullet(map, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false; }
    return true;
  }

  function segDist(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
    let t = l2 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  }

  // distance from the track centre line (Infinity if the map has no track)
  function trackDist(map, x, y) {
    const t = map.track; if (!t) return Infinity;
    let best = Infinity;
    const d = t.dense;
    for (let i = 0; i < d.length; i++) { const a = d[i], b = d[(i + 1) % d.length]; const v = segDistRaw(x, y, a[0], a[1], b[0], b[1]); if (v < best) best = v; }
    return best;
  }
  const onTrack = (map, x, y) => trackDist(map, x, y) < map.track.width / 2 + 6;

  // one physics step for a vehicle. st: {x, y, h, vx, vy, s, veh}; returns true if it hit something
  function driveStep(map, st, th, steer, dt, skill = 1) {
    const v = VEHICLES[st.veh] || VEHICLES.auto;
    let max = v.max * skill;
    if (inWater(map, st.x, st.y)) max *= RACE.WATER;
    else if (!onTrack(map, st.x, st.y)) max *= RACE.OFFTRACK;
    if (th > 0) st.s += v.accel * th * dt;
    else if (th < 0) st.s += (st.s > 0 ? v.accel * 2.2 : v.accel * 0.6) * th * dt;
    else st.s *= 1 - 0.9 * dt;
    if (st.s > max) st.s -= Math.min(st.s - max, v.accel * 1.6 * dt);
    st.s = Math.max(-v.max * 0.3, st.s);
    const turnK = Math.max(0.25, Math.min(1, Math.abs(st.s) / 260));
    st.h += steer * v.turn * dt * turnK * Math.sign(st.s || 1);
    const fx = Math.cos(st.h), fy = Math.sin(st.h);
    const g = Math.min(1, v.grip * 9 * dt);
    st.vx += (fx * st.s - st.vx) * g;
    st.vy += (fy * st.s - st.vy) * g;
    const nx = st.x + st.vx * dt, ny = st.y + st.vy * dt;
    const pos = resolveCircle(map, nx, ny, v.r);
    const hit = Math.hypot(pos.x - nx, pos.y - ny) > 0.5;
    if (hit) { st.s *= 0.55; st.vx *= 0.55; st.vy *= 0.55; }
    st.x = pos.x; st.y = pos.y;
    return hit;
  }

  const SK = {
    C, WEAPONS, OUTFITS, EXTRAS, DISTRICTS, ZONE, MAPS, MAP_LIST, RACE_MAPS, VEHICLES, RACE, getMap, trackDist, onTrack, driveStep,
    clamp, inZone, zoneAt, inWater, speedFactor, resolveCircle, step, blocksBullet, lineClear, segDist,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SK;
  else root.SK = SK;
})(typeof self !== "undefined" ? self : this);
