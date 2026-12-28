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
    kai:     { id: "kai",     name: "Free hands",  ml: "കൈ",          emoji: "✋", price: 0, hidden: true, dmg: 8, interval: 650, mag: 99, reload: 400, speed: 1400, range: 70, spread: 0.2, melee: true, knock: 20, desc: "Nothing in your hands. Press Q for a gun" },
    pistol:  { id: "pistol",  name: "Pistol",      ml: "പിസ്റ്റൾ",   emoji: "🔫", price: 0,    dmg: 20, interval: 330,  mag: 12, reload: 1500, speed: 950,  range: 760,  spread: 0.035, desc: "Reliable starter gun" },
    chappal: { id: "chappal", name: "Chappal",     ml: "ചെരുപ്പ്",   emoji: "🩴", price: 50,   dmg: 35, interval: 650,  mag: 2,  reload: 1100, speed: 650,  range: 460,  spread: 0.02, thrown: true,  desc: "Throw your slipper. Hurts more than you think" },
    smg:     { id: "smg",     name: "SMG",         ml: "എസ്.എം.ജി",  emoji: "🔫", price: 150,  dmg: 12, interval: 95,   mag: 30, reload: 1900, speed: 1000, range: 650,  spread: 0.09,  desc: "Sprays bullets fast, short range" },
    shotgun: { id: "shotgun", name: "Shotgun",     ml: "ഷോട്ട്ഗൺ",  emoji: "💥", price: 250,  dmg: 9,  interval: 800,  mag: 6,  reload: 2200, speed: 900,  range: 420,  spread: 0.2, pellets: 6, desc: "6 pellets. Deadly up close" },
    rifle:   { id: "rifle",   name: "Rifle",       ml: "റൈഫിൾ",     emoji: "🎯", price: 400,  dmg: 25, interval: 190,  mag: 24, reload: 2000, speed: 1150, range: 900,  spread: 0.04,  desc: "Strong all-rounder" },
    thenga:  { id: "thenga",  name: "Thenga Bomb", ml: "തേങ്ങാ ബോംബ്", emoji: "🥥", price: 500, dmg: 70, interval: 1500, mag: 3,  reload: 2500, speed: 600,  range: 520,  spread: 0.02, boom: 120, thrown: true, desc: "Throw a coconut that explodes" },
    sniper:  { id: "sniper",  name: "Sniper",      ml: "സ്നൈപ്പർ",   emoji: "🔭", price: 700,  dmg: 90, interval: 1300, mag: 5,  reload: 2600, speed: 1800, range: 1600, spread: 0.004, desc: "One shot, almost one kill" },
    manga:   { id: "manga",   name: "Pacha Manga",  ml: "പച്ചമാങ്ങ",  emoji: "🥭", price: 30,  dmg: 18, interval: 380,  mag: 6,  reload: 1000, speed: 720,  range: 520,  spread: 0.03, thrown: true, desc: "Raw mangoes straight off the tree. Cheap and quick" },
    mutta:   { id: "mutta",   name: "Mutta Eru",    ml: "മുട്ടയേറ്",   emoji: "🥚", price: 80,  dmg: 14, interval: 420,  mag: 6,  reload: 1200, speed: 640,  range: 480,  spread: 0.03, boom: 45, thrown: true, desc: "Eggs that splat on everyone close by" },
    choolu:  { id: "choolu",  name: "Choolu",       ml: "ചൂല്",       emoji: "🧹", price: 100, dmg: 34, interval: 480,  mag: 99, reload: 500,  speed: 1400, range: 95,   spread: 0.15, melee: true, knock: 45, desc: "Amma's broom. Close up only, but it sends them flying" },
    vellam:  { id: "vellam",  name: "Vellam Pistol", ml: "വെള്ളം പിസ്റ്റൾ", emoji: "💦", price: 120, dmg: 6, interval: 70, mag: 40, reload: 1600, speed: 800,  range: 480,  spread: 0.08, slow: 900, desc: "Toy water gun. Soaked people walk slower" },
    unakka:  { id: "unakka",  name: "Unakka Meen",  ml: "ഉണക്കമീൻ",   emoji: "🐟", price: 180, dmg: 28, interval: 520,  mag: 4,  reload: 1300, speed: 700,  range: 540,  spread: 0.03, thrown: true, slow: 700, desc: "Dried fish. The smell makes them stagger" },
    pazham:  { id: "pazham",  name: "Pazham Tholi", ml: "പഴത്തൊലി",   emoji: "🍌", price: 220, dmg: 16, interval: 600,  mag: 4,  reload: 1300, speed: 620,  range: 500,  spread: 0.03, thrown: true, slow: 2000, desc: "Banana peel. They slip and slow right down" },
    unniyappam: { id: "unniyappam", name: "Unniyappam Gun", ml: "ഉണ്ണിയപ്പം", emoji: "🟤", price: 300, dmg: 11, interval: 110, mag: 24, reload: 1800, speed: 900, range: 600, spread: 0.07, thrown: true, desc: "Rapid-fire unniyappams, fresh from the appakkara" },
    chatti:  { id: "chatti",  name: "Cheenachatti", ml: "ചീനച്ചട്ടി",  emoji: "🍳", price: 350, dmg: 60, interval: 900,  mag: 99, reload: 500,  speed: 1400, range: 105,  spread: 0.12, melee: true, knock: 90, desc: "A big iron kadai. BONK! Huge knockback" },
    padakkam: { id: "padakkam", name: "Mala Padakkam", ml: "മാലപ്പടക്കം", emoji: "🧨", price: 600, dmg: 16, interval: 1300, mag: 3, reload: 2400, speed: 560, range: 420, spread: 0.22, pellets: 5, boom: 55, thrown: true, desc: "A string of Vishu crackers: five little blasts" },
    kanthari: { id: "kanthari", name: "Kanthari Bomb", ml: "കാന്താരി ബോംബ്", emoji: "🌶️", price: 800, dmg: 45, interval: 1600, mag: 3, reload: 2500, speed: 600, range: 500, spread: 0.02, boom: 140, slow: 2500, thrown: true, desc: "Tiny chilli, huge fire. Burning eyes slow everyone in the blast" },
    ammikkallu: { id: "ammikkallu", name: "Ammikkallu", ml: "അമ്മിക്കല്ല്", emoji: "🪨", price: 1300, dmg: 120, interval: 2600, mag: 1, reload: 3000, speed: 380, range: 380, spread: 0.01, boom: 100, knock: 120, thrown: true, desc: "The grinding stone. Slow, heavy, flattens anything" },
    chakka:  { id: "chakka",  name: "Chakka Bomb", ml: "ചക്ക ബോംബ്", emoji: "🍈", price: 1000, dmg: 100, interval: 2500, mag: 2, reload: 3000, speed: 480,  range: 400,  spread: 0.02, boom: 170, thrown: true, desc: "Heavy jackfruit. Huge blast" },
  };

  // outfits are looks only (no power). Colours used by the 3D model.
  const OUTFITS = {
    mundu:     { id: "mundu",     name: "Mundu & banian",  ml: "മുണ്ട്",        emoji: "🤍", price: 0,    top: "#f4f1e6", bottom: "#f4f1e6", border: "#c9962b", desc: "Classic white mundu with a gold border" },
    lungi:     { id: "lungi",     name: "Lungi",           ml: "ലുങ്കി",        emoji: "🟦", price: 100,  top: "#f4f1e6", bottom: "#2d5fa8", check: "#16386e", border: "#16386e", desc: "Blue checked lungi" },
    jersey:    { id: "jersey",    name: "Football jersey", ml: "ജേഴ്സി",        emoji: "⚽", price: 200,  top: "#f5d000", bottom: "#1f4fa3", border: "#1f4fa3", shorts: true, desc: "Yellow jersey, blue shorts" },
    police:    { id: "police",    name: "Kerala Police",   ml: "പോലീസ്",       emoji: "👮", price: 300,  top: "#b59a5b", bottom: "#a88d50", border: "#5b4a24", cap: "#2a3a6b", belt: true, desc: "Khaki uniform with a cap" },
    fisher:    { id: "fisher",    name: "Fisherman",       ml: "മീൻപിടുത്തക്കാരൻ", emoji: "🎣", price: 300, top: "#c94b3a", bottom: "#e07b2e", border: "#7a3a14", headband: true, desc: "Orange lungi and a towel tied on the head" },
    kasavu:    { id: "kasavu",    name: "Kasavu & neriyathu", ml: "കസവ്",       emoji: "✨", price: 600,  top: "#fbf6e6", bottom: "#fbf6e6", border: "#e0b23a", shawl: "#e0b23a", desc: "Festival white with a wide gold kasavu" },
    kallan:    { id: "kallan",    name: "Kallan",          ml: "കള്ളൻ",        emoji: "🦹", price: 0, hidden: true, top: "#f4f1e6", stripes: "#1b1b1b", bottom: "#2b2b2b", border: "#111111", mask: true, desc: "Striped shirt and a mask (Kallanum Policum only)" },
    nightie:   { id: "nightie",   name: "Ammachi Nightie", ml: "നൈറ്റി",     emoji: "👗", price: 150,  top: "#e98bb0", bottom: "#e98bb0", check: "#ffffff", border: "#c2577f", long: true, desc: "The floral nightie with a thorthu on the shoulder" },
    chef:      { id: "chef",      name: "Thattukada Chef", ml: "തട്ടുകട",     emoji: "🧑‍🍳", price: 250, top: "#ffffff", bottom: "#2b2b2b", border: "#2b2b2b", toque: true, desc: "Tall white cap, ready to flip porottas" },
    chumattu:  { id: "chumattu",  name: "Chumattu Pani",   ml: "ചുമട്ടുതൊഴിലാളി", emoji: "🧺", price: 350, top: "#8a7a62", bottom: "#2d5fa8", check: "#16386e", border: "#16386e", headload: true, desc: "Headload worker with a big sack on the head" },
    gulf:      { id: "gulf",      name: "Gulf Returnee",   ml: "ഗൾഫുകാരൻ",    emoji: "💰", price: 500, top: "#f5d76e", bottom: "#ffffff", border: "#e0b23a", chain: true, desc: "Shiny shirt, gold chain, smells of Dubai perfume" },
    groom:     { id: "groom",     name: "Kalyana Cherukkan", ml: "കല്യാണച്ചെറുക്കൻ", emoji: "💐", price: 700, top: "#fbf6e6", bottom: "#fbf6e6", border: "#e0b23a", garland: true, desc: "Kasavu shirt and mundu with a jasmine garland" },
    santa:     { id: "santa",     name: "Christmas Papa",  ml: "ക്രിസ്മസ് പാപ്പ", emoji: "🎅", price: 800, top: "#c8202a", bottom: "#c8202a", border: "#ffffff", beard: true, cap: "#c8202a", pompom: true, belt: true, desc: "Red suit, white beard, ho ho ho" },
    pulikali:  { id: "pulikali",  name: "Pulikali",        ml: "പുലികളി",     emoji: "🐯", price: 1000, top: "#f2a71b", stripes: "#1b1b1b", bottom: "#f2a71b", border: "#1b1b1b", shorts: true, face: "#f2a71b", belly: true, tail: true, desc: "Onam tiger dance: painted belly, stripes and a tail" },
    yakshi:    { id: "yakshi",    name: "Yakshi",          ml: "യക്ഷി",       emoji: "👻", price: 1200, top: "#ffffff", bottom: "#ffffff", border: "#f2f2f2", face: "#efe3d2", longHair: true, long: true, desc: "White saree, long hair. Do you have chunnambu?" },
    theyyam:   { id: "theyyam",   name: "Theyyam",         ml: "തെയ്യം",       emoji: "🔥", price: 1800, top: "#d62e1f", bottom: "#d62e1f", border: "#f2c12e", face: "#e8481f", crown: true, skirt: true, desc: "Blazing red face and the big headdress of North Malabar" },
    kathakali: { id: "kathakali", name: "Kathakali",       ml: "കഥകളി",        emoji: "🎭", price: 1500, top: "#c8302a", bottom: "#fbf6e6", border: "#c8302a", face: "#2f9e4a", crown: true, skirt: true, desc: "Green face paint, big crown and the full skirt" },
  };
  // accessories: one per slot, any number of slots. Sent and stored as "id,id,id" in the old glasses field.
  const EXTRAS = {
    thorthu:    { id: "thorthu",    slot: "head", name: "Thorthu Kettu",   ml: "തോർത്ത്",      emoji: "🧣", price: 60,  desc: "A towel tied round the head, ready for work" },
    glasses:    { id: "glasses",    slot: "eyes", name: "Cooling glass",   ml: "കൂളിങ് ഗ്ലാസ്", emoji: "😎", price: 80,  desc: "Looks cool on every outfit" },
    mesha:      { id: "mesha",      slot: "mouth", name: "Kattamesha",     ml: "കട്ടമീശ",      emoji: "🥸", price: 90,  desc: "A huge twirly moustache. Instant respect" },
    mullappoo:  { id: "mullappoo",  slot: "hair", name: "Mullappoo",       ml: "മുല്ലപ്പൂ",      emoji: "🌼", price: 100, desc: "A string of jasmine pinned in the hair" },
    panayola:   { id: "panayola",   slot: "head", name: "Panayola Thoppi", ml: "പനയോലത്തൊപ്പി", emoji: "👒", price: 120, desc: "Palm-leaf hat from the paddy fields" },
    chiratta:   { id: "chiratta",   slot: "head", name: "Chiratta Helmet", ml: "ചിരട്ട ഹെൽമെറ്റ്", emoji: "🥥", price: 150, desc: "Half a coconut shell. Safety first" },
    rudraksham: { id: "rudraksham", slot: "neck", name: "Rudraksha Mala",  ml: "രുദ്രാക്ഷമാല",   emoji: "📿", price: 150, desc: "Big brown beads round the neck" },
    kuda:       { id: "kuda",       slot: "head", name: "Kuda Thoppi",     ml: "കുടത്തൊപ്പി",    emoji: "☂️", price: 250, desc: "An umbrella hat. Rain or sun, hands free" },
    thatha:     { id: "thatha",     slot: "shoulderL", name: "Thatha",     ml: "തത്ത",          emoji: "🦜", price: 350, desc: "A green parrot on your left shoulder" },
    kozhi:      { id: "kozhi",      slot: "shoulderR", name: "Kozhi",      ml: "കോഴി",          emoji: "🐓", price: 400, desc: "A hen on your right shoulder. Very loyal" },
  };
  // "glasses,kozhi" (or the old true/false) -> clean list, one per slot
  function cleanExtras(v) {
    if (v === true || v === 1) return "glasses";
    if (typeof v !== "string") return "";
    const used = new Set(), out = [];
    for (const id of v.split(",").slice(0, 12)) { const x = EXTRAS[id.trim()]; if (x && !used.has(x.slot)) { used.add(x.slot); out.push(x.id); } }
    return out.join(",");
  }
  const parseExtras = (v) => cleanExtras(v).split(",").filter(Boolean);
  // bots dress up a little too
  function botExtras() {
    const ids = Object.keys(EXTRAS), out = [];
    if (Math.random() < 0.3) out.push("glasses");
    if (Math.random() < 0.45) out.push(ids[(Math.random() * ids.length) | 0]);
    return cleanExtras(out.join(","));
  }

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
    land: { speed: 1 },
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
  const jack = (x, y) => ({ x, y, r: 24, canopy: 104, kind: "jack" });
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
      mango(300, 790), mango(1250, 330), jack(1480, 990), jack(560, 1460),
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
      mango(560, 330), mango(1230, 1290), mango(2250, 300), jack(2250, 570), jack(900, 1180)],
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
      mango(1900, 420), mango(1150, 1300), jack(700, 950), jack(2300, 1580),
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
    auto:   { id: "auto",   name: "Auto rickshaw", ml: "ഓട്ടോ",   emoji: "🛺", max: 520, accel: 430, turn: 2.6, grip: 0.86, r: 26, mass: 1.2, len: 20, seats: 3, desc: "Balanced and easy to drive" },
    bike:   { id: "bike",   name: "Classic bike",  ml: "ബൈക്ക്",  emoji: "🏍️", max: 640, accel: 470, turn: 2.8, grip: 0.74, r: 20, mass: 0.8, len: 18, seats: 2, desc: "Fastest top speed, slides in corners" },
    scooty: { id: "scooty", name: "Scooty",        ml: "സ്കൂട്ടി", emoji: "🛵", max: 480, accel: 640, turn: 3.1, grip: 0.9,  r: 18, mass: 0.7, len: 16, seats: 2, desc: "Quickest start, low top speed" },
    car:    { id: "car",    name: "Car",           ml: "കാർ",      emoji: "🚗", max: 640, accel: 460, turn: 2.6, grip: 0.95, r: 30, mass: 1.5, len: 50, seats: 4, desc: "A family hatchback: quick, comfy, four seats" },
    jeep:   { id: "jeep",   name: "Hill jeep",     ml: "ജീപ്പ്",   emoji: "🚙", max: 560, accel: 420, turn: 2.5, grip: 0.97, r: 30, mass: 1.7, len: 38, seats: 4, desc: "Grips corners like it's on a Munnar ghat" },
    pjeep:  { id: "pjeep",  name: "Police jeep",   ml: "പോലീസ് ജീപ്പ്", emoji: "🚓", max: 580, accel: 430, turn: 2.5, grip: 0.97, r: 30, mass: 1.7, len: 38, seats: 4, desc: "Four seats, siren on top" },
    kjeep:  { id: "kjeep",  name: "Old jeep",      ml: "പഴയ ജീപ്പ്", emoji: "🚙", max: 560, accel: 440, turn: 2.6, grip: 0.95, r: 30, mass: 1.6, len: 38, seats: 4, desc: "Four seats, the getaway car" },
    bus:    { id: "bus",    name: "KSRTC bus",     ml: "ബസ്",     emoji: "🚌", max: 470, accel: 300, turn: 1.9, grip: 0.95, r: 44, mass: 3.6, len: 108, seats: 8, desc: "Slow, but pushes everyone out of the way" },
    boat:   { id: "boat",   name: "Speedboat",     ml: "ബോട്ട്",  emoji: "🚤", max: 680, accel: 500, turn: 2.4, grip: 0.78, r: 32, mass: 2.2, seats: 4, water: true, advOnly: true, desc: "Fast across Kerala's sea and backwaters" },
    houseboat: { id: "houseboat", name: "Kettuvallam", ml: "കെട്ടുവള്ളം", emoji: "⛵", max: 390, accel: 260, turn: 1.5, grip: 0.88, r: 44, mass: 4.0, seats: 8, water: true, advOnly: true, desc: "Traditional Kerala houseboat for cruising the backwaters" },
    plane:  { id: "plane",  name: "Aeroplane",     ml: "വിമാനം",  emoji: "✈️", max: 1450, accel: 580, turn: 1.5, grip: 0.9, r: 46, mass: 4.5, seats: 6, air: true, advOnly: true, desc: "Flies high from airport to airport across Kerala" },
    heli:   { id: "heli",   name: "Helicopter",    ml: "ഹെലികോപ്റ്റർ", emoji: "🚁", max: 1050, accel: 620, turn: 2.7, grip: 0.96, r: 34, mass: 3.0, seats: 4, air: true, heli: true, advOnly: true, desc: "Hovers and flies over hills and towns" },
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


  // =====================================================================
  // Towns along the highway for the adventure map: a kada (store), a chayakkada, a kinar (well),
  // a few houses, job stations and, in four of them, a giant LED leaderboard.
  function addTowns(map, { coastX, blocked2, placeFree, cities }) {
    map.towns = []; map.stores = []; map.jobs = []; map.leds = [];
    const COAST = ["Kasaragod", "Kannur", "Kozhikode", "Malappuram", "Ernakulam", "Alappuzha", "Kollam", "Thiruvananthapuram", "Palakkad", "Thrissur"];
    const FISH = ["Kasaragod", "Kozhikode", "Ernakulam", "Alappuzha", "Kollam", "Thiruvananthapuram"];
    const free = (ox, oy) => {
      for (let x = ox; x <= ox + 760; x += 60) for (let y = oy - 380; y <= oy + 380; y += 60) if (blocked2(x, y, 10)) return false;
      return !map.landmarks.some((l) => Math.hypot(l.x - (ox + 380), l.y - oy) < l.r + 480);
    };
    let jid = 1;
    void free;
    for (const [name, cxT, cyT] of cities) {
      const rg = { name };
      const at = placeFree(cxT, cyT, 900, 820, 20, 5000);
      if (!at) continue;
      const ox = at[0] - 380, oy = at[1];
      const town = { id: map.towns.length, name: rg.name, x: ox + 380, y: oy, houses: [] };
      map.towns.push(town);
      map.flat.push({ x: ox - 60, y: oy - 400, w: 880, h: 800 });
      map.rects.push({ x: ox + 40, y: oy - 260, w: 170, h: 120, kind: "shop", sign: ["Kada", "കട · Dress · Food"] });
      // Walk-in 3D Chayakkada (open front on -y side)
      {
        const cx = ox + 40, cy = oy + 150, cw = 150, ch = 100;
        map.rects.push({ x: cx, y: cy + ch - 14, w: cw, h: 14, kind: "laterite" });
        map.rects.push({ x: cx, y: cy, w: 14, h: ch, kind: "laterite" });
        map.rects.push({ x: cx + cw - 14, y: cy, w: 14, h: ch, kind: "laterite" });
        map.floors.push({ x: cx, y: cy, w: cw, h: ch, kind: "wood" });
        (map.chayakkadas = map.chayakkadas || []).push({ x: cx, y: cy, w: cw, h: ch });
      }
      map.rects.push({ x: ox + 210, y: oy + 100, w: 64, h: 18, kind: "bench" });
      // gun shop: open front to the north, a counter, the chettan behind it
      {
        const gx = ox + 368, gy = oy + 232, gw = 180, gh = 160;
        map.rects.push({ x: gx, y: gy + gh - 14, w: gw, h: 14, kind: "tsr" });
        map.rects.push({ x: gx, y: gy, w: 14, h: gh, kind: "tsr" });
        map.rects.push({ x: gx + gw - 14, y: gy, w: 14, h: gh, kind: "tsr" });
        map.rects.push({ x: gx + 25, y: gy + 50, w: gw - 50, h: 16, kind: "tsr" });
        (map.gunshops = map.gunshops || []).push({ x: gx + gw / 2, y: gy + gh / 2, w: gw, h: gh, town: town.id });
        map.stores.push({ id: map.stores.length, kind: "guns", x: gx + gw / 2, y: gy + 28, town: town.id });
      }
      map.rects.push({ x: ox + 300, y: oy - 30, w: 60, h: 60, kind: "kinar" });
      map.stores.push({ id: map.stores.length, kind: "kada", x: ox + 125, y: oy - 95, town: town.id });
      map.stores.push({ id: map.stores.length, kind: "chaya", x: ox + 115, y: oy + 175, town: town.id });
      map.props.push({ kind: "npc", x: ox + 90, y: oy - 122, a: Math.PI / 2, o: "jersey", c: "#2f7fd0" });
      map.props.push({ kind: "npc", role: "chaya", x: ox + 115, y: oy + 212, a: -Math.PI / 2, o: "mundu", c: "#d0a12f" });
      for (const [hx, hy] of [[560, -300], [610, 0], [560, 260]]) {
        map.rects.push({ x: ox + hx, y: oy + hy, w: 130, h: 110, kind: "house" });
        town.houses.push([ox + hx - 45, oy + hy + 55]);
      }
      const job = (kind, x, y) => map.jobs.push({ id: jid++, kind, x: Math.round(x), y: Math.round(y), town: town.id });
      job("kinar", ox + 330, oy + 70);
      job("chaya", ox + 230, oy + 190);
      if (COAST.indexOf(rg.name) >= 0) job("thenga", ox + 300, oy - 200);
      if (FISH.includes(rg.name)) { job("meen", ox + 20, oy + 330); town.shore = [Math.round(coastX(oy + 330) + 45), oy + 330]; }
      town.ox = ox; town.oy = oy;
    }
    // four giant LED boards, spread from north to south
    const used = new Set();
    for (const f of [0.13, 0.4, 0.67, 0.93]) {
      let best = null;
      for (const t of map.towns) if (!used.has(t) && (!best || Math.abs(t.y - f * map.world.h) < Math.abs(best.y - f * map.world.h))) best = t;
      if (!best) continue;
      used.add(best);
      map.rects.push({ x: best.ox + 440, y: best.oy - 150, w: 36, h: 36, kind: "ledpole" });
      map.leds.push({ x: best.ox + 458, y: best.oy - 132, town: best.name });
    }
    // Munnar tea plucking, sold at the tea factory by the estate
    const tea = map.zones.find((z) => z.type === "tea");
    if (tea) {
      map.jobs.push({ id: jid++, kind: "tea", x: Math.round(tea.x - 70), y: Math.round(tea.y + tea.h / 2), town: -1, zone: { x: tea.x, y: tea.y, w: tea.w, h: tea.h } });
      map.stores.push({ id: map.stores.length, kind: "chaya", x: Math.round(tea.x - 70), y: Math.round(tea.y + tea.h / 2 + 140), town: -1 });
      map.props.push({ kind: "npc", x: Math.round(tea.x - 110), y: Math.round(tea.y + tea.h / 2 + 140), a: 0, o: "lungi", c: "#3a9a5a" });
    }
    // trees that landed inside a town go
    map.trees = map.trees.filter((t) => !map.towns.some((tw) => Math.abs(t.x - tw.x) < 470 && Math.abs(t.y - tw.y) < 440));
  }

  // KERALAM — the adventure map, north (Kasaragod) to south (Thiruvananthapuram)
  // =====================================================================
  const KERALAM = (() => {
    const W = 2400, H = 7200;
    let ks = 9001;
    const kr = () => ((ks = (ks * 16807) % 2147483647) / 2147483647);
    const rects = [], trees = [], props = [], zones = [], roads = [], floors = [], rings = [], labels = [], landmarks = [];
    const lat = (x, y, w, h) => rects.push({ x, y, w, h, kind: "laterite" });
    const stone = (x, y, w, h) => rects.push({ x, y, w, h, kind: "stone" });
    const lm = (id, name, ml, x, y, r = 220) => { landmarks.push({ id, name, ml, x, y, r }); labels.push([x, y - r * 0.55, name]); };

    // coast, sea and the national highway
    zones.push({ type: "water", shape: "rect", x: -20, y: -20, w: 280, h: H + 40 });
    floors.push({ x: 260, y: 0, w: 130, h: H, kind: "sand" });
    roads.push({ x: 830, y: 0, w: 80, h: H });

    // ---- Kasaragod: Bekal Fort (round, by the sea) ----
    {
      const cx = 560, cy = 470, R = 175;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        if (Math.abs(a - Math.PI / 2) < 0.25) continue; // gate facing the road side (south)
        lat(Math.round(cx + Math.cos(a) * R - 20), Math.round(cy + Math.sin(a) * R - 20), 40, 40);
      }
      rects.push({ x: cx - 40, y: cy - 40, w: 80, h: 80, kind: "laterite" });
      roads.push({ x: 560 - 30, y: 645, w: 60, h: 40 }, { x: 560, y: 660, w: 300, h: 50 });
      lm("bekal", "Bekal Fort", "ബേക്കൽ കോട്ട", cx, cy, 230);
    }
    // ---- Kannur: St. Angelo Fort (square, with bastions) ----
    {
      const x = 400, y = 1100, w = 360, h = 300, t = 26;
      lat(x, y, w, t); lat(x, y + h - t, 140, t); lat(x + 220, y + h - t, w - 220, t);
      lat(x, y, t, h); lat(x + w - t, y, t, h);
      for (const [bx, by] of [[x - 25, y - 25], [x + w - 45, y - 25], [x - 25, y + h - 45], [x + w - 45, y + h - 45]]) lat(bx, by, 70, 70);
      roads.push({ x: 560, y: 1400, w: 270, h: 50 });
      lm("angelo", "St. Angelo Fort", "സെന്റ് ആഞ്ചലോ കോട്ട", x + w / 2, y + h / 2, 230);
    }
    // ---- Kozhikode beach + lighthouse ----
    rects.push({ x: 300, y: 1960, w: 44, h: 44, kind: "lighthouse" });
    floors.push({ x: 390, y: 1850, w: 300, h: 260, kind: "sand" });
    lm("kozhikode", "Kozhikode Beach", "കോഴിക്കോട് ബീച്ച്", 480, 1980, 220);
    // ---- Wayanad: Edakkal rocks in the hills ----
    for (const [x, y, w, h] of [[1800, 1700, 120, 90], [1940, 1760, 90, 140], [1860, 1880, 150, 70], [2050, 1680, 80, 80], [1760, 1840, 60, 60]]) rects.push({ x, y, w, h, kind: "rock" });
    lm("edakkal", "Edakkal Rocks", "എടക്കൽ ഗുഹ", 1910, 1800, 230);
    // ---- Palakkad: Fort with a moat, Malampuzha dam, paddy and karimpana ----
    {
      const x = 1250, y = 2780, w = 500, h = 420, t = 28;
      zones.push({ type: "water", shape: "rect", x: x - 70, y: y - 70, w: w + 140, h: h + 140 });
      zones.push({ type: "land", shape: "rect", x: x - 8, y: y - 8, w: w + 16, h: h + 16 });
      zones.push({ type: "bridge", shape: "rect", x: x + w / 2 - 50, y: y + h, w: 100, h: 80 });
      floors.push({ x: x + w / 2 - 50, y: y + h - 4, w: 100, h: 84, kind: "wood" });
      lat(x, y, w, t); lat(x, y + h - t, w / 2 - 50, t); lat(x + w / 2 + 50, y + h - t, w / 2 - 50, t);
      lat(x, y, t, h); lat(x + w - t, y, t, h);
      for (const [bx, by] of [[x - 30, y - 30], [x + w - 50, y - 30], [x - 30, y + h - 50], [x + w - 50, y + h - 50]]) lat(bx, by, 80, 80);
      lat(x + 120, y + 140, 26, 140); lat(x + 350, y + 140, 26, 140);
      props.push({ kind: "flag", x: x + w / 2, y: y + h / 2 });
      roads.push({ x: 910, y: 3270, w: x + w / 2 - 910, h: 50 }, { x: x + w / 2 - 25, y: y + h + 80, w: 50, h: 3270 - (y + h + 80) });
      lm("palakkadfort", "Palakkad Fort", "പാലക്കാട് കോട്ട", x + w / 2, y + h / 2, 300);
      zones.push({ type: "water", shape: "ellipse", cx: 2010, cy: 2560, rx: 260, ry: 150 });
      stone(1760, 2725, 500, 34);
      lm("malampuzha", "Malampuzha Dam", "മലമ്പുഴ ഡാം", 2010, 2600, 260);
      zones.push({ type: "paddy", shape: "rect", x: 420, y: 2650, w: 360, h: 520 }, { type: "paddy", shape: "rect", x: 960, y: 3330, w: 700, h: 300 });
      for (let i = 0; i < 26; i++) { const px = 420 + kr() * 1300, py = 2500 + kr() * 1150; trees.push({ x: Math.round(px), y: Math.round(py), r: 10, canopy: 46, kind: "palm" }); }
      labels.push([1000, 2560, "Palakkad"]);
    }
    // ---- Thrissur: Swaraj Round, Vadakkunnathan, Thekkinkadu, Pooram ----
    {
      const cx = 1300, cy = 4100;
      rings.push({ cx, cy, r: 470, w: 90 });
      floors.push({ kind: "maidan", cx, cy, r: 425 });
      const s = 300, t = 26, x = cx - s / 2, y = cy - s / 2, gap = 70;
      for (const side of [0, 1, 2, 3]) {
        const a = (s - gap) / 2;
        if (side === 0) { lat(x, y, a, t); lat(x + a + gap, y, a, t); }
        if (side === 1) { lat(x, y + s - t, a, t); lat(x + a + gap, y + s - t, a, t); }
        if (side === 2) { lat(x, y + t, t, a - t); lat(x, y + a + gap, t, a); }
        if (side === 3) { lat(x + s - t, y + t, t, a - t); lat(x + s - t, y + a + gap, t, a); }
      }
      rects.push({ x: cx - 55, y: cy - 75, w: 110, h: 60, kind: "temple" }, { x: cx - 45, y: cy + 25, w: 90, h: 50, kind: "temple" }, { x: cx - 35, y: cy + 125, w: 70, h: 40, kind: "gopuram" });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; props.push({ kind: "kuda", x: Math.round(cx + Math.cos(a) * 345), y: Math.round(cy + Math.sin(a) * 345), c: i }); }
      for (const [ex, ey] of [[cx - 300, cy - 160], [cx + 300, cy - 160], [cx - 320, cy + 140], [cx + 320, cy + 140], [cx - 180, cy - 310], [cx + 180, cy - 310]]) props.push({ kind: "aana", x: ex, y: ey });
      roads.push({ x: 910, y: 4080, w: cx - 470 - 910 + 10, h: 50 });
      lm("round", "Thrissur Round", "തൃശ്ശൂർ റൗണ്ട്", cx, cy - 470 + 60, 160);
      lm("vadakkunnathan", "Vadakkunnathan", "വടക്കുന്നാഥൻ", cx, cy, 170);
      lm("thekkinkadu", "Thekkinkadu Maidanam", "തേക്കിൻകാട് മൈതാനം", cx + 300, cy + 280, 140);
      labels.push([cx, cy + 560, "Thrissur"]);
      // Athirappilly falls in the east
      stone(2080, 4300, 300, 40);
      zones.push({ type: "water", shape: "ellipse", cx: 2230, cy: 4440, rx: 150, ry: 90 });
      props.push({ kind: "falls", x: 2230, y: 4340, w: 220 });
      lm("athirappilly", "Athirappilly Falls", "അതിരപ്പിള്ളി", 2230, 4420, 230);
    }
    // ---- Kochi: Chinese fishing nets, Fort Kochi ----
    {
      for (const y of [4820, 4990, 5160]) props.push({ kind: "cheenavala", x: 250, y });
      floors.push({ x: 390, y: 4760, w: 60, h: 480, kind: "wood" });
      for (const [hx, hy] of [[520, 4800], [520, 5060], [700, 4930]]) house(hx, hy, 150, 140, "bl").forEach((r) => rects.push(r));
      lm("fortkochi", "Fort Kochi", "ഫോർട്ട് കൊച്ചി", 450, 4990, 260);
      labels.push([620, 5300, "Ernakulam"]);
    }
    // ---- Idukki / Munnar tea ----
    {
      zones.push({ type: "tea", shape: "rect", x: 1500, y: 4800, w: 760, h: 700 });
      for (let yy = 4850, row = 0; yy < 5460; yy += 100, row++) {
        const gaps = row % 2 ? [0.35, 0.75] : [0.55];
        let start = 1520;
        for (const g of gaps) { const gx = 1500 + 760 * g; rects.push({ x: start, y: yy, w: gx - 45 - start, h: 26, kind: "hedge" }); start = gx + 45; }
        rects.push({ x: start, y: yy, w: 2240 - start, h: 26, kind: "hedge" });
      }
      lm("munnar", "Munnar Tea", "മൂന്നാർ", 1880, 5150, 320);
    }
    // ---- Alappuzha backwaters ----
    {
      zones.push({ type: "water", shape: "rect", x: 260, y: 5850, w: 1500, h: 220 });
      zones.push({ type: "bridge", shape: "rect", x: 820, y: 5830, w: 100, h: 260 });
      floors.push({ x: 820, y: 5830, w: 100, h: 260, kind: "wood" });
      rects.push({ x: 820, y: 5850, w: 10, h: 220, kind: "rail" }, { x: 910, y: 5850, w: 10, h: 220, kind: "rail" });
      for (const [bx, by] of [[400, 5900], [1050, 5940], [1400, 5880]]) rects.push({ x: bx, y: by, w: 250, h: 88, kind: "boat" });
      zones.push({ type: "paddy", shape: "rect", x: 1000, y: 6150, w: 700, h: 300 });
      lm("alappuzha", "Alappuzha Kayal", "ആലപ്പുഴ കായൽ", 1100, 5960, 300);
    }
    // ---- Thiruvananthapuram: Kovalam lighthouse, the gopuram ----
    {
      rects.push({ x: 310, y: 6880, w: 44, h: 44, kind: "lighthouse" });
      for (const [x, y, w, h] of [[280, 6930, 90, 60], [360, 6960, 60, 50]]) rects.push({ x, y, w, h, kind: "rock" });
      lm("kovalam", "Kovalam Beach", "കോവളം", 420, 6880, 230);
      rects.push({ x: 1220, y: 6720, w: 170, h: 70, kind: "gopuram" });
      lat(1100, 6800, 24, 260); lat(1486, 6800, 24, 260); lat(1100, 7040, 160, 24); lat(1350, 7040, 160, 24);
      zones.push({ type: "water", shape: "ellipse", cx: 1305, cy: 6590, rx: 140, ry: 70 });
      lm("gopuram", "Padmanabhaswamy Gopuram", "പത്മനാഭസ്വാമി ഗോപുരം", 1305, 6880, 240);
      labels.push([1000, 7120, "Thiruvananthapuram"]);
    }
    // district names down the state
    for (const [y, n] of [[200, "Kasaragod"], [1000, "Kannur"], [1700, "Kozhikode"], [1500, "Wayanad"], [2300, "Malappuram"], [5600, "Kottayam"], [6500, "Kollam"], [4700, "Idukki"]]) labels.push([n === "Wayanad" || n === "Idukki" ? 1950 : 1250, y, n]);

    const map = {
      id: "keralam", name: "Keralam", ml: "കേരളം", price: 0, adventure: true,
      desc: "All of Kerala, from Bekal Fort to Kovalam. Collect coins and fruit, discover places, fight.",
      world: { w: W, h: H },
      theme: { grass: "#5a9846", outer: "#2f6f8f", sky: "#cfe9f3", fog: [3500, 7500], swatch: ["#5a9846", "#4b9cbf", "#c9a86a"] },
      zones, roads, floors, rings, rects, trees, props, labels, landmarks, spawns: [],
      hills: null,
      regions: [
        { name: "Wayanad", x0: 1550, y0: 1350, y1: 2250 }, { name: "Idukki", x0: 1450, y0: 4700, y1: 5650 },
        { name: "Kasaragod", y0: 0, y1: 800 }, { name: "Kannur", y0: 800, y1: 1500 }, { name: "Kozhikode", y0: 1500, y1: 2250 },
        { name: "Malappuram", y0: 2250, y1: 2550 }, { name: "Palakkad", y0: 2550, y1: 3650 }, { name: "Thrissur", y0: 3650, y1: 4650 },
        { name: "Ernakulam", y0: 4650, y1: 5500 }, { name: "Alappuzha", y0: 5500, y1: 6300 }, { name: "Kollam", y0: 6300, y1: 6650 },
        { name: "Thiruvananthapuram", y0: 6650, y1: 99999 },
      ],
    };

    // remove decoration walls that landed on something important
    const clash = (r) => zones.some((z) => z.type === "water" && inZone(z, r.x + r.w / 2, r.y + r.h / 2)) ||
      landmarks.some((l) => Math.hypot(l.x - (r.x + r.w / 2), l.y - (r.y + r.h / 2)) < l.r + 60) ||
      (r.x < 930 && r.x + r.w > 810) || rings.some((g) => Math.abs(Math.hypot(g.cx - r.x, g.cy - r.y) - g.r) < 140);
    map.rects = rects;
    map.flat = [{ x: 1480, y: 4780, w: 800, h: 740 }]; // Munnar tea rows stay level
    void clash;

    // hills (kunnu) and the Western Ghats (mala) along the east; kept away from landmarks and buildings
    const hills = [];
    const nearStuff = (x, y, r) => rects.some((q) => Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y) < r + 120 + Math.max(q.w, q.h) / 2);
    for (let y = 250; y < H - 200; y += 300) {
      const x = 2180 + kr() * 160, r = 230 + kr() * 110, h = 170 + kr() * 170;
      if (!nearStuff(x, y, r * 0.6)) hills.push({ x: Math.round(x), y, r: Math.round(r), h: Math.round(h) });
    }
    for (let i = 0; i < 80 && hills.length < 46; i++) {
      const x = 1150 + kr() * 950, y = 200 + kr() * (H - 400), r = 160 + kr() * 140, h = 70 + kr() * 130;
      if (nearStuff(x, y, r * 0.7) || zones.some((z) => z.type === "water" && inZone(z, x, y))) continue;
      if (hills.some((q) => Math.hypot(q.x - x, q.y - y) < q.r)) continue;
      hills.push({ x: Math.round(x), y: Math.round(y), r: Math.round(r), h: Math.round(h) });
    }
    map.hills = hills;
    const blocked = (x, y, pad) => x < 300 || x > W - 40 || y < 40 || y > H - 40 ||
      zoneAt(map, x, y)?.type === "water" || map.rects.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) ||
      (x > 800 && x < 940) || map.rings.some((g) => Math.abs(Math.hypot(g.cx - x, g.cy - y) - g.r) < g.w / 2 + 20);
    const treeOk = (x, y) => !blocked(x, y, 50) && !trees.some((t) => Math.hypot(t.x - x, t.y - y) < 80) && !landmarks.some((l) => Math.hypot(l.x - x, l.y - y) < l.r * 0.6);
    // coconut trees along the coast and everywhere; jackfruit and mango trees for fruit; eucalyptus in the hills
    for (let i = 0; i < 900 && trees.length < 330; i++) {
      const coast = i % 3 === 0;
      const x = coast ? 420 + kr() * 260 : 300 + kr() * (W - 340), y = 60 + kr() * (H - 120);
      if (!treeOk(x, y)) continue;
      const roll = kr();
      const kind = x > 2050 ? "euca" : coast ? "coconut" : roll < 0.1 ? "mango" : roll < 0.18 ? "jack" : roll < 0.75 ? "coconut" : "euca";
      const size = { coconut: [15, 72], mango: [26, 112], jack: [24, 104], euca: [11, 50] }[kind];
      trees.push({ x: Math.round(x), y: Math.round(y), r: size[0], canopy: size[1], kind });
    }
    // spawn points: along the highway and near each landmark
    for (let y = 150; y < H - 100; y += 260) for (const x of [700, 1050]) if (!blocked(x, y, 30)) map.spawns.push([x, y]);
    map.trees = trees.filter((t) => t.kind !== "palm" || !blocked(t.x, t.y, 30));
    // ---------- reshape into Kerala's form: 5 km scale (201,600 units ≈ 5.04 km), coast slanting NNW to SSE ----------
    {
      const S = 28, H2 = H * S, K = S / 2.25;
      // ---------- real geography: Kerala's own coast and border, from latitude/longitude ----------
      const LAT0 = 12.80, LAT1 = 8.20, LON0 = 74.80;
      const KY = H2 / (LAT0 - LAT1), KX = KY * Math.cos(10.5 * Math.PI / 180);
      const geo = (lat, lon) => [(lon - LON0) * KX, (LAT0 - lat) * KY];
      const latY = (lat) => (LAT0 - lat) * KY;
      const byY = (ll) => {
        const P = ll.map(([a, o]) => geo(a, o)).sort((p, q) => p[1] - q[1]);
        return (y) => {
          if (y <= P[0][1]) return P[0][0];
          for (let i = 0; i < P.length - 1; i++) if (y <= P[i + 1][1]) { const t = (y - P[i][1]) / (P[i + 1][1] - P[i][1] || 1); return P[i][0] + (P[i + 1][0] - P[i][0]) * t; }
          return P[P.length - 1][0];
        };
      };
      // the coastline, Talapady to Pozhiyur
      const COASTLL = [[12.83, 74.84], [12.79, 74.86], [12.50, 74.98], [12.30, 75.08], [12.10, 75.18], [11.87, 75.36], [11.75, 75.48], [11.60, 75.58], [11.45, 75.68],
        [11.25, 75.77], [11.05, 75.85], [10.90, 75.88], [10.77, 75.92], [10.58, 76.00], [10.40, 76.08], [10.22, 76.17], [10.05, 76.21], [9.96, 76.24], [9.75, 76.28],
        [9.50, 76.32], [9.30, 76.38], [9.12, 76.46], [8.89, 76.58], [8.73, 76.70], [8.58, 76.82], [8.48, 76.91], [8.40, 76.98], [8.29, 77.07], [8.17, 77.16]];
      // the eastern border with Karnataka and Tamil Nadu (the Western Ghats)
      const EASTLL = [[12.83, 74.90], [12.70, 75.10], [12.55, 75.30], [12.40, 75.42], [12.20, 75.55], [12.05, 75.78], [11.97, 75.95], [11.95, 76.10], [11.78, 76.25],
        [11.70, 76.40], [11.60, 76.45], [11.50, 76.38], [11.35, 76.45], [11.25, 76.60], [11.15, 76.75], [11.00, 76.80], [10.88, 76.86], [10.70, 76.88], [10.55, 76.85],
        [10.42, 76.86], [10.35, 77.05], [10.30, 77.25], [10.15, 77.30], [10.00, 77.36], [9.80, 77.26], [9.60, 77.20], [9.45, 77.30], [9.30, 77.25], [9.15, 77.20],
        [9.00, 77.18], [8.80, 77.20], [8.60, 77.18], [8.45, 77.17], [8.30, 77.13], [8.17, 77.18]];
      const coastRaw = byY(COASTLL), eastRaw = byY(EASTLL);
      const coastX = (y) => coastRaw(y) + 90 * Math.sin(y / 2600) + 45 * Math.sin(y / 970);
      const eastX = (y) => eastRaw(y) + 260 * Math.sin(y / 4100) + 120 * Math.sin(y / 1500);
      map.geo = geo; map.eastX = eastX;
      // the old hand-made layout (template) is laid into the real shape: its y follows these latitudes,
      // its x is the share of the way from the coast to the hills
      const TY = [[0, 12.80], [470, 12.39], [1250, 11.86], [1980, 11.26], [3000, 10.77], [4100, 10.525], [4990, 9.965], [5960, 9.50], [6500, 8.89], [6880, 8.45], [H, 8.20]];
      const tyLat = (ty) => { for (let i = 0; i < TY.length - 1; i++) if (ty <= TY[i + 1][0]) { const t = (ty - TY[i][0]) / (TY[i + 1][0] - TY[i][0]); return TY[i][1] + (TY[i + 1][1] - TY[i][1]) * t; } return TY[TY.length - 1][1]; };
      const T = (x, y) => { const ny = latY(tyLat(y)); const u = Math.max(0, Math.min(1, (x - 260) / 2140)); return [coastX(ny) + 200 + u * (eastX(ny) - coastX(ny) - 400), ny]; };
      // famous places go to their real spots; coast ones sit just inland of the beach
      const anchors = [[560, 470, 330, 12.392, 75.033, 700], [580, 1250, 340, 11.855, 75.37, 640], [480, 1980, 300, 11.26, 75.77, 420], [1910, 1800, 300, 11.625, 76.235],
        [1500, 2990, 430, 10.765, 76.655], [2010, 2620, 340, 10.835, 76.69], [1300, 4100, 640, 10.5255, 76.2144], [2230, 4400, 320, 10.285, 76.57],
        [450, 4990, 420, 9.965, 76.24, 600], [1880, 5150, 560, 10.09, 77.03], [1100, 5960, 820, 9.505, 76.37], [380, 6900, 260, 8.40, 76.98, 320], [1305, 6860, 340, 8.483, 76.950]];
      const anchorTo = anchors.map(([, , , lat, lon, off]) => { let [x, y] = geo(lat, lon); if (off != null) x = coastX(y) + off; return [x, y]; });
      const move = (x, y) => {
        for (let i = 0; i < anchors.length; i++) { const [ax, ay, ar] = anchors[i]; if (Math.hypot(x - ax, y - ay) < ar) { const [tx, ty] = anchorTo[i]; return [x + tx - ax, y + ty - ay]; } }
        return T(x, y);
      };
      const moveRect = (r) => { const [cx, cy] = move(r.x + r.w / 2, r.y + r.h / 2); r.x = cx - r.w / 2; r.y = cy - r.h / 2; };
      map.coastX = coastX;
      // sea and beach follow the coast
      const seaPts = [[-3200, -200]], sandPts = [];
      for (let y = -200; y <= H2 + 200; y += 150) seaPts.push([coastX(y), y]);
      seaPts.push([-3200, H2 + 200]);
      for (let y = -200; y <= H2 + 200; y += 150) sandPts.push([coastX(y) - 4, y]);
      for (let y = H2 + 200; y >= -200; y -= 150) sandPts.push([coastX(y) + 150 + 25 * Math.sin(y / 350), y]);
      // the old Alappuzha strip of water becomes Vembanad lake, long and north-south, as it really is
      map.zones = map.zones.filter((z) => !(z.type === "water" && z.shape === "rect" && z.x < 0) && !(z.shape === "rect" && z.x === 260 && z.y === 5850) && !(z.type === "bridge" && z.x === 820 && z.y === 5830));
      map.floors = map.floors.filter((f) => !(f.x === 820 && f.y === 5830));
      map.rects = map.rects.filter((r) => !((r.kind === "rail" || r.kind === "boat") && r.y >= 5840 && r.y <= 5950));
      for (const z of map.zones) {
        if (z.shape === "ellipse") { [z.cx, z.cy] = move(z.cx, z.cy); } else moveRect(z);
      }
      const [vx, vy] = geo(9.70, 76.392);
      map.zones.push({ type: "water", shape: "ellipse", cx: Math.round(vx), cy: Math.round(vy), rx: 1050, ry: 8300, lake: "vembanad" });
      map.zones.unshift({ type: "water", shape: "poly", pts: seaPts, sea: true });
      map.floors = map.floors.filter((f) => !(f.kind === "sand" && f.h === H));
      for (const f of map.floors) { if (f.kind === "maidan") [f.cx, f.cy] = move(f.cx, f.cy); else moveRect(f); }
      map.floors.unshift({ kind: "sandpoly", pts: sandPts });
      map.roads = [];
      for (const g of map.rings) [g.cx, g.cy] = move(g.cx, g.cy);
      for (const r of map.rects) moveRect(r);
      for (let k = 0; k < 4; k++) { const [bx, by] = geo(9.60 - k * 0.025, 76.385 + (k % 2) * 0.012); map.rects.push({ x: Math.round(bx - 125), y: Math.round(by - 44), w: 250, h: 88, kind: "boat" }); }
      for (const r of map.flat) moveRect(r);
      for (const p of map.props) [p.x, p.y] = move(p.x, p.y);
      for (const l of map.landmarks) [l.x, l.y] = move(l.x, l.y);
      map.labels = map.labels.filter((l) => !["Kasaragod", "Kannur", "Kozhikode", "Wayanad", "Malappuram", "Kottayam", "Kollam", "Idukki", "Palakkad", "Thrissur", "Ernakulam", "Thiruvananthapuram"].includes(l[2])).map(([x, y, t]) => [...move(x, y), t]);
      map.trees = map.trees.filter((t) => t.kind !== "palm").map((t) => { const [x, y] = move(t.x, t.y); return { ...t, x: Math.round(x), y: Math.round(y) }; });
      // districts, by real latitude; hill districts start at a longitude
      const lx = (lon, lat) => geo(lat, lon)[0];
      map.regions = [
        { name: "Wayanad", y0: latY(11.97), y1: latY(11.47), xa: lx(75.80, 11.7) },
        { name: "Palakkad", y0: latY(11.20), y1: latY(10.40), xa: lx(76.32, 10.8) },
        { name: "Idukki", y0: latY(10.25), y1: latY(9.42), xa: lx(76.72, 9.9) },
        { name: "Pathanamthitta", y0: latY(9.42), y1: latY(9.05), xa: lx(76.68, 9.2) },
        { name: "Kottayam", y0: latY(9.95), y1: latY(9.42), xa: lx(76.45, 9.6) },
        { name: "Kasaragod", y0: 0, y1: latY(12.05) }, { name: "Kannur", y0: latY(12.05), y1: latY(11.68) }, { name: "Kozhikode", y0: latY(11.68), y1: latY(11.12) },
        { name: "Malappuram", y0: latY(11.12), y1: latY(10.72) }, { name: "Thrissur", y0: latY(10.72), y1: latY(10.17) }, { name: "Ernakulam", y0: latY(10.17), y1: latY(9.80) },
        { name: "Alappuzha", y0: latY(9.80), y1: latY(9.05) }, { name: "Kollam", y0: latY(9.05), y1: latY(8.76) }, { name: "Thiruvananthapuram", y0: latY(8.76), y1: 99999999 },
      ];
      for (const [n, lat, lon] of [["Kasaragod", 12.42, 75.25], ["Kannur", 11.95, 75.6], ["Wayanad", 11.70, 76.10], ["Kozhikode", 11.40, 75.95], ["Malappuram", 11.0, 76.2],
        ["Palakkad", 10.85, 76.5], ["Thrissur", 10.42, 76.38], ["Ernakulam", 10.05, 76.5], ["Idukki", 9.85, 77.0], ["Kottayam", 9.68, 76.62], ["Pathanamthitta", 9.26, 76.9],
        ["Alappuzha", 9.35, 76.45], ["Kollam", 8.98, 76.75], ["Thiruvananthapuram", 8.62, 77.02]]) { const [x, y] = geo(lat, lon); map.labels.push([Math.round(x), Math.round(y), n]); }
      let maxX = 0;
      for (let y = 0; y <= H2; y += 300) maxX = Math.max(maxX, eastX(y));
      map.world = { w: Math.round(maxX + 300), h: H2 };
      const W2 = map.world.w;
      const sea = map.zones[0];
      const inSea = (x, y) => x < coastX(y) + 6;
      // ---------- the real highways, with their bends and ghat curves ----------
      let wseed = 1.3;
      const keepOut = [];   // circles roads go round: forts, temples, the Round
      for (const [id, R] of [["bekal", 900], ["angelo", 760], ["palakkadfort", 900], ["vadakkunnathan", 1950], ["fortkochi", 1250], ["kovalam", 650],
        ["gopuram", 720], ["malampuzha", 1000], ["athirappilly", 520], ["edakkal", 420], ["munnar", 650], ["kozhikode", 420]]) {
        const l = map.landmarks.find((q) => q.id === id); if (l) keepOut.push([l.x, l.y, R]);
      }
      const [gvx, gvy] = geo(10.594, 76.072); map.guruvayurAt = [Math.round(gvx), Math.round(gvy)]; keepOut.push([gvx, gvy, 900]);
      const resample = (pts, step) => { const out = [pts[0]]; let carry = 0; for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1); let d = step - carry; while (d <= L) { out.push([x1 + (x2 - x1) * d / L, y1 + (y2 - y1) * d / L]); d += step; } carry = L - (d - step); } const last = pts[pts.length - 1]; if (Math.hypot(last[0] - out[out.length - 1][0], last[1] - out[out.length - 1][1]) > step * 0.3) out.push(last); else out[out.length - 1] = last; return out; };
      const smooth = (pts, n) => { let p = pts; for (let k = 0; k < n; k++) p = p.map((q, i) => (i === 0 || i === p.length - 1) ? q : [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4]); return p; };
      const pushOut = (pts, pad) => pts.map(([x, y]) => {
        for (const [cx, cy, R] of keepOut) { const d = Math.hypot(x - cx, y - cy), RR = R + pad; if (d < RR) { const k = RR / (d || 1); x = cx + (x - cx) * k; y = cy + (y - cy) * k; } }
        return [x, y];
      });
      const onLand = (pts, minC) => pts.map(([x, y]) => [Math.min(eastX(y) - 250, Math.max(coastX(y) + minC, x)), y]);
      const hwLine = (ll, w, name, wig = 1, minC = 650) => {
        const P = ll.map(([a, o]) => geo(a, o));
        const raw = [];
        for (let i = 0; i < P.length - 1; i++) {
          const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
          const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 110));
          for (let k = 0; k < n; k++) {
            const t = k / n, t2 = t * t, t3 = t2 * t;
            const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
            raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
          }
        }
        raw.push(P[P.length - 1]);
        const sArr = [0]; for (let i = 1; i < raw.length; i++) sArr.push(sArr[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
        const tot = sArr[sArr.length - 1], seed = (wseed += 1.7);
        let pts = raw.map(([x, y], i) => {
          const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)];
          const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, s = sArr[i];
          const u = Math.max(0, Math.min(1, (x - coastX(y)) / Math.max(1, eastX(y) - coastX(y))));
          const env = Math.max(0, Math.min(1, s / 1400, (tot - s) / 1400));
          const A = (80 + 520 * u * u) * wig * env;
          const off = A * (0.65 * Math.sin(s / (1500 - 700 * u) + seed) + 0.35 * Math.sin(s / (560 - 200 * u) + seed * 2.3));
          return [x - (dy / l) * off, y + (dx / l) * off];
        });
        pts = smooth(onLand(pushOut(pts, w / 2 + 40), minC), 2);
        pts = onLand(pushOut(pts, w / 2 + 40), minC);
        return { w, name, pts: resample(pts, 110).map(([x, y]) => [Math.round(x), Math.round(y)]) };
      };
      const NH66 = hwLine([[12.80, 74.885], [12.50, 75.005], [12.39, 75.085], [12.31, 75.105], [12.10, 75.20], [12.03, 75.355], [11.87, 75.405], [11.75, 75.50], [11.60, 75.595],
        [11.44, 75.70], [11.255, 75.80], [11.18, 75.865], [11.00, 75.99], [10.84, 76.03], [10.77, 76.005], [10.58, 76.03], [10.40, 76.11], [10.23, 76.20], [10.15, 76.235], [10.03, 76.31],
        [9.97, 76.32], [9.87, 76.305], [9.68, 76.345], [9.49, 76.345], [9.38, 76.37], [9.28, 76.45], [9.17, 76.50], [9.06, 76.535], [8.89, 76.61], [8.86, 76.72], [8.70, 76.82],
        [8.57, 76.875], [8.49, 76.915], [8.41, 77.015], [8.34, 77.15], [8.22, 77.17]], 80, "NH 66", 0.8, 700);
      // NH66 is the road everything else hangs off: keep it running strictly south
      for (let i = 1; i < NH66.pts.length; i++) if (NH66.pts[i][1] <= NH66.pts[i - 1][1]) NH66.pts[i][1] = NH66.pts[i - 1][1] + 1;
      map.paths = [NH66,
        hwLine([[10.03, 76.31], [10.11, 76.35], [10.19, 76.385], [10.30, 76.335], [10.42, 76.29], [10.535, 76.275], [10.59, 76.45], [10.70, 76.56], [10.805, 76.665], [10.84, 76.85]], 76, "NH 544"),
        hwLine([[10.19, 76.385], [10.11, 76.48], [9.98, 76.58], [9.86, 76.59], [9.59, 76.53], [9.45, 76.545], [9.38, 76.575], [9.32, 76.61], [9.15, 76.735], [9.00, 76.775], [8.77, 76.88], [8.68, 76.905], [8.535, 76.94]], 66, "MC Road"),
        hwLine([[11.18, 75.865], [11.05, 76.07], [10.97, 76.23], [10.99, 76.46], [10.805, 76.665]], 64, "NH 966"),
        hwLine([[11.255, 75.80], [11.42, 75.94], [11.53, 76.03], [11.61, 76.08], [11.66, 76.26], [11.68, 76.42]], 64, "NH 766", 1.3),
        hwLine([[9.97, 76.32], [10.06, 76.63], [10.01, 76.95], [10.09, 77.06], [10.00, 77.34]], 64, "NH 85", 1.3),
        hwLine([[9.59, 76.53], [9.57, 76.75], [9.54, 76.89], [9.61, 77.17]], 58, "NH 183", 1.2),
        hwLine([[8.89, 76.61], [9.00, 76.775], [9.02, 76.93], [8.98, 77.16]], 58, "NH 744", 1.2),
        hwLine([[11.75, 75.50], [11.83, 75.57], [11.80, 76.00], [11.61, 76.08]], 56, "Thalassery–Mananthavady Road", 1.3),
        hwLine([[12.50, 75.005], [12.48, 75.20], [12.42, 75.36]], 52, "Kasaragod–Panathur Road", 1.0),
        hwLine([[10.30, 76.335], [10.29, 76.50], [10.285, 76.555]], 52, "Athirappilly Road", 1.1),
        hwLine([[9.49, 76.345], [9.45, 76.545]], 54, "Alappuzha–Changanassery Road", 0.5),
        hwLine([[10.84, 76.03], [10.81, 76.19], [10.765, 76.245], [10.66, 76.25], [10.59, 76.26], [10.535, 76.275]], 56, "Pattambi–Shoranur–Thrissur Road", 0.9),
      ];
      // join each road's ends onto the road it meets
      const nearestOn = (x, y, skip) => { let best = null, bd = Infinity; map.paths.forEach((p, pi) => { if (pi === skip) return; for (const q of p.pts) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } } }); return [best, Math.sqrt(bd)]; };
      map.paths.forEach((p, pi) => { if (pi === 0) return; for (const end of [0, p.pts.length - 1]) { const [q, d] = nearestOn(p.pts[end][0], p.pts[end][1], pi); if (q && d < 700) p.pts[end] = [q[0], q[1]]; } });
      map.highways = map.paths.length;
      const nhAt = (() => { return (y) => { const nh = NH66.pts; let lo = 0, hi = nh.length - 1; if (y <= nh[0][1]) return nh[0][0]; if (y >= nh[hi][1]) return nh[hi][0]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (nh[m][1] <= y) lo = m; else hi = m; } const t = (y - nh[lo][1]) / (nh[hi][1] - nh[lo][1] || 1); return nh[lo][0] + (nh[hi][0] - nh[lo][0]) * t; }; })();
      map.nhAt = nhAt;
      // ---------- the railway: Manjeshwar to Parassala along the real line, with big stations ----------
      {
        let rp = hwLine([[12.80, 74.90], [12.71, 74.905], [12.49, 74.995], [12.31, 75.085], [12.10, 75.19], [11.87, 75.397], [11.75, 75.49], [11.60, 75.585], [11.25, 75.785], [11.18, 75.845],
          [10.91, 75.925], [10.84, 76.03], [10.76, 76.27], [10.515, 76.21], [10.30, 76.335], [10.19, 76.39], [10.11, 76.35], [9.97, 76.29], [9.87, 76.49], [9.59, 76.535], [9.45, 76.555],
          [9.32, 76.61], [9.25, 76.55], [9.17, 76.505], [8.89, 76.595], [8.73, 76.72], [8.49, 76.955], [8.40, 77.08], [8.30, 77.17]], 46, "rail", 0.25, 900).pts;
        // through Kochi the line keeps to the sea side of the metro and crosses to Kottayam below Thrippunithura
        { const K = [[66300, 111200], [66550, 113000], [66650, 115200], [66000, 117200], [65250, 118350], [64850, 119150], [64050, 120050], [63850, 121100], [64000, 122400], [64208, 123200], [64208, 124900], [64150, 126500], [64150, 129000], [64250, 131200], [64900, 133000], [66600, 134800], [69300, 136700], [72400, 138300], [74200, 139100]], dense = []; for (let i = 0; i < K.length - 1; i++) for (let t = 0; t < 1; t += 0.05) dense.push([K[i][0] + (K[i + 1][0] - K[i][0]) * t, K[i][1] + (K[i + 1][1] - K[i][1]) * t]);
          rp = [...rp.filter((q) => q[1] < 110400), ...smooth(dense, 6), ...rp.filter((q) => q[1] > 139700)]; }
        const offPlots = (x, y) => { for (const [px, py, r] of [[8319, 12968, 420], [13746, 21326, 420], [73777, 158680, 420], [64379, 119085, 400], [65905, 118286, 400], [11050, 17700, 900]]) { const d = Math.hypot(x - px, y - py) || 1; if (d < r) { x = px + (x - px) * r / d; y = py + (y - py) * r / d; } } return [x, y]; };
        // keep the line off the highways (except where it crosses them)
        const hg = new Map(); map.paths.forEach((P) => P.pts.forEach((q, i) => { const k = Math.floor(q[0] / 400) * 100000 + Math.floor(q[1] / 400), n = P.pts[Math.min(P.pts.length - 1, i + 1)], m = P.pts[Math.max(0, i - 1)]; if (!hg.has(k)) hg.set(k, []); hg.get(k).push([q[0], q[1], P.w, Math.atan2(n[1] - m[1], n[0] - m[0])]); }));
        for (let pass = 0; pass < 2; pass++) rp = rp.map(([x, y]) => { const gx = Math.floor(x / 400), gy = Math.floor(y / 400); for (let ax = gx - 1; ax <= gx + 1; ax++) for (let ay = gy - 1; ay <= gy + 1; ay++) for (const [qx, qy, w] of hg.get(ax * 100000 + ay) || []) { const d = Math.hypot(qx - x, qy - y), need = w / 2 + 170; if (d < need && d > 1) { const k = need / d; x = qx + (x - qx) * k; y = qy + (y - qy) * k; } } return [x, y]; });
        // round the Thrissur Swaraj Round and its temples
        rp = rp.map(([x, y]) => { const dx = x - 60950, dy = y - 99682, d = Math.hypot(dx, dy) || 1, w = Math.max(0, Math.min(1, (dy / d - 0.45) / 0.35)), RR = 2440 - 440 * w; return dx < 900 && d < RR ? [60950 + dx * RR / d, 99682 + dy * RR / d] : [x, y]; });
        rp = smooth(rp, 3);
        for (let i = 1; i < rp.length; i++) if (rp[i][1] <= rp[i - 1][1]) rp[i][1] = rp[i - 1][1] + 1;
        const STN = [["kasaragod_stn", "Kasaragod Station", "കാസർഗോഡ്", 12.49, 74.995, 420], ["kannur_stn", "Kannur Station", "കണ്ണൂർ", 11.87, 75.397], ["kozhikode_stn", "Kozhikode Station", "കോഴിക്കോട്", 11.25, 75.785],
          ["shoranur_stn", "Shoranur Jn", "ഷൊർണൂർ", 10.76, 76.27], ["thrissur_stn", "Thrissur Station", "തൃശ്ശൂർ", 10.515, 76.21, 102620], ["ernakulam_stn", "Ernakulam Jn", "എറണാകുളം", 9.97, 76.29],
          ["kottayam_stn", "Kottayam Station", "കോട്ടയം", 9.59, 76.535, -260], ["kollam_stn", "Kollam Jn", "കൊല്ലം", 8.89, 76.595], ["tvm_stn", "TVM Central", "തിരുവനന്തപുരം", 8.49, 76.955]];
        map.stationPlan = STN.map(([id, name, ml, lat, lon, dy]) => {
          const [gx, gy] = geo(lat, lon); let bi = 0, bd = Infinity; rp.forEach(([x, y], i) => { const d = Math.hypot(x - gx, y - gy); if (d < bd) { bd = d; bi = i; } });
          if (dy) { const ty = dy > 5000 ? dy : rp[bi][1] + dy; while (dy > 0 ? rp[bi][1] < ty : rp[bi][1] > ty) bi += Math.sign(dy); }
          // straighten the track through the station so the platforms run beside it
          const sx = rp[bi][0], sy = rp[bi][1];
          for (let i = 0; i < rp.length; i++) { const dy = Math.abs(rp[i][1] - sy); if (dy < 2700) { const q = Math.max(0, (dy - 820) / 1880), k = 1 - q * q * (3 - 2 * q); rp[i] = [rp[i][0] + (sx - rp[i][0]) * k, rp[i][1]]; } }
          return { id, name, ml, x: Math.round(sx), y: Math.round(sy) };
        });
        // easy curves: ease every kink out of the line, but leave the yards straight and stay off the highways
        rp = resample(rp, 150);
        const inYard = (y) => map.stationPlan.some((st) => Math.abs(st.y - y) < 900);
        for (let pass = 0; pass < 7; pass++) {
          for (let it = 0; it < 14; it++) rp = rp.map((q, i) => (i && i < rp.length - 1 && !inYard(q[1]) ? [(rp[i - 1][0] + 2 * q[0] + rp[i + 1][0]) / 4, (rp[i - 1][1] + 2 * q[1] + rp[i + 1][1]) / 4] : q));
          if (pass < 6) rp = rp.map((q, i) => { if (!i || i === rp.length - 1 || inYard(q[1])) return q; const a = rp[i - 1], b = rp[i + 1], h = Math.atan2(b[1] - a[1], b[0] - a[0]); let [x, y] = q; const gx = Math.floor(x / 400), gy = Math.floor(y / 400);
            for (let ax = gx - 1; ax <= gx + 1; ax++) for (let ay = gy - 1; ay <= gy + 1; ay++) for (const [qx, qy, w, ph] of hg.get(ax * 100000 + ay) || []) { if (Math.abs(Math.sin(ph - h)) > 0.72) continue; const d = Math.hypot(qx - x, qy - y), need = w / 2 + (y > 123000 && y < 131400 ? 300 : 160); if (d < need && d > 1) { const k = 1 + (need / d - 1) * 0.6; x = qx + (x - qx) * k; y = qy + (y - qy) * k; } }
            const dx = x - 60950, dy = y - 99682, d = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, (dy / d - 0.45) / 0.35)), RR = 2440 - 440 * t; if (dx < 900 && d < RR) { x = 60950 + dx * RR / d; y = 99682 + dy * RR / d; }
            return offPlots(x, y); });
          rp = resample(rp, 150);
        }
        rp = rp.map(([x, y]) => { for (const st of map.stationPlan) { const dy = Math.abs(y - st.y); const W = st.id === "thrissur_stn" ? 520 : 1110; if (dy < 790 + W) { const q = Math.max(0, (dy - 790) / W); return [st.x + (x - st.x) * q * q * (3 - 2 * q), y]; } } return [x, y]; });
        rp = resample(rp, 150);
        rp = rp.map((q, i) => (i && i < rp.length - 1 ? offPlots((rp[i - 1][0] + 2 * q[0] + rp[i + 1][0]) / 4, (rp[i - 1][1] + 2 * q[1] + rp[i + 1][1]) / 4) : q));
        map.railway = rp.map(([x, y]) => [Math.round(x), Math.round(y)]);
        // the highways bend round the station yards
        const stOut = map.stationPlan.map((st) => [st.x + 150, st.y, 880]);
        for (let pi = 0; pi < map.paths.length; pi++) {
          const P = map.paths[pi];
          let pts = P.pts.map(([x, y]) => { for (const [cx, cy, R] of stOut) { const d = Math.hypot(x - cx, y - cy), RR = R + P.w / 2; if (d < RR) { const k = RR / (d || 1); x = cx + (x - cx) * k; y = cy + (y - cy) * k; } } return [x, y]; });
          P.pts = resample(smooth(pts, 1), 110).map(([x, y]) => [Math.round(x), Math.round(y)]);
        }
        for (let i = 1; i < NH66.pts.length; i++) if (NH66.pts[i][1] <= NH66.pts[i - 1][1]) NH66.pts[i][1] = NH66.pts[i - 1][1] + 1;
        keepOut.push(...stOut);
      }
      // fast "is there a road or track here" lookup
      const roadGrid = new Map(); let roadGridN = 0, roadGridRail = false, roadGridRef = null;
      const buildRoadGrid = () => {
        if (roadGridRef !== map.paths || map.paths.length < roadGridN) { roadGrid.clear(); roadGridN = 0; roadGridRail = false; roadGridRef = map.paths; }
        const mark = (pts, pad) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 50)); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; for (let gx = Math.floor((x - pad) / 25); gx <= Math.floor((x + pad) / 25); gx++) for (let gy = Math.floor((y - pad) / 25); gy <= Math.floor((y + pad) / 25); gy++) if (Math.hypot(gx * 25 + 12.5 - x, gy * 25 + 12.5 - y) <= pad + 12) roadGrid.set(gx * 1000000 + gy, 1); } } };
        for (let i = roadGridN; i < map.paths.length; i++) mark(map.paths[i].pts, map.paths[i].w / 2 + 6);
        roadGridN = map.paths.length;
        if (map.railway && !roadGridRail) { mark(map.railway, 105); roadGridRail = true; }
      };
      const onRoad = (x, y) => { if (roadGridN !== map.paths.length || roadGridRef !== map.paths || (map.railway && !roadGridRail)) buildRoadGrid(); return roadGrid.has(Math.floor(x / 25) * 1000000 + Math.floor(y / 25)); };
      map.onRoad = onRoad;
      const rg = { ref: null, n: 0, cells: new Map() };
      const rectHit = (x, y, pad) => {
        if (rg.ref !== map.rects || map.rects.length < rg.n) { rg.ref = map.rects; rg.n = 0; rg.cells.clear(); }
        for (; rg.n < map.rects.length; rg.n++) { const r = map.rects[rg.n]; for (let gx = Math.floor((r.x - 60) / 256); gx <= Math.floor((r.x + r.w + 60) / 256); gx++) for (let gy = Math.floor((r.y - 60) / 256); gy <= Math.floor((r.y + r.h + 60) / 256); gy++) { const k = gx * 100000 + gy; if (!rg.cells.has(k)) rg.cells.set(k, []); rg.cells.get(k).push(r); } }
        const list = rg.cells.get(Math.floor(x / 256) * 100000 + Math.floor(y / 256)); if (!list) return false;
        if (pad > 60) return map.rects.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad);
        for (const r of list) if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) return true;
        return false;
      };
      const waterZones = () => map.zones.filter((z) => z.type === "water" && z !== sea);
      let wz = null, wzN = -1;
      const blocked2 = (x, y, pad) => inSea(x, y) || x > eastX(y) - 30 || y < 40 || y > H2 - 40 ||
        ((wzN !== map.zones.length ? (wz = waterZones(), wzN = map.zones.length) : 0), wz.some((z) => inZone(z, x, y))) ||
        rectHit(x, y, pad) ||
        onRoad(x, y) || (pad > 0 && (onRoad(x + Math.min(pad, 20), y) || onRoad(x - Math.min(pad, 20), y) || onRoad(x, y + Math.min(pad, 20)) || onRoad(x, y - Math.min(pad, 20)))) ||
        map.rings.some((g) => Math.abs(Math.hypot(g.cx - x, g.cy - y) - g.r) < g.w / 2 + 20);
      // place a block of w×h near (x, y): nothing solid, no road, on land
      const placeFree = (tx, ty, w, h, pad = 40, maxR = 4000) => {
        const ok = (cx, cy) => { for (let x = cx - w / 2; x <= cx + w / 2; x += Math.max(30, w / 8)) for (let y = cy - h / 2; y <= cy + h / 2; y += Math.max(30, h / 8)) if (blocked2(x, y, pad) || heightAt(map, x, y) > 40) return false; return !map.landmarks.some((l) => Math.hypot(l.x - cx, l.y - cy) < l.r + Math.max(w, h) / 2 + 60); };
        if (ok(tx, ty)) return [Math.round(tx), Math.round(ty)];
        for (let r = 150; r <= maxR; r += 150) { const n = Math.max(8, Math.round(r / 60)); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r; const x = tx + Math.cos(a) * r, y = ty + Math.sin(a) * r; if (ok(x, y)) return [Math.round(x), Math.round(y)]; } }
        return null;
      };
      map._placeFree = placeFree;
      // hills: the Western Ghats along the east edge, kunnu in the midlands
      const hills = [];
      const nearRect = (x, y, r) => map.rects.some((q) => Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y) < r + 140 + Math.max(q.w, q.h) / 2);
      const nearRoadR = (x, y, r) => { for (let a = 0; a < 6.28; a += 0.8) for (const f of [0.3, 0.7, 1]) if (onRoad(x + Math.cos(a) * r * f, y + Math.sin(a) * r * f)) return true; return onRoad(x, y); };
      for (let y = 300; y < H2 - 200; y += 900) {
        const x = eastX(y) - 240 - kr() * 480, r = 620 + kr() * 320, h = 280 + kr() * 220;
        if (!nearRect(x, y, r * 0.6) && !nearRoadR(x, y, r * 1.05)) hills.push({ x: Math.round(x), y, r: Math.round(r), h: Math.round(h) });
      }
      for (let i = 0; i < 3000 && hills.length < Math.min(700, Math.round(95 * K)); i++) {
        const y = 200 + kr() * (H2 - 400), span = eastX(y) - coastX(y) - 2600; if (span < 400) continue;
        const x = coastX(y) + 2000 + kr() * span, r = 350 + kr() * 340, h = 90 + kr() * 180;
        if (nearRect(x, y, r * 0.7) || blocked2(x, y, 60) || nearRoadR(x, y, r * 1.05) || hills.some((q) => Math.hypot(q.x - x, q.y - y) < q.r * 1.1)) continue;
        hills.push({ x: Math.round(x), y: Math.round(y), r: Math.round(r), h: Math.round(h) });
      }
      map.hills = hills;
      const CITIES = [["Kasaragod", 12.50, 75.03], ["Kannur", 11.875, 75.42], ["Kozhikode", 11.258, 75.83], ["Malappuram", 11.05, 76.10], ["Palakkad", 10.79, 76.62],
        ["Thrissur", 10.525, 76.30], ["Ernakulam", 9.985, 76.35], ["Alappuzha", 9.50, 76.36], ["Kollam", 8.89, 76.645], ["Thiruvananthapuram", 8.52, 76.96]];
      addTowns(map, { coastX, blocked2, kr, placeFree, cities: CITIES.map(([n, la, lo]) => [n, ...geo(la, lo)]) });
      // more trees to fill the bigger land: coconut palms along the coast, mixed trees inland, karimpana in Palakkad
      const treeOk2 = (x, y) => !blocked2(x, y, 50) && !map.trees.some((t) => Math.abs(t.x - x) < 80 && Math.abs(t.y - y) < 80 && Math.hypot(t.x - x, t.y - y) < 80) && !map.landmarks.some((l) => Math.hypot(l.x - x, l.y - y) < l.r * 0.6);
      const size = { coconut: [15, 72], mango: [26, 112], jack: [24, 104], euca: [11, 50], palm: [10, 46] };
      const palakkad = map.regions.find((r) => r.name === "Palakkad");
      for (let i = 0; i < 24000 && map.trees.length < Math.min(4800, Math.round(720 * K)); i++) {
        const y = 60 + kr() * (H2 - 120);
        const coast = i % 3 === 0;
        const x = coast ? coastX(y) + 170 + kr() * 380 : coastX(y) + 200 + kr() * (eastX(y) - coastX(y) - 230);
        if (!treeOk2(x, y)) continue;
        const u = (x - coastX(y)) / ((eastX(y) - coastX(y)) || 1), roll = kr();
        const inPkd = y > palakkad.y0 && y < palakkad.y1;
        const kind = u > 0.82 ? "euca" : coast ? "coconut" : inPkd && roll < 0.35 ? "palm" : roll < 0.1 ? "mango" : roll < 0.18 ? "jack" : roll < 0.72 ? "coconut" : "euca";
        map.trees.push({ x: Math.round(x), y: Math.round(y), r: size[kind][0], canopy: size[kind][1], kind });
      }
      // ---- Thrissur Round, rebuilt at a real scale: Swaraj Round road, Thekkinkadu maidan with big
      // shade trees, Vadakkunnathan temple (laterite walls, four gopurams, nalambalam, round
      // sreekovil, koothambalam), shops all round the outside, Paramekkavu and Thiruvambady
      // temples, and the Pooram kudamattam: two rows of dressed elephants at the south gopuram.
      // map.thrissur describes it for the client; map.rects carries the solid parts. ----
      {
        const V = map.landmarks.find((l) => l.id === "vadakkunnathan");
        const cx = Math.round(V.x), cy = Math.round(V.y), RR = 1400, RW = 130, WALL = 1200, WT = 34;
        let ts = 4111; const tr = () => ((ts = (ts * 16807) % 2147483647) / 2147483647);
        const T = { cx, cy, RR, RW, WALL, WT, shops: [], temples: [], elephants: [], lamps: [] };
        map.thrissur = T;
        // clear the old, small round
        map.rects = map.rects.filter((r) => Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy) > 700);
        map.rings = map.rings.filter((g) => Math.hypot(g.cx - cx, g.cy - cy) > 10);
        map.floors = map.floors.filter((f) => !(f.kind === "maidan" && Math.hypot(f.cx - cx, f.cy - cy) < 10));
        map.props = map.props.filter((p) => !((p.kind === "kuda" || p.kind === "aana") && Math.hypot(p.x - cx, p.y - cy) < 1000));
        map.roads = map.roads.filter((r) => r.w > 0 && r.h > 0);
        map.trees = map.trees.filter((t) => Math.hypot(t.x - cx, t.y - cy) > RR + 520);
        map.flat.push({ x: cx - RR - 800, y: cy - RR - 800, w: (RR + 800) * 2, h: (RR + 800) * 2 });
        map.floors.push({ kind: "maidan", cx, cy, r: RR - RW / 2 - 6 });
        const solid = (x, y, w, h, kind = "tsr") => map.rects.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), kind });
        // the Round itself, and the roads leaving it: MG Road west to the highway, and short roads N, E, S
        const ring = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; ring.push([Math.round(cx + Math.cos(a) * RR), Math.round(cy + Math.sin(a) * RR)]); }
        map.paths.push({ w: RW, pts: ring, ring: true });
        // the six roads that leave the Round, as in Thrissur, each running out to the highway it meets
        const RADIALS = [[-1.85, "Shoranur Road"], [-0.75, "Patturaikkal Road"], [0.45, "Palace Road"], [1.62, "MG Road"], [2.35, "Kuruppam Road"], [-2.75, "Poonkunnam Road"]];
        T.radials = RADIALS.map(([a]) => a);
        for (const [a, name] of RADIALS) {
          const ux = Math.cos(a), uy = Math.sin(a), pts = [];
          for (let d = RR + 20; d <= RR + 2600; d += 110) { const bend = Math.sin((d - RR) / 900) * 120; pts.push([Math.round(cx + ux * d - uy * bend), Math.round(cy + uy * d + ux * bend)]); }
          const end = pts[pts.length - 1];
          let best = null, bd = 7000;
          for (let pi = 0; pi < map.highways; pi++) for (const q of map.paths[pi].pts) { const vx = q[0] - end[0], vy = q[1] - end[1], d = Math.hypot(vx, vy); if (d < bd && (vx * ux + vy * uy) > -d * 0.3) { bd = d; best = q; } }
          if (best) { const n = Math.ceil(bd / 110); for (let k = 1; k <= n; k++) pts.push([Math.round(end[0] + (best[0] - end[0]) * k / n), Math.round(end[1] + (best[1] - end[1]) * k / n)]); }
          map.paths.push({ w: name === "MG Road" ? 80 : 68, name, pts });
          const lp = pts[Math.min(pts.length - 1, 10)]; map.labels.push([lp[0], lp[1], name]);
        }
        // Vadakkunnathan: square laterite wall with a gopuram in the middle of each side
        const h2 = WALL / 2, gap = 130;
        for (const side of [-1, 1]) {
          solid(cx - h2, cy + side * h2 - WT / 2, h2 - gap / 2, WT, "kwall"); solid(cx + gap / 2, cy + side * h2 - WT / 2, h2 - gap / 2, WT, "kwall");
          solid(cx + side * h2 - WT / 2, cy - h2 + WT / 2, WT, h2 - gap / 2 - WT / 2, "kwall"); solid(cx + side * h2 - WT / 2, cy + gap / 2, WT, h2 - gap / 2 - WT / 2, "kwall");
          // gopuram piers either side of each gate (you walk through the middle)
          solid(cx - 160, cy + side * h2 - 86, 108, 172); solid(cx + 52, cy + side * h2 - 86, 108, 172);
          solid(cx + side * h2 - 86, cy - 160, 172, 108); solid(cx + side * h2 - 86, cy + 52, 172, 108);
        }
        // nalambalam (the cloister round the shrines), open on the east and west
        const NW = 660, NH = 540, NT = 50;
        solid(cx - NW / 2, cy - NH / 2, NW, NT); solid(cx - NW / 2, cy + NH / 2 - NT, NW, NT);
        solid(cx - NW / 2, cy - NH / 2 + NT, NT, NH / 2 - NT - 40); solid(cx - NW / 2, cy + 40, NT, NH / 2 - NT - 40);
        solid(cx + NW / 2 - NT, cy - NH / 2 + NT, NT, NH / 2 - NT - 40); solid(cx + NW / 2 - NT, cy + 40, NT, NH / 2 - NT - 40);
        T.parts = { nal: [NW, NH, NT], round: [cx - 40, cy - 118], square: [cx - 40, cy + 118], kooth: [cx - 380, cy + 420, 210, 140], deepa: [cx + h2 - 150, cy], gap };
        solid(cx - 90, cy - 168, 100, 100); solid(cx - 88, cy + 70, 96, 96);       // the two sreekovils
        solid(cx - 485, cy + 350, 210, 140);                                   // koothambalam
        solid(cx + h2 - 157, cy - 7, 14, 14);                                  // deepasthambham at the east gate
        for (const [tx, ty] of [[-440, -430], [440, -430], [440, 420]]) map.trees.push({ x: cx + tx, y: cy + ty, r: 18, canopy: 120, kind: "mango" });
        // big shade trees on the maidan, leaving the four walkways to the gates clear
        for (let k = 0; k < 40 && map.trees.length; k++) {
          const a = tr() * Math.PI * 2, r = 720 + tr() * (RR - RW / 2 - 800);
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (Math.abs(x - cx) < 110 || Math.abs(y - cy) < 110) continue;
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) < 660 || y > cy + 640 && Math.abs(x - cx) < 460) continue;    // kudamattam ground
          if (map.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 150)) continue;
          map.trees.push({ x: Math.round(x), y: Math.round(y), r: 18, canopy: 110, kind: tr() < 0.6 ? "mango" : "jack" });
        }
        // kudamattam: Thiruvambady (red kudas) faces Paramekkavu (green kudas) across the ground
        for (const [row, y, face, umb] of [[0, cy + 780, 1, "#e0182a"], [1, cy + 1080, -1, "#1f8a4a"]]) {
          for (let k = -3; k <= 3; k++) {
            const x = cx + k * 84;
            T.elephants.push({ x, y, a: face > 0 ? Math.PI / 2 : -Math.PI / 2, umb, row });
            solid(x - 24, y - 54, 48, 108);
          }
        }
        // shops all round the outside of the Round, facing in (gaps where roads leave)
        const inner = RR + RW / 2 + 44;
        const gapsAt = T.radials;
        for (let a = 0.06; a < Math.PI * 2 - 0.03;) {
          const big = tr() < 0.16, front = big ? 220 : 110 + tr() * 80, depth = big ? 220 : 140 + tr() * 60;
          const da = front / (inner + depth / 2), mid = a + da / 2;
          const nearGap = gapsAt.some((g) => { let d = Math.abs(((mid - g) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); return d < 0.1; });
          const rC = inner + depth / 2, x = cx + Math.cos(mid) * rC, y = cy + Math.sin(mid) * rC;
          const zn = zoneAt(map, x, y);
          if (!nearGap && !(zn && zn.type !== "land")) {
            const fl = big ? 4 + Math.floor(tr() * 2) : 1 + Math.floor(tr() * 4);
            T.shops.push({ x: Math.round(x), y: Math.round(y), a: mid, w: Math.round(depth), d: Math.round(front), fl, roof: fl >= 2 && tr() < 0.7 ? "flat" : "tile", sign: Math.floor(tr() * 16), col: ["#f3e3b5", "#cfe8d6", "#f6d1b8", "#f4f1e6", "#cfe0ee", "#f2c9cf", "#e9e4a6", "#d9cbe8"][Math.floor(tr() * 8)] });
            const half = Math.max(Math.abs(Math.cos(mid)) * depth + Math.abs(Math.sin(mid)) * front, Math.abs(Math.sin(mid)) * depth + Math.abs(Math.cos(mid)) * front) * 0.36;
            solid(x - half, y - half, half * 2, half * 2);
          }
          a += da + (16 + tr() * 18) / inner;
        }
        // Paramekkavu (east) and Thiruvambady (north) temples, each with a wall, a gopuram facing the Round and a shrine
        for (const [id, ang, dist] of [["paramekkavu", 0, RR + 515], ["thiruvambady", Math.PI, RR + 515]]) {
          const tx = Math.round(cx + Math.cos(ang) * dist), ty = Math.round(cy + Math.sin(ang) * dist), S2 = 400, hh = S2 / 2;
          T.temples.push({ id, x: tx, y: ty, s: S2, face: ang + Math.PI });
          const g2 = 120;
          for (const side of [-1, 1]) {
            const facesX = Math.abs(Math.cos(ang)) > 0.5;
            // the wall side facing the Round gets the gate
            if (facesX ? side === -Math.sign(Math.cos(ang)) : false) { solid(tx + side * hh - WT / 2, ty - hh, WT, hh - g2 / 2, "kwall"); solid(tx + side * hh - WT / 2, ty + g2 / 2, WT, hh - g2 / 2, "kwall"); }
            else solid(tx + side * hh - WT / 2, ty - hh, WT, S2, "kwall");
            if (!facesX && side === -Math.sign(Math.sin(ang))) { solid(tx - hh, ty + side * hh - WT / 2, hh - g2 / 2, WT, "kwall"); solid(tx + g2 / 2, ty + side * hh - WT / 2, hh - g2 / 2, WT, "kwall"); }
            else solid(tx - hh, ty + side * hh - WT / 2, S2, WT, "kwall");
          }
          solid(tx - 62, ty - 62, 124, 124);
          for (const q of [-1, 1]) { const ox = -Math.sign(Math.round(Math.cos(ang))) * hh, oy = -Math.sign(Math.round(Math.sin(ang))) * hh, fxs = Math.abs(Math.cos(ang)) > 0.5; if (fxs) solid(tx + ox - 66, ty + q * 82 - 34, 132, 68); else solid(tx + q * 82 - 34, ty + oy - 66, 68, 132); }
          map.labels.push([tx, ty - hh - 40, id === "paramekkavu" ? "Paramekkavu" : "Thiruvambady"]);
          map.landmarks.push({ id, name: id === "paramekkavu" ? "Paramekkavu Temple" : "Thiruvambady Temple", ml: id === "paramekkavu" ? "പാറമേക്കാവ്" : "തിരുവമ്പാടി", x: tx, y: ty, r: 170 });
        }
        // places to pray (stand at the sreekovil door): the shrine faces east, you face it
        map.shrines = map.shrines || [];
        map.shrines.push({ id: "vadakkunnathan", name: "Vadakkunnathan", ml: "വടക്കുന്നാഥൻ", x: T.parts.round[0] + 92, y: T.parts.round[1], a: Math.PI });
        map.shrines.push({ id: "sankaranarayana", name: "Sankaranarayanan", ml: "ശങ്കരനാരായണൻ", x: T.parts.square[0] + 84, y: T.parts.square[1], a: Math.PI });
        for (const t of T.temples) map.shrines.push({ id: t.id, name: t.id === "paramekkavu" ? "Paramekkavu Bhagavathi" : "Thiruvambady Krishnan", ml: t.id === "paramekkavu" ? "പാറമേക്കാവിലമ്മ" : "തിരുവമ്പാടി കണ്ണൻ", x: Math.round(t.x + Math.cos(t.face) * 96), y: Math.round(t.y + Math.sin(t.face) * 96), a: t.face + Math.PI });
        // Thrissur Round's own label moves to the road
        const rl = map.landmarks.find((l) => l.id === "round"); if (rl) { rl.y = cy - RR; rl.x = cx; }
        const lb = map.labels.find((l) => l[2] === "Thrissur Round"); if (lb) { lb[0] = cx; lb[1] = cy - RR - 60; }
        const tk = map.landmarks.find((l) => l.id === "thekkinkadu"); if (tk) { tk.x = cx + 780; tk.y = cy + 780; tk.r = 160; }
        const tkl = map.labels.find((l) => l[2] === "Thekkinkadu Maidanam"); if (tkl) { tkl[0] = cx + 560; tkl[1] = cy + 480; }
      }
      // ---- famous places rebuilt properly: Palakkad Fort, Bekal Fort, St. Angelo Fort and the
      // Sree Padmanabhaswamy temple. map.sites describes them for the client; walls are solid. ----
      {
        map.sites = [];
        map.shrines = map.shrines || [];
        const solid = (x, y, w, h, kind = "tsr") => map.rects.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), kind });
        const clear = (cx, cy, R) => {
          map.rects = map.rects.filter((r) => Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy) > R);
          map.props = map.props.filter((p) => !(p.kind !== "npc" && Math.hypot(p.x - cx, p.y - cy) < R));
          map.trees = map.trees.filter((t) => Math.hypot(t.x - cx, t.y - cy) > R);
          // old small moats, islands and bridges of the previous version go too (never the sea)
          map.zones = map.zones.filter((z) => z.shape === "poly" || !(Math.hypot((z.cx ?? z.x + z.w / 2) - cx, (z.cy ?? z.y + z.h / 2) - cy) < R && (z.w || z.rx * 2 || 0) < R * 2.2));
          map.flat.push({ x: cx - R - 300, y: cy - R - 300, w: (R + 300) * 2, h: (R + 300) * 2 });
        };
        const wallLine = (x1, y1, x2, y2, t, kind) => {
          // a straight wall as one rect when it runs along an axis, else a chain of small blocks
          if (Math.abs(x1 - x2) < 1 || Math.abs(y1 - y2) < 1) { solid(Math.min(x1, x2) - t / 2, Math.min(y1, y2) - t / 2, Math.abs(x2 - x1) + t, Math.abs(y2 - y1) + t, kind); return; }
          const L = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(L / (t * 0.9));
          for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; solid(x - t / 2, y - t / 2, t, t, kind); }
        };
        // square fort: four walls with a gate, round bastions at the corners, an optional moat with a bridge
        const squareFort = (id, S, opts) => {
          const L = map.landmarks.find((l) => l.id === id); if (!L) return;
          const cx = Math.round(L.x), cy = Math.round(L.y), h = S / 2, T = opts.wallT || 34, gap = 120, moat = opts.moat || 0;
          clear(cx, cy, h + moat + 160);
          const side = opts.gate || "w";
          const seg = (sd) => {
            const pts = { n: [[cx - h, cy - h], [cx + h, cy - h]], s: [[cx - h, cy + h], [cx + h, cy + h]], w: [[cx - h, cy - h], [cx - h, cy + h]], e: [[cx + h, cy - h], [cx + h, cy + h]] }[sd];
            const [[x1, y1], [x2, y2]] = pts;
            if (sd !== side) { wallLine(x1, y1, x2, y2, T, "fwall"); return; }
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, ux = Math.sign(x2 - x1), uy = Math.sign(y2 - y1);
            wallLine(x1, y1, mx - ux * gap / 2, my - uy * gap / 2, T, "fwall"); wallLine(mx + ux * gap / 2, my + uy * gap / 2, x2, y2, T, "fwall");
          };
          for (const sd of ["n", "s", "w", "e"]) seg(sd);
          const B = opts.bast || 70;
          for (const [bx, by] of [[cx - h, cy - h], [cx + h, cy - h], [cx - h, cy + h], [cx + h, cy + h]]) solid(bx - B * 0.8, by - B * 0.8, B * 1.6, B * 1.6);
          if (moat) {
            const d = h + 70, w = moat;
            const gx = side === "w" ? -1 : side === "e" ? 1 : 0, gy = side === "n" ? -1 : side === "s" ? 1 : 0;
            map.zones.push({ type: "water", shape: "rect", x: cx - d - w, y: cy - d - w, w: (d + w) * 2, h: w });
            map.zones.push({ type: "water", shape: "rect", x: cx - d - w, y: cy + d, w: (d + w) * 2, h: w });
            map.zones.push({ type: "water", shape: "rect", x: cx - d - w, y: cy - d, w, h: d * 2 });
            map.zones.push({ type: "water", shape: "rect", x: cx + d, y: cy - d, w, h: d * 2 });
            // the bridge across the moat in front of the gate
            if (gx) map.zones.push({ type: "bridge", shape: "rect", x: gx < 0 ? cx - d - w - 10 : cx + d - 10, y: cy - 45, w: w + 20, h: 90 });
            else map.zones.push({ type: "bridge", shape: "rect", x: cx - 45, y: gy < 0 ? cy - d - w - 10 : cy + d - 10, w: 90, h: w + 20 });
          }
          L.r = Math.max(L.r, h + 40);
          const site = { type: "fort", id, cx, cy, S, T, B, gate: side, moat, stone: opts.stone || "granite", h: opts.wallH || 110 };
          map.sites.push(site);
          return site;
        };
        // ---- Palakkad Fort (Tipu's fort): granite, moat all round, Hanuman temple inside ----
        {
          const f = squareFort("palakkadfort", 1500, { wallT: 72, bast: 130, gate: "w", moat: 170, stone: "granite", wallH: 300 });
          if (f) {
            const { cx, cy } = f;
            f.inner = [{ kind: "shrine", x: cx + 330, y: cy - 360, s: 90, face: Math.PI }, { kind: "office", x: cx - 260, y: cy + 400, w: 360, d: 170 }, { kind: "office", x: cx + 300, y: cy + 400, w: 300, d: 170 }];
            solid(cx + 268, cy - 422, 124, 124); solid(cx - 440, cy + 315, 360, 170); solid(cx + 150, cy + 315, 300, 170);
            map.shrines.push({ id: "palakkad_hanuman", name: "Hanuman Temple, Palakkad Fort", ml: "കോട്ടയിലെ ഹനുമാൻ ക്ഷേത്രം", x: cx + 330 - 96, y: cy - 360, a: 0 });
            f.cannons = [[cx - 520, cy - 520, -2.4], [cx + 520, cy - 520, -0.8], [cx - 520, cy + 520, 2.4], [cx + 520, cy + 520, 0.8]];
            for (let k = 0; k < 10; k++) map.trees.push({ x: cx - 520 + (k % 5) * 250, y: cy + (k < 5 ? -150 : 110) + (k % 2) * 50, r: 16, canopy: 100, kind: k % 3 ? "mango" : "jack" });
          }
        }
        // ---- St. Angelo Fort, Kannur: laterite, bastions and cannons facing the sea (west) ----
        {
          { const L = map.landmarks.find((l) => l.id === "angelo"); if (L) { clear(L.x, L.y, 620); L.x = Math.round(coastX(L.y) + 330); } }      // on its headland, clear of the railway
          const f = squareFort("angelo", 600, { wallT: 50, bast: 74, gate: "s", moat: 0, stone: "laterite", wallH: 280 });
          if (f) {
            const { cx, cy } = f;
            f.cannons = []; for (let k = -2; k <= 2; k++) f.cannons.push([cx - 225, cy + k * 90, Math.PI]);
            f.inner = [{ kind: "office", x: cx + 90, y: cy - 150, w: 230, d: 120 }, { kind: "lighthouse", x: cx - 130, y: cy - 190 }];
            solid(cx - 25, cy - 210, 230, 120); solid(cx - 164, cy - 224, 68, 68);
          }
        }
        // ---- Bekal Fort: a big round laterite fort with bastions all round and the tall observation tower ----
        {
          const L = map.landmarks.find((l) => l.id === "bekal");
          if (L) {
            const cx = Math.round(L.x), cy = Math.round(L.y), R = 640, N = 14, T = 64;
            clear(cx, cy, R + 200);
            const pts = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
            for (let i = 0; i < N; i++) {
              const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % N];
              const midA = ((i + 0.5) / N) * Math.PI * 2;
              if (Math.abs(midA - 0) < 0.3) {   // gate on the east (land) side
                const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
                wallLine(x1, y1, mx, my - 60, T, "fwall"); wallLine(mx, my + 60, x2, y2, T, "fwall");
              } else wallLine(x1, y1, x2, y2, T, "fwall");
            }
            for (const [bx, by] of pts) solid(bx - 70, by - 70, 140, 140);
            solid(cx - 105, cy - 105, 210, 210);   // observation tower
            L.r = Math.max(L.r, R + 30);
            map.sites.push({ type: "roundfort", id: "bekal", cx, cy, R, N, T, stone: "laterite", h: 280, gateA: Math.PI / N });
            map.shrines.push({ id: "bekal_mukhyaprana", name: "Mukhyaprana Temple, Bekal", ml: "ബേക്കൽ മുഖ്യപ്രാണ ക്ഷേത്രം", x: cx + R + 230 - 75, y: cy - 190, a: 0 });
            map.sites.push({ type: "smalltemple", id: "bekal_temple", x: cx + R + 230, y: cy - 190, s: 90, face: Math.PI });
            solid(cx + R + 185, cy - 235, 90, 90);
          }
        }
        // ---- Sree Padmanabhaswamy temple: the seven-tier east gopuram, the Padmatheertham tank in
        // front, a granite wall round the temple, the corridor and the sreekovil inside ----
        {
          const L = map.landmarks.find((l) => l.id === "gopuram");
          if (L) {
            clear(L.x, L.y, 700); L.x -= 393;       // between the highway and the railway
            const cx = Math.round(L.x), cy = Math.round(L.y), W = 760, H = 640, T = 40, gap = 140;
            clear(cx, cy, 640);
            const hw = W / 2, hh = H / 2;
            wallLine(cx - hw, cy - hh, cx + hw, cy - hh, T, "fwall"); wallLine(cx - hw, cy + hh, cx + hw, cy + hh, T, "fwall");
            wallLine(cx - hw, cy - hh, cx - hw, cy + hh, T, "fwall");
            wallLine(cx + hw, cy - hh, cx + hw, cy - gap / 2, T, "fwall"); wallLine(cx + hw, cy + gap / 2, cx + hw, cy + hh, T, "fwall");
            // gopuram piers at the east gate
            solid(cx + hw - 130, cy - 253, 260, 176); solid(cx + hw - 130, cy + 77, 260, 176);
            // corridor (sheeveli pura) round the sreekovil, open on the east
            const CW = 420, CH = 340, CT = 34;
            solid(cx - CW / 2, cy - CH / 2, CW, CT); solid(cx - CW / 2, cy + CH / 2 - CT, CW, CT); solid(cx - CW / 2, cy - CH / 2, CT, CH);
            solid(cx + CW / 2 - CT, cy - CH / 2, CT, CH / 2 - 50); solid(cx + CW / 2 - CT, cy + 50, CT, CH / 2 - 50);
            solid(cx - 120, cy - 60, 150, 120);   // the sreekovil (long, for the reclining Padmanabha)
            // Padmatheertham tank in front of the gopuram
            map.zones.push({ type: "water", shape: "rect", x: cx + hw + 160, y: cy - 160, w: 225, h: 320 });
            L.x = cx + hw + 200; L.y = cy; L.r = 300;
            map.sites.push({ type: "padmanabha", id: "padmanabha", cx, cy, W, H, T, gap, CW, CH, CT, tank: [cx + hw + 160, cy - 160, 225, 320], h: 170 });
            map.shrines.push({ id: "padmanabha", name: "Sree Padmanabhaswamy", ml: "ശ്രീ പത്മനാഭസ്വാമി", x: cx + 75, y: cy, a: Math.PI });
          }
        }
      }
      // ---- more famous places: Fort Kochi on the shore (Chinese nets, St. Francis Church, Dutch
      // houses) with Mattancherry Palace, Guruvayur temple, Kovalam beach and Malampuzha dam ----
      {
        const solid = (x, y, w, h, kind = "tsr", extra) => map.rects.push(Object.assign({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), kind }, extra || {}));
        const clear = (cx, cy, R) => {
          map.rects = map.rects.filter((r) => Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy) > R);
          map.props = map.props.filter((p) => !(p.kind !== "npc" && Math.hypot(p.x - cx, p.y - cy) < R));
          map.trees = map.trees.filter((t) => Math.hypot(t.x - cx, t.y - cy) > R);
          map.zones = map.zones.filter((z) => z.shape === "poly" || !(Math.hypot((z.cx ?? z.x + z.w / 2) - cx, (z.cy ?? z.y + z.h / 2) - cy) < R && (z.w || z.rx * 2 || 0) < R * 2.2));
          map.flat.push({ x: cx - R - 300, y: cy - R - 300, w: (R + 300) * 2, h: (R + 300) * 2 });
        };
        const relabel = (oldName, x, y, text) => { const l = map.labels.find((q) => q[2] === oldName); if (l) { l[0] = x; l[1] = y; if (text) l[2] = text; } else map.labels.push([x, y, text || oldName]); };
        const COLS = ["#f3e3b5", "#cfe8d6", "#f6d1b8", "#cfe0ee", "#f2c9cf", "#e9e4a6"];
        // -- Fort Kochi, moved to the sea front --
        {
          const L = map.landmarks.find((l) => l.id === "fortkochi");
          if (L) {
            clear(L.x, L.y, 520);
            const y0 = Math.round(L.y), cxs = Math.round(coastX(y0)), fx = cxs + 560;
            clear(fx, y0, 700);
            relabel("Fort Kochi", fx, y0 - 470);
            L.x = fx; L.y = y0; L.r = 460;
            for (let k = 0; k < 5; k++) map.props.push({ kind: "cheenavala", x: cxs + 46, y: y0 - 380 + k * 190 });
            map.sites.push({ type: "church", id: "stfrancis", x: fx + 60, y: y0 - 270, w: 330, d: 180, face: Math.PI });
            solid(fx + 60 - 172, y0 - 270 - 96, 344, 192);
            map.labels.push([fx + 60, y0 - 400, "St. Francis Church"]);
            [[fx - 60, y0 - 20], [fx - 60, y0 + 150], [fx + 170, y0 + 10], [fx + 170, y0 + 190], [fx - 60, y0 + 320], [fx + 170, y0 + 360]].forEach(([x, y], i) => solid(x - 60, y - 55, 120, 110, "home", { face: -1, fl: 2, roof: "tile", col: COLS[i % COLS.length] }));
            // Mattancherry Palace (the Dutch Palace): a nalukettu round a courtyard, entrance on the west
            const px = fx + 760, py = y0 + 120, S = 520, T = 100;
            map.sites.push({ type: "palace", id: "mattancherry", x: px, y: py, s: S, t: T });
            solid(px - S / 2, py - S / 2, S, T); solid(px - S / 2, py + S / 2 - T, S, T); solid(px + S / 2 - T, py - S / 2 + T, T, S - 2 * T);
            solid(px - S / 2, py - S / 2 + T, T, S / 2 - T - 40); solid(px - S / 2, py + 40, T, S / 2 - T - 40);
            map.landmarks.push({ id: "mattancherry", name: "Mattancherry Palace", ml: "മട്ടാഞ്ചേരി കൊട്ടാരം", x: px, y: py, r: 200 });
            map.labels.push([px, py - S / 2 - 40, "Mattancherry Palace"]);
            map.shrines.push({ id: "pazhayannur", name: "Pazhayannur Bhagavathi (palace temple)", ml: "പഴയന്നൂർ ഭഗവതി", x: px + 60, y: py, a: Math.PI });
          }
        }
        // -- Guruvayur: north-west of Thrissur --
        {
          const T0 = map.thrissur, gx = map.guruvayurAt[0], gy = map.guruvayurAt[1], W = 1000, WT = 34, gap = 130, h2 = W / 2;
          clear(gx, gy, 960);
          for (const side of [-1, 1]) {
            solid(gx - h2, gy + side * h2 - WT / 2, W, WT, "kwall");
            solid(gx + side * h2 - WT / 2, gy - h2 + WT / 2, WT, h2 - gap / 2 - WT / 2, "kwall"); solid(gx + side * h2 - WT / 2, gy + gap / 2, WT, h2 - gap / 2 - WT / 2, "kwall");
            solid(gx + side * h2 - 86, gy - 160, 172, 108); solid(gx + side * h2 - 86, gy + 52, 172, 108);
          }
          const NW = 540, NH = 460, NT = 50;
          solid(gx - NW / 2, gy - NH / 2, NW, NT); solid(gx - NW / 2, gy + NH / 2 - NT, NW, NT);
          for (const sx of [-1, 1]) { solid(gx + sx * (NW / 2 - NT / 2) - NT / 2, gy - NH / 2 + NT, NT, NH / 2 - NT - 40); solid(gx + sx * (NW / 2 - NT / 2) - NT / 2, gy + 40, NT, NH / 2 - NT - 40); }
          solid(gx - 76, gy - 76, 152, 152);                    // sreekovil
          solid(gx + h2 - 180, gy - 10, 20, 20);               // golden flagstaff
          solid(gx + h2 - 120, gy - 8, 16, 16);                // deepasthambham
          map.zones.push({ type: "water", shape: "rect", x: gx - 220, y: gy - h2 - 330, w: 440, h: 260 });   // Rudratheertham
          const elephants = []; for (let k = 0; k < 5; k++) { const ex = gx + h2 + 180 + k * 110, ey = gy + 230; elephants.push({ x: ex, y: ey, a: -Math.PI / 2 }); solid(ex - 24, ey - 54, 48, 108); }
          map.sites.push({ type: "guruvayur", id: "guruvayur", cx: gx, cy: gy, W, WT, gap, nal: [NW, NH, NT], elephants, tank: [gx - 220, gy - h2 - 330, 440, 260] });
          { const [q] = nearestOn(gx + h2 + 60, gy, -1); if (q) map.paths.push({ w: 64, pts: [[gx + h2 + 40, gy], [Math.round((gx + h2 + 40 + q[0]) / 2), Math.round((gy + q[1]) / 2 + 120)], [q[0], q[1]]] }); }
          map.landmarks.push({ id: "guruvayur", name: "Guruvayur Temple", ml: "ഗുരുവായൂർ ക്ഷേത്രം", x: gx, y: gy, r: 340 });
          map.labels.push([gx, gy - h2 - 380, "Guruvayur"]);
          map.shrines.push({ id: "guruvayurappan", name: "Guruvayurappan", ml: "ഗുരുവായൂരപ്പൻ", x: gx + 100, y: gy, a: Math.PI });
        }
        // -- Kovalam: the crescent beach with the lighthouse on its rocks --
        {
          const L = map.landmarks.find((l) => l.id === "kovalam");
          if (L) {
            clear(L.x, L.y, 520);
            const y0 = Math.round(L.y), cxs = Math.round(coastX(y0)), kx = cxs + 280;
            clear(kx, y0, 620);
            relabel("Kovalam Beach", kx, y0 - 480);
            L.x = kx; L.y = y0; L.r = 420;
            const lh = [cxs + 130, y0 - 420];
            solid(lh[0] - 84, lh[1] - 84, 168, 168);
            for (const [ox, oy, w, h] of [[-120, 60, 90, 80], [70, -120, 120, 80], [-60, -130, 90, 70], [120, 80, 90, 70]]) solid(lh[0] + ox - w / 2, lh[1] + oy - h / 2, w, h, "rock");
            const shacks = []; for (let k = 0; k < 6; k++) { const sy = y0 - 230 + k * 110, sx = cxs + 330; shacks.push([sx, sy]); solid(sx - 36, sy - 30, 72, 60); }
            const umbrellas = []; for (let k = 0; k < 9; k++) umbrellas.push([cxs + 80 + (k % 2) * 46, y0 - 220 + k * 60, k]);
            const boats = [[cxs + 40, y0 + 330, 0.3], [cxs + 60, y0 + 420, -0.2], [cxs + 30, y0 + 250, 0.1]];
            map.sites.push({ type: "kovalam", id: "kovalam", lh, shacks, umbrellas, boats });
            map.labels.push([lh[0], lh[1] - 80, "Vizhinjam Lighthouse"]);
          }
        }
        // -- Malampuzha: a long dam wall, the reservoir behind it and the garden in front --
        {
          const L = map.landmarks.find((l) => l.id === "malampuzha");
          if (L) {
            const mx = Math.round(L.x), my = Math.round(L.y);
            clear(mx, my, 900);
            const DW = 1300, dy = my - 120;
            map.zones.push({ type: "water", shape: "rect", x: mx - DW / 2 - 50, y: dy - 760, w: DW + 100, h: 740 });
            solid(mx - DW / 2, dy - 60, DW, 120);
            for (const s2 of [-1, 1]) solid(mx + s2 * (DW / 2 + 40) - 40, dy - 60, 80, 120, "rock");
            const beds = [], fountains = [[mx, my + 230], [mx - 300, my + 330], [mx + 300, my + 330]];
            for (let k = 0; k < 10; k++) beds.push([mx - 450 + (k % 5) * 225, my + 120 + Math.floor(k / 5) * 330]);
            for (const [fx2, fy2] of fountains) solid(fx2 - 40, fy2 - 40, 80, 80);
            map.sites.push({ type: "dam", id: "malampuzha", mx, my, dy, DW, beds, fountains });
            for (let k = 0; k < 8; k++) map.trees.push({ x: mx - 560 + k * 160, y: my + 520, r: 14, canopy: 90, kind: k % 2 ? "mango" : "coconut" });
            L.y = my + 150; L.r = 420;
          }
        }
      }
      // tag each fort wall with its stone and height for the client
      for (const st of map.sites || []) {
        const c = [st.cx ?? st.x, st.cy ?? st.y], R = (st.S || st.R * 2 || st.W || 400) + 200;
        for (const r of map.rects) if (r.kind === "fwall" && !r.st && Math.hypot(r.x + r.w / 2 - c[0], r.y + r.h / 2 - c[1]) < R) { r.st = st.stone || "granite"; r.ht = st.h || 100; }
      }
      // keep town squares clear of trees
      map.trees = map.trees.filter((t) => !map.towns.some((tw) => t.x > tw.x - 520 && t.x < tw.x + 520 && t.y > tw.y - 480 && t.y < tw.y + 480));
      // five famous Kerala airports (Kannur, Calicut, Cochin, INS Garuda Kochi, Trivandrum) with runways & helipads
      map.airports = [];
      const APTS = [
        { id: "kannur_air", code: "CNN", name: "Kannur International Airport", ml: "കണ്ണൂർ അന്താരാഷ്ട്ര വിമാനത്താവളം", lat: 11.92, lon: 75.55 },
        { id: "calicut_air", code: "CCJ", name: "Calicut International Airport", ml: "കോഴിക്കോട് അന്താരാഷ്ട്ര വിമാനത്താവളം", lat: 11.14, lon: 75.95 },
        { id: "kochi_air", code: "COK", name: "Cochin International Airport", ml: "കൊച്ചി അന്താരാഷ്ട്ര വിമാനത്താവളം", lat: 10.155, lon: 76.40 },
        { id: "garuda_air", code: "INS", name: "INS Garuda Naval Air Station", ml: "ഐ.എൻ.എസ്. ഗരുഡ, കൊച്ചി", lat: 9.94, lon: 76.27, rLen: 1500 },
        { id: "tvm_air", code: "TRV", name: "Trivandrum International Airport", ml: "തിരുവനന്തപുരം അന്താരാഷ്ട്ര വിമാനത്താവളം", lat: 8.48, lon: 76.92 },
      ];
      // Full-size airports: runway, parallel taxiway, apron with three stands, terminal, control
      // tower, hangar, car park. Everything is measured from the middle of the runway (ax, ay), which
      // runs along y; the terminal is on the +x side.
      {
        const lineFree = new Map(), CG = 160;      // roads and the railway, on a grid fine enough not to miss any
        const mk = (pts, rad) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 80)); for (let q = 0; q <= n; q++) { const x = x1 + (x2 - x1) * q / n, y = y1 + (y2 - y1) * q / n; for (let a = Math.floor((x - rad) / CG); a <= Math.floor((x + rad) / CG); a++) for (let b = Math.floor((y - rad) / CG); b <= Math.floor((y + rad) / CG); b++) lineFree.set(a * 100000 + b, 1); } } };
        for (const P of map.paths) mk(P.pts, 110); if (map.railway) mk(map.railway, 130);
        const boxes = [...map.rects.map((r) => [r.x, r.y, r.x + r.w, r.y + r.h]), ...map.towns.map((t) => [t.x - 560, t.y - 520, t.x + 560, t.y + 520]), ...map.landmarks.map((l) => [l.x - l.r - 150, l.y - l.r - 150, l.x + l.r + 150, l.y + l.r + 150]), ...(map.stationPlan || []).map((t) => [t.x - 400, t.y - 700, t.x + 600, t.y + 700]), ...map.sites.filter((q) => q.x).map((q) => [q.x - 260, q.y - 260, q.x + 260, q.y + 260])];
        const clear = (x0, y0, x1, y1) => {
          if (y0 < 300 || y1 > H2 - 300) return false;
          for (let y = y0; y <= y1; y += 400) if (x0 < coastX(y) + 260 || x1 > eastX(y) - 700) return false;
          for (let a = Math.floor(x0 / CG); a <= Math.floor(x1 / CG); a++) for (let b = Math.floor(y0 / CG); b <= Math.floor(y1 / CG); b++) if (lineFree.has(a * 100000 + b)) return false;
          for (const q of boxes) if (q[0] < x1 && q[2] > x0 && q[1] < y1 && q[3] > y0) return false;
          for (let x = x0; x <= x1; x += 240) for (let y = y0; y <= y1; y += 240) { const z = zoneAt(map, x, y); if (z && z.type !== "land" && z.type !== "paddy") return false; }
          return true;
        };
        for (const ap of APTS) {
          const [gx, gy] = geo(ap.lat, ap.lon); let hit = null;
          for (const L of ap.rLen ? [4200, 3600, 3000] : [6400, 5600, 5000, 4400]) {
            const X0 = -420, X1 = 3150, half = L / 2 + 260, ok = (x, y) => clear(x + X0, y - half, x + X1, y + half);
            for (let r = 0; r <= 15000 && !hit; r += 240) { const n = r ? Math.max(8, Math.round(r / 150)) : 1; let bd = 1e9; for (let q = 0; q < n; q++) { const a = q / n * Math.PI * 2, x = Math.round(gx - 1400 + Math.cos(a) * r), y = Math.round(gy + Math.sin(a) * r); if (ok(x, y)) { hit = [x, y, L]; break; } } }
            if (hit) break;
          }
          if (!hit) continue;
          const [ax, ay, rLen] = hit, halfR = rLen / 2, sy = Math.min(1450, halfR - 500);
          const box = { x0: ax - 420, y0: ay - halfR - 260, x1: ax + 3150, y1: ay + halfR + 260 }; boxes.push([box.x0, box.y0, box.x1, box.y1]);
          map.flat.push({ x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 });
          map.floors.push({ kind: "runway", x: ax - 190, y: ay - halfR, w: 380, h: rLen });
          map.floors.push({ kind: "apron", x: ax + 575, y: ay - halfR + 200, w: 150, h: rLen - 400 });
          for (const cy of [-halfR + 200, halfR - 200]) map.floors.push({ kind: "apron", x: ax + 180, y: ay + cy - 75, w: 420, h: 150 });
          map.floors.push({ kind: "apron", x: ax + 720, y: ay - sy, w: 1360, h: sy * 2 });
          const hx = ax + 1150, hy = ay - sy - 190; map.floors.push({ kind: "apron", x: ax + 720, y: ay - sy - 420, w: 760, h: 430 });
          map.floors.push({ kind: "helipad", cx: hx + 160, cy: hy, r: 110 });
          const tx = ax + 2080, tw = 440, th = Math.min(2100, sy * 2 - 500), ty = ay - th / 2;
          map.floors.push({ x: tx, y: ty, w: tw, h: th, kind: "apron" });
          map.floors.push({ kind: "apron", x: tx + tw, y: ty - 60, w: 560, h: th + 120 });
          // walls: the glass front towards the planes, both ends; the road side stays open between its pillars
          map.rects.push({ x: tx, y: ty, w: 16, h: th, kind: "tsr" }, { x: tx, y: ty, w: tw, h: 16, kind: "tsr" }, { x: tx, y: ty + th - 16, w: tw, h: 16, kind: "tsr" });
          for (let q = 0; q <= 6; q++) map.rects.push({ x: tx + tw - 16, y: Math.round(ty + 16 + (th - 48) * q / 6), w: 16, h: 16, kind: "tsr" });
          for (const s2 of [-1, 1]) map.rects.push({ x: tx + 150, y: Math.round(ay + s2 * 330 - 150), w: 46, h: 300, kind: "tsr" });   // check-in counters
          map.rects.push({ x: tx + 60, y: ty - 330, w: 170, h: 170, kind: "tsr" });                                                  // control tower
          map.rects.push({ x: ax + 1560, y: ay + sy + 20, w: 480, h: 14, kind: "tsr" }, { x: ax + 1560, y: ay + sy + 20, w: 14, h: 360, kind: "tsr" }, { x: ax + 2026, y: ay + sy + 20, w: 14, h: 360, kind: "tsr" });   // hangar
          const cx = tx + 250; map.stores.push({ id: map.stores.length, kind: "airport", airportId: ap.id, name: ap.name, ml: ap.ml, x: cx, y: ay });
          map.props.push({ kind: "npc", role: "ticket", x: tx + 150, y: ay, a: 0, o: "kasavu", c: "#2a4fa8" });
          { const gx2 = tx + tw + 560, [q] = nearestOn(gx2, ay, -1); if (q) map.paths.push({ w: 84, pts: [[gx2 - 10, ay], [Math.round((gx2 + q[0]) / 2), Math.round((ay + q[1]) / 2)], [q[0], q[1]]] }); }
          map.landmarks.push({ id: ap.id, name: ap.name, ml: ap.ml, x: cx, y: ay, r: 700 });
          map.labels.push([ax + 1200, ay - halfR - 100, `✈️ ${ap.name} (${ap.code})`]);
          map.airports.push({ id: ap.id, code: ap.code, name: ap.name, ml: ap.ml, navy: !!ap.rLen, x: cx, y: ay, rx: ax, L: rLen, sy, tx, ty, tw, th, box, stands: ap.rLen ? [] : [-Math.min(950, sy - 480), 0, Math.min(950, sy - 480)], runway: { x: ax - 190, y: ay - halfR, w: 380, h: rLen }, helipad: { x: hx + 160, y: hy }, park: [[ax + 880, hy - 60], [ax + 880, hy + 130]] });
        }
      }
      const inAir = (x, y, m = 0) => map.airports.some((ap) => x > ap.box.x0 - m && x < ap.box.x1 + m && y > ap.box.y0 - m && y < ap.box.y1 + m);
      map.inAir = inAir;
      map.trees = map.trees.filter((t) => !inAir(t.x, t.y, 40));
      // Kerala Police Station & Central Jail (off the highway in central Kerala)
      {
        const [gjx, gjy] = geo(10.015, 76.36);
        const jspot = placeFree(gjx + 60, gjy, 640, 520, 30, 5000) || [gjx + 60, gjy];
        const jx = jspot[0] - 60, jy = jspot[1];
        map.flat.push({ x: jx - 260, y: jy - 240, w: 560, h: 480 });
        { const [q] = nearestOn(jx - 240, jy, -1); if (q) map.paths.push({ w: 56, pts: [[jx - 240, jy], [q[0], q[1]]] }); }
        map.rects.push({ x: jx - 190, y: jy - 190, w: 160, h: 110, kind: "shop", sign: ["Kerala Police", "പോലീസ് സ്റ്റേഷൻ"] });
        // Jail yard walls (top, right, bottom, and partial left leaving a gate)
        const J = { x: jx, y: jy - 90, w: 220, h: 200, workX: jx + 110, workY: jy + 10, outX: jx - 100, outY: jy + 10 };
        map.rects.push({ x: J.x, y: J.y, w: J.w, h: 18, kind: "stone" });
        map.rects.push({ x: J.x, y: J.y + J.h - 18, w: J.w, h: 18, kind: "stone" });
        map.rects.push({ x: J.x + J.w - 18, y: J.y, w: 18, h: J.h, kind: "stone" });
        map.rects.push({ x: J.x, y: J.y, w: 18, h: 65, kind: "stone" });
        map.rects.push({ x: J.x, y: J.y + J.h - 65, w: 18, h: 65, kind: "stone" });
        map.floors.push({ x: J.x + 18, y: J.y + 18, w: J.w - 36, h: J.h - 36, kind: "courtyard" });
        map.jail = J;
        map.landmarks.push({ id: "jail", name: "Central Jail", ml: "സെൻട്രൽ ജയിൽ", x: J.workX, y: J.workY, r: 220 });
        map.labels.push([J.workX, J.y - 40, "🚔 Police & Jail"]);
        map.trees = map.trees.filter((t) => !(t.x > jx - 240 && t.x < J.x + J.w + 40 && t.y > jy - 220 && t.y < J.y + J.h + 40));
      }
      // Game Portals (Kalimuttam Counters): walk into any ring, press E to join with friends inside, and return here after!
      {
        const nh = (yf) => { const y = Math.round(H2 * yf); return placeFree(nhAt(y) + 300, y, 330, 330, 20, 3000) || [Math.round(nhAt(y) + 300), y]; };
        const PORTALS = [
          { game: "vallam", name: "Vallamkali", ml: "വള്ളംകളി", emoji: "🚣", color: "#2b9fd6", yf: 0.78 },
          { game: "kutti",  name: "Kuttiyum Kolum", ml: "കുട്ടിയും കോലും", emoji: "🏏", color: "#8bc34a", yf: 0.44 },
          { game: "carrom", name: "Carrom", ml: "കാരംസ്", emoji: "🎯", color: "#f2c12e", yf: 0.28 },
          { game: "gotti",  name: "Gotti Kali", ml: "ഗോട്ടികളി", emoji: "🔮", color: "#5cb85c", yf: 0.14 },
          { game: "snakes", name: "Paambum Koniyum", ml: "പാമ്പും കോണിയും", emoji: "🐍", color: "#4caf50", yf: 0.65 },
          { game: "ludo",   name: "Ludo", ml: "ലുഡോ", emoji: "🎲", color: "#ff7043", yf: 0.75 },
          { game: "mono",   name: "Kachavadam", ml: "കച്ചവടം", emoji: "🏷️", color: "#29b6f6", yf: 0.69 },
          { game: "onam",   name: "Onam Games", ml: "ഓണക്കളികൾ", emoji: "🎉", color: "#ffa726", yf: 0.56 },
          { game: "race",   name: "Kerala Race", ml: "ഓട്ടം", emoji: "🏁", color: "#26c6da", yf: 0.39 },
          { game: "police", name: "Kallanum Policum", ml: "കള്ളനും പോലീസും", emoji: "👮", color: "#5c6bc0", yf: 0.60 },
          { game: "hide",   name: "Hide & Seek", ml: "ഒളിച്ചുകളി", emoji: "🙈", color: "#ffca28", yf: 0.71 },
          { game: "zombie", name: "Zombie Kerala", ml: "സോംബി കേരളം", emoji: "🧟", color: "#9ccc65", yf: 0.24 },
          { game: "shoot",  name: "Shooting Arena", ml: "വെടി", emoji: "🔫", color: "#ef5350", yf: 0.08 },
        ];
        map.portals = PORTALS.map((pt) => {
          const [px, py] = nh(pt.yf);
          map.flat.push({ x: px - 160, y: py - 160, w: 320, h: 320 });
          map.labels.push([px, py - 135, `${pt.emoji} ${pt.name}`]);
          return { ...pt, x: px, y: py, r: 120 };
        });
        map.trees = map.trees.filter((t) => !map.portals.some((pt) => Math.hypot(t.x - pt.x, t.y - pt.y) < 160));
      }
      // Thrissur Zoo & Wildlife Park (Puthur, east of Thrissur)
      {
        const [gzx, gzy] = geo(10.48, 76.29);
        const [zx, zy] = placeFree(gzx, gzy, 900, 780, 30, 5000) || [Math.round(gzx), Math.round(gzy)];
        map.flat.push({ x: zx - 420, y: zy - 360, w: 840, h: 720 });
        { const [q] = nearestOn(zx - 420, zy, -1); if (q) map.paths.push({ w: 52, pts: [[zx - 380, zy], [Math.round((zx - 380 + q[0]) / 2), Math.round((zy + q[1]) / 2)], [q[0], q[1]]] }); }
        // Zoo fence/walls around enclosures
        map.rects.push({ x: zx - 360, y: zy - 300, w: 720, h: 18, kind: "hedge" });
        map.rects.push({ x: zx - 360, y: zy + 282, w: 720, h: 18, kind: "hedge" });
        map.rects.push({ x: zx + 342, y: zy - 300, w: 18, h: 600, kind: "hedge" });
        map.rects.push({ x: zx - 360, y: zy - 300, w: 18, h: 220, kind: "hedge" });
        map.rects.push({ x: zx - 360, y: zy + 80, w: 18, h: 220, kind: "hedge" });
        map.rects.push({ x: zx - 390, y: zy - 90, w: 60, h: 40, kind: "shop", sign: ["Thrissur Zoo", "തൃശ്ശൂർ മൃഗശാല"] });
        map.zoo = { x: zx, y: zy, animals: [
          { kind: "lion", x: zx - 150, y: zy - 140 }, { kind: "tiger", x: zx + 150, y: zy - 140 },
          { kind: "elephant", x: zx - 140, y: zy + 130 }, { kind: "deer", x: zx + 140, y: zy + 130 },
          { kind: "deer", x: zx + 185, y: zy + 95 }, { kind: "peacock", x: zx, y: zy },
        ]};
        map.landmarks.push({ id: "zoo", name: "Thrissur Zoo", ml: "തൃശ്ശൂർ മൃഗശാല", x: zx, y: zy, r: 320 });
        map.labels.push([zx, zy - 330, "🦁 Thrissur Zoo"]);
        map.trees = map.trees.filter((t) => !(t.x > zx - 400 && t.x < zx + 400 && t.y > zy - 340 && t.y < zy + 340));
      }
      // Kerala Railway Line + Stations, Highway Petrol Pumps, and Buyable Tharavadu Houses
      {
        // (the line itself was laid with the highways)
        // smaller roads that ran through a yard go round it
        for (let pi = map.highways; pi < map.paths.length; pi++) { const P = map.paths[pi]; let hit = false; let pts = P.pts.map(([x, y]) => { for (const st of map.stationPlan) { const cx = st.x + 150, d = Math.hypot(x - cx, y - st.y), RR = 850 + P.w / 2; if (d < RR) { hit = true; let k = Math.sqrt(Math.max(0, RR * RR - (y - st.y) ** 2)); return [cx + (x < cx - 460 ? -k : k), y]; } } return [x, y]; }); if (hit) P.pts = resample(smooth(pts, 2), 110).map(([x, y]) => [Math.round(x), Math.round(y)]); }
        roadGridRef = null;
        const BIGSTN = new Set(["kozhikode_stn", "shoranur_stn", "ernakulam_stn", "thrissur_stn"]);
        map.stations = map.stationPlan.map(({ id, name, ml, x, y }) => {
          map.flat.push({ x: x - 620, y: y - 860, w: 1420, h: 1720 });
          const big = BIGSTN.has(id), W0 = big ? 520 : 276, wall = (a, b, w, h) => map.rects.push({ x: Math.round(x + a), y: Math.round(y + b), w, h, kind: "tsr", stn: id });
          wall(290, -470, 250, 318); wall(290, 152, 250, 318);                             // the two wings of the building, the booking hall between them
          wall(280, -760, 14, 300); wall(280, 460, 14, 300); wall(-W0 - 14, -760, 14, 1520);     // fences
          for (const v of [-760, 746]) { wall(-W0 - 14, v, W0 - 90, 14); wall(108, v, 172, 14); }
          wall(200, -480, 60, 310); wall(-260, -480, 60, 310);                                     // under the foot bridge stairs
          if (big) wall(-440, -700, 100, 1400);                                                  // the rake standing on the third line
          map.stores.push({ id: map.stores.length, kind: "station", sk: map.stationPlan.findIndex((q) => q.id === id), name, ml, x: Math.round(x + 455), y: Math.round(y + 96) });
          map.labels.push([x + 100, y - 820, `🚆 ${name}`]);
          return { id, name, ml, x, y, big };
        });
        // the approach road from each forecourt to the nearest road on that side
        for (const st of map.stations) { let b = null, bd = 9e6; map.paths.forEach((P) => P.pts.forEach((q) => { if (q[0] < st.x + 830) return; const d = (q[0] - st.x - 795) ** 2 + (q[1] - st.y) ** 2; if (d < bd) { bd = d; b = q; } })); if (b) map.paths.push({ w: 84, pts: resample([[st.x + 720, st.y], [st.x + 795, st.y], [Math.round((st.x + 795 + b[0]) / 2), Math.round(st.y + (b[1] - st.y) * 0.35)], [b[0], b[1]]], 110).map(([x, y]) => [Math.round(x), Math.round(y)]) }); }
        const pumpAt = [];
        for (let pi = 0; pi < map.highways; pi++) { const P = map.paths[pi].pts, every = pi === 0 ? 260 : 170; for (let i = Math.floor(every / 2); i < P.length - 20; i += every) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, off = map.paths[pi].w / 2 + 110; pumpAt.push([Math.round(a[0] - (b[1] - a[1]) / l * off), Math.round(a[1] + (b[0] - a[0]) / l * off)]); } }
        map.pumps = pumpAt.filter(([x, y]) => !blocked2(x, y, 10) || true).map(([x, y], i) => {
          map.flat.push({ x: x - 100, y: y - 100, w: 200, h: 200 });
          map.labels.push([x, y - 80, "⛽ Petrol Bunk"]);
          return { id: i + 1, x, y };
        });
        map.forSale = [];
      }
      // ---- town streets: rows of shops along the highway through each town, homes behind them,
      // and small villages in between. They're solid rects ("bldg"/"home"), so walls stop you. ----
      {
        const nh = map.paths[0].pts;
        const nhAt = (y) => { const i = Math.max(0, Math.min(nh.length - 2, Math.floor((y - nh[0][1]) / (nh[1][1] - nh[0][1])))); const a = nh[i], b = nh[i + 1], t = (y - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * t; };
        const SHOPS = [["Sree Krishna Stores", "ശ്രീകൃഷ്ണ സ്റ്റോഴ്സ്"], ["Malabar Bakery", "മലബാർ ബേക്കറി"], ["Lakshmi Textiles", "ലക്ഷ്മി ടെക്സ്റ്റൈൽസ്"], ["Jeevan Medicals", "ജീവൻ മെഡിക്കൽസ്"],
          ["Hotel Arya Bhavan", "ഹോട്ടൽ ആര്യഭവൻ"], ["Swarna Jewellery", "സ്വർണ്ണ ജ്വല്ലറി"], ["Mobile World", "മൊബൈൽ വേൾഡ്"], ["Kerala Hardwares", "കേരള ഹാർഡ്‌വെയർ"],
          ["Fancy Store", "ഫാൻസി സ്റ്റോർ"], ["Ammachi's Kitchen", "അമ്മച്ചീസ് കിച്ചൺ"], ["Book Stall", "ബുക്ക് സ്റ്റാൾ"], ["Bike Service", "ബൈക്ക് സർവീസ്"],
          ["Fresh Fish Market", "മീൻ മാർക്കറ്റ്"], ["Juice Corner", "ജ്യൂസ് കോർണർ"], ["Electricals", "ഇലക്ട്രിക്കൽസ്"], ["Bank of Kerala", "ബാങ്ക്"]];
        const COLS = ["#f3e3b5", "#cfe8d6", "#f6d1b8", "#f4f1e6", "#cfe0ee", "#f2c9cf", "#e9e4a6", "#d9cbe8"];
        let bs = 4242; const br = () => ((bs = (bs * 16807) % 2147483647) / 2147483647);
        const lmBlock = (x, y) => map.landmarks.some((l) => Math.hypot(l.x - x, l.y - y) < l.r + 160);
        const fits = (x, y, w, h) => {
          if (x < coastX(y) + 260 || x + w > eastX(y) - 60) return false;
          for (let px = x; px <= x + w; px += Math.max(20, w / 4)) for (let py = y; py <= y + h; py += Math.max(20, h / 4)) {
            if (blocked2(px, py, 26) || lmBlock(px, py) || heightAt(map, px, py) > 25) return false;
            if (map.inAir && map.inAir(px, py, 60)) return false;
            if ((map.stations || []).some((st) => px > st.x - 580 && px < st.x + 800 && Math.abs(st.y - py) < 860)) return false;
            if ((map.pumps || []).some((pm) => Math.hypot(pm.x - px, pm.y - py) < 240)) return false;
            if ((map.portals || []).some((pt) => Math.hypot(pt.x - px, pt.y - py) < 200)) return false;
            if (map.zoo && Math.abs(map.zoo.x - px) < 430 && Math.abs(map.zoo.y - py) < 370) return false;
            if (map.towns.some((tw) => px > tw.ox - 90 && px < tw.ox + 850 && py > tw.oy - 430 && py < tw.oy + 430)) return false;
          }
          return true;
        };
        const added = [];
        const addB = (r) => { map.rects.push(r); added.push(r); };
        // a row of buildings along one side of a road (any direction), between two point indexes
        const row = (P, i0, i1, side, setback, kind, dense) => {
          i0 = Math.max(0, i0); i1 = Math.min(P.length - 2, i1);
          let i = i0;
          while (i < i1) {
            const front = kind === "bldg" ? 80 + Math.round(br() * 90) : 110 + Math.round(br() * 40);
            const depth = kind === "bldg" ? 90 + Math.round(br() * 60) : 100 + Math.round(br() * 40);
            const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
            const nx = -dy * side, ny = dx * side, vertical = Math.abs(dy) >= Math.abs(dx);
            const cx = a[0] + nx * (setback + depth / 2), cy = a[1] + ny * (setback + depth / 2);
            const r = vertical ? { x: Math.round(cx - depth / 2), y: Math.round(cy - front / 2), w: depth, h: front, kind, face: nx > 0 ? -1 : 1 }
              : { x: Math.round(cx - front / 2), y: Math.round(cy - depth / 2), w: front, h: depth, kind, face: 1, fz: ny > 0 ? -1 : 1 };
            if (fits(r.x, r.y, r.w, r.h)) {
              r.col = COLS[Math.floor(br() * COLS.length)];
              if (kind === "bldg") { r.fl = Math.min(3, 1 + Math.floor(br() * (dense ? 3.2 : 2))); r.roof = r.fl >= 2 && br() < 0.6 ? "flat" : "tile"; r.sign = Math.floor(br() * SHOPS.length); }
              else { r.fl = br() < 0.3 ? 2 : 1; r.roof = "tile"; }
              addB(r);
              i += Math.max(1, Math.round((front + (kind === "bldg" ? 14 + br() * 40 : 90 + br() * 160)) / 110));
            } else i += 1;
          }
        };
        const nearestHw = (x, y) => { let best = null, bd = Infinity; for (let pi = 0; pi < map.highways; pi++) map.paths[pi].pts.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = [pi, i]; } }); return best; };
        for (const t of map.towns) {
          const [pi, i] = nearestHw(t.x, t.y), P = map.paths[pi].pts;
          for (const side of [-1, 1]) {
            row(P, i - 21, i + 21, side, map.paths[pi].w / 2 + 58, "bldg", true);          // shops facing the road
            row(P, i - 24, i + 24, side, map.paths[pi].w / 2 + 290, "home", false);       // houses behind
          }
        }
        // villages along every highway: a few shops and houses every few km
        for (let pi = 0; pi < map.highways; pi++) {
          const P = map.paths[pi].pts;
          for (let i = 25; i < P.length - 25; i += 38 + Math.floor(br() * 26)) {
            if (map.towns.some((t) => Math.hypot(t.x - P[i][0], t.y - P[i][1]) < 3200)) continue;
            for (const side of [-1, 1]) { row(P, i - 3, i + 3, side, map.paths[pi].w / 2 + 58, "bldg", false); row(P, i - 7, i + 7, side, map.paths[pi].w / 2 + 260, "home", false); }
          }
        }
        map.trees = map.trees.filter((tr) => !added.some((r) => tr.x > r.x - 40 && tr.x < r.x + r.w + 40 && tr.y > r.y - 40 && tr.y < r.y + r.h + 40));
        map.signs = SHOPS;
      }
      // ---- Kochi Metro: a viaduct over the highway from Aluva by Edappally to Thrippunithura, with
      // elevated stations. Stairs and escalators climb from the pavement on both sides. ----
      {
        const A = map.paths[1].pts, B = map.paths[0].pts, jn = A[0]; let bi = 0, bd = 1e18; B.forEach((q, i) => { const d = (q[0] - jn[0]) ** 2 + (q[1] - jn[1]) ** 2; if (d < bd) { bd = d; bi = i; } });
        let raw = [...A.slice(1, 84).reverse(), ...B.slice(bi + 1, bi + 92)]; for (let k = 0; k < 3; k++) raw = raw.map((q, i) => (i && i < raw.length - 1 ? [(raw[i - 1][0] + q[0] * 2 + raw[i + 1][0]) / 4, (raw[i - 1][1] + q[1] * 2 + raw[i + 1][1]) / 4] : q));
        const pts = resample(raw, 40), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        const M = { pts, cum, L: cum[cum.length - 1], H: 330, stations: [] }; map.metro = M;
        const NM = [["Aluva", "ആലുവ"], ["Kalamassery", "കളമശ്ശേരി"], ["CUSAT", "കുസാറ്റ്"], ["Edappally", "ഇടപ്പള്ളി"], ["Palarivattom", "പാലാരിവട്ടം"], ["Kaloor", "കലൂർ"], ["MG Road", "എം.ജി. റോഡ്"], ["Ernakulam South", "എറണാകുളം സൗത്ത്"], ["Vyttila", "വൈറ്റില"], ["Thrippunithura", "തൃപ്പൂണിത്തുറ"]];
        const railNear = [...map.railway.filter(([, y]) => y > 112000 && y < 132000), ...map.stations.filter((q) => q.id === "ernakulam_stn").flatMap((q) => [[q.x + 1000, q.y], [q.x + 1100, q.y], [q.x + 1200, q.y]])], clash = (at) => { const p = metroAt(M, at), a = metroAt(M, at - 380), b = metroAt(M, at + 380), h = Math.atan2(b.y - a.y, b.x - a.x), c = Math.cos(h), n = Math.sin(h); return railNear.some(([x, y]) => Math.abs((x - p.x) * c + (y - p.y) * n) < 740 && Math.abs((x - p.x) * n - (y - p.y) * c) < 345); };
        NM.forEach(([name, ml], k) => { const at0 = 700 + (M.L - 1400) * k / (NM.length - 1); let at = at0; for (let o = 0; o < 900; o += 50) { const c = [at0 + o, at0 - o].find((v) => v > 660 && v < M.L - 660 && !clash(v)); if (c != null) { at = c; break; } } const q = metroAt(M, at), q1 = metroAt(M, at - 380), q2 = metroAt(M, at + 380); M.stations.push({ id: "metro" + k, k, name, ml, s: at, x: Math.round(q.x), y: Math.round(q.y), h: Math.atan2(q2.y - q1.y, q2.x - q1.x) }); });
        for (const S of M.stations) {
          const c = Math.cos(S.h), n = Math.sin(S.h), loc = (x, y) => [(x - S.x) * c + (y - S.y) * n, (x - S.x) * n - (y - S.y) * c], wld = (u, v) => [S.x + u * c + v * n, S.y + u * n - v * c]; S.c = c; S.n = n;
          map.rects = map.rects.filter((r) => { if (!["bldg", "home", "house", "tsr", "cwall"].includes(r.kind)) return true; const [u, v] = loc(r.x + r.w / 2, r.y + r.h / 2), e = Math.max(r.w, r.h) * 0.6; return Math.abs(u) > 660 + e || Math.abs(v) > 262 + e; });
          map.trees = map.trees.filter((t) => { const [u, v] = loc(t.x, t.y); return Math.abs(u) > 700 || Math.abs(v) > 290; });
          for (const sv of [-1, 1]) for (const su of [-1, 1]) for (let u = 40; u <= 520; u += 40) { const [x, y] = wld(su * u, sv * 202); map.rects.push({ x: Math.round(x - 26), y: Math.round(y - 26), w: 52, h: 52, kind: "tsr" }); }
          for (const su of [-300, 0, 300]) for (const sv of [-1, 1]) { const [x, y] = wld(su, sv * 124); map.rects.push({ x: Math.round(x - 13), y: Math.round(y - 13), w: 26, h: 26, kind: "tsr" }); }      // columns of the station
          for (const su of [-1, 1]) for (const sv of [-1, 1]) { const [x, y] = wld(su * 650, sv * 268); map.rects.push({ x: Math.round(x - 26), y: Math.round(y - 26), w: 52, h: 52, kind: "tsr" }); }   // ticket kiosks
          for (const sv of [-1, 1]) { const [x, y] = wld(636, sv * 214); map.stores.push({ id: map.stores.length, kind: "metro", mk: S.k, name: S.name + " Metro", ml: S.ml, x: Math.round(x), y: Math.round(y) }); const [x2, y2] = wld(-636, sv * 214); map.stores.push({ id: map.stores.length, kind: "metro", mk: S.k, name: S.name + " Metro", ml: S.ml, x: Math.round(x2), y: Math.round(y2) }); }
          map.labels.push([S.x, S.y - 60, `Ⓜ️ ${name(S)}`]); map.flat.push({ x: S.x - 760, y: S.y - 760, w: 1520, h: 1520 });
        }
        for (let q = 0; q < M.L; q += 300) { const p = metroAt(M, q); map.flat.push({ x: p.x - 150, y: p.y - 150, w: 300, h: 300 }); if (!M.stations.some((S) => Math.abs(S.s - q) < 470)) map.rects.push({ x: Math.round(p.x - 10), y: Math.round(p.y - 10), w: 20, h: 20, kind: "tsr", pillar: 1 }); }
        function name(S) { return S.name + " Metro"; }
      }
      // ---- the countryside off the highways: village churches, mosques and temples, wide paddy
      // fields with a few palms on the bunds, and rubber plantations in the eastern midlands ----
      {
        let cs = 5150; const cr = () => ((cs = (cs * 16807) % 2147483647) / 2147483647);
        const TYPES = ["vchurch", "mosque", "smalltemple"];
        let n = 0;
        for (let pi = 0; pi < map.highways; pi++) {
          const P = map.paths[pi].pts;
          for (let i = 40; i < P.length - 40; i += pi === 0 ? 70 : 60) {
            const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sd = cr() < 0.5 ? -1 : 1;
            const nx = -(b[1] - a[1]) / l * sd, ny = (b[0] - a[0]) / l * sd;
            const type = TYPES[n % 3];
            const spot = placeFree(a[0] + nx * 520, a[1] + ny * 520, 330, 330, 30, 600);
            if (!spot) continue;
            n++;
            const [x, y] = spot, face = Math.atan2(-ny, -nx);      // facing the road
            if (type === "smalltemple") { map.sites.push({ type, id: "vt" + n, x, y, s: 70, face }); map.rects.push({ x: x - 56, y: y - 56, w: 112, h: 112, kind: "tsr" }); }
            else { map.sites.push({ type, id: type + n, x, y, face }); const t = Math.abs(Math.cos(face)) * 125 + Math.abs(Math.sin(face)) * 105, u = Math.abs(Math.sin(face)) * 125 + Math.abs(Math.cos(face)) * 105; map.rects.push({ x: Math.round(x - t), y: Math.round(y - u), w: Math.round(t * 2), h: Math.round(u * 2), kind: "tsr" }); }
            map.flat.push({ x: x - 170, y: y - 170, w: 340, h: 340 });
            map.trees = map.trees.filter((t) => Math.hypot(t.x - x, t.y - y) > 180);
          }
        }
        // paddy fields in the midlands and Kuttanad
        for (let k = 0; k < 70 && map.zones.filter((z) => z.type === "paddy").length < 40; k++) {
          const y = 3000 + cr() * (H2 - 6000), span = eastX(y) - coastX(y);
          const x = coastX(y) + 1500 + cr() * span * 0.55, w = 900 + Math.round(cr() * 700), h = 600 + Math.round(cr() * 500);
          const spot = placeFree(x, y, w + 100, h + 100, 20, 900);
          if (!spot || heightAt(map, spot[0], spot[1]) > 10) continue;
          map.zones.push({ type: "paddy", shape: "rect", x: Math.round(spot[0] - w / 2), y: Math.round(spot[1] - h / 2), w, h });
          map.trees = map.trees.filter((t) => !(t.x > spot[0] - w / 2 - 20 && t.x < spot[0] + w / 2 + 20 && t.y > spot[1] - h / 2 - 20 && t.y < spot[1] + h / 2 + 20));
          for (let j = 0; j < 4; j++) map.trees.push({ x: Math.round(spot[0] - w / 2 + cr() * w), y: Math.round(spot[1] + (j % 2 ? 1 : -1) * (h / 2 + 30)), r: 15, canopy: 72, kind: "coconut" });
        }
        // rubber estates: rows of slim trees
        let est = 0;
        for (let k = 0; k < 60 && est < 12; k++) {
          const y = 20000 + cr() * (H2 - 40000), span = eastX(y) - coastX(y);
          const x = coastX(y) + span * (0.5 + cr() * 0.3);
          const spot = placeFree(x, y, 760, 560, 20, 900);
          if (!spot) continue;
          est++;
          for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) map.trees.push({ x: Math.round(spot[0] - 315 + c * 90 + (r % 2) * 20), y: Math.round(spot[1] - 225 + r * 90), r: 8, canopy: 40, kind: "euca" });
          map.labels.push([spot[0], spot[1] - 300, "Rubber estate"]);
        }
      }
      // ---- beach chairs to sit on (Kovalam, Kozhikode, Fort Kochi, Alappuzha, Varkala, Kannur's Payyambalam)
      // and cricket and football grounds by the towns ----
      {
        map.chairs = [];
        for (const [lat, lon] of [[8.40, 76.98], [11.26, 75.77], [9.965, 76.24], [9.49, 76.32], [8.735, 76.70], [11.88, 75.36], [12.39, 75.03]]) {
          const [, gyy] = geo(lat, lon); let y0 = Math.round(gyy);
          for (let k = 0; k < 8; k++) { const y = y0 - 260 + k * 70, x = Math.round(coastX(y) + 60 + (k % 2) * 34); if (!rectHit(x, y, 20)) map.chairs.push({ x, y, a: Math.PI }); }
        }
        map.grounds = [];
        for (const [type, town] of [["football", "Malappuram"], ["football", "Kozhikode"], ["football", "Kannur"], ["cricket", "Ernakulam"], ["cricket", "Thiruvananthapuram"], ["cricket", "Thrissur"], ["football", "Kollam"]]) {
          const t = map.towns.find((q) => q.name === town); if (!t) continue;
          const W = type === "cricket" ? 1100 : 900, Hh = type === "cricket" ? 1000 : 600;
          const at2 = placeFree(t.x + 1500, t.y + 900, W + 120, Hh + 120, 20, 5000);
          if (!at2) continue;
          map.grounds.push({ type, x: at2[0], y: at2[1], w: W, h: Hh, town });
          map.landmarks.push({ id: `${type}_${town.toLowerCase()}`, name: `${town} ${type === "cricket" ? "Cricket" : "Football"} Ground`, ml: type === "cricket" ? "ക്രിക്കറ്റ് ഗ്രൗണ്ട്" : "ഫുട്ബോൾ ഗ്രൗണ്ട്", x: at2[0], y: at2[1], r: Math.round(Math.max(W, Hh) / 2) });
          map.flat.push({ x: at2[0] - W / 2 - 80, y: at2[1] - Hh / 2 - 80, w: W + 160, h: Hh + 160 });
          map.rects.push({ x: at2[0] - W / 2 - 60, y: at2[1] - Hh / 2 - 60, w: W + 120, h: Hh + 120, kind: "ground-area", soft: true });
          map.labels.push([at2[0], at2[1] - Hh / 2 - 90, type === "cricket" ? `🏏 ${town} Cricket Ground` : `⚽ ${town} Football Ground`]);
          map.trees = map.trees.filter((q) => !(Math.abs(q.x - at2[0]) < W / 2 + 80 && Math.abs(q.y - at2[1]) < Hh / 2 + 80));
          const [q] = nearestOn(at2[0] - W / 2 - 60, at2[1], -1); if (q) map.paths.push({ w: 52, pts: [[Math.round(at2[0] - W / 2 - 40), at2[1]], [q[0], q[1]]] });
        }
        // the soft markers only kept other things off the grounds while placing; they are not walls
        map.rects = map.rects.filter((r) => r.kind !== "ground-area");
      }
      // ---- the way in: a big "Welcome to Kerala" gate on NH 544 at Walayar, with cars, bikes,
      // scooties, autos and jeeps parked by it so you can pick one and drive off ----
      {
        const P = map.paths[1].pts, i = Math.max(5, P.length - 14), a = P[i], b = P[i - 1];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, hx = (b[0] - a[0]) / l, hy = (b[1] - a[1]) / l;   // heading into Kerala
        const nx = -hy, ny = hx, W = map.paths[1].w;
        const wel = { x: a[0], y: a[1], hx, hy, w: W + 40, park: [], spawn: [] };
        for (const sd of [-1, 1]) { const px = a[0] + nx * sd * (W / 2 + 40), py = a[1] + ny * sd * (W / 2 + 40); map.rects.push({ x: Math.round(px - 22), y: Math.round(py - 22), w: 44, h: 44, kind: "tsr" }); }
        // the parking ground just inside, on the left of the road
        const cx = a[0] + hx * 420 + nx * (W / 2 + 230), cy = a[1] + hy * 420 + ny * (W / 2 + 230);
        map.flat.push({ x: Math.round(cx - 380), y: Math.round(cy - 380), w: 760, h: 760 });
        map.floors.push({ x: Math.round(cx - 230), y: Math.round(cy - 200), w: 460, h: 400, kind: "courtyard" });
        const kinds = ["car", "car", "bike", "scooty", "auto", "jeep", "car", "bike", "scooty", "jeep"];
        kinds.forEach((v, k) => { const row = Math.floor(k / 5), col = k % 5; wel.park.push([Math.round(cx - 180 + col * 90), Math.round(cy - 90 + row * 170), -Math.PI / 2, v]); });
        for (let k = 0; k < 8; k++) wel.spawn.push([Math.round(a[0] + hx * (180 + (k % 4) * 40) + nx * ((k < 4 ? -1 : 1) * 60)), Math.round(a[1] + hy * (180 + (k % 4) * 40) + ny * ((k < 4 ? -1 : 1) * 60))]);
        map.welcome = wel;
        map.labels.push([Math.round(a[0]), Math.round(a[1] - 300), "🚪 Welcome to Kerala · Walayar"]);
        map.landmarks.push({ id: "welcome", name: "Welcome to Kerala gate", ml: "കേരളത്തിലേക്ക് സ്വാഗതം", x: Math.round(cx), y: Math.round(cy), r: 200 });
      }
      // ---- veedum parambum: house-and-land plots for sale, out along the highways. A laterite
      // compound wall with a gate to the road, a tiled house and coconut trees. Buy one with your
      // account and it stays in your name for everyone to see. ----
      {
        map.plots = [];
        const NAMES = [["Lakshmi Nivas", "ലക്ഷ്മി നിവാസ്"], ["Sreeragam", "ശ്രീരാഗം"], ["Thekkethil", "തെക്കേതിൽ"], ["Puthenveedu", "പുത്തൻവീട്"], ["Kizhakkethil", "കിഴക്കേതിൽ"],
          ["Vadakkethil", "വടക്കേതിൽ"], ["Padinjattethil", "പടിഞ്ഞാറ്റേതിൽ"], ["Mangalath", "മംഗലത്ത്"], ["Pallathu", "പള്ളത്ത്"], ["Kunnumpurath", "കുന്നുമ്പുറത്ത്"],
          ["Nandanam", "നന്ദനം"], ["Gokulam", "ഗോകുലം"], ["Thanal", "തണൽ"], ["Sneha Bhavan", "സ്നേഹഭവൻ"], ["Panchami", "പഞ്ചമി"], ["Kaveri", "കാവേരി"],
          ["Thottathil", "തോട്ടത്തിൽ"], ["Ambadi", "അമ്പാടി"], ["Vrindavanam", "വൃന്ദാവനം"], ["Chaithanyam", "ചൈതന്യം"]];
        let ps = 9090; const pr = () => ((ps = (ps * 16807) % 2147483647) / 2147483647);
        const COLS = ["#f3e3b5", "#cfe8d6", "#f6d1b8", "#f4f1e6", "#cfe0ee", "#f2c9cf", "#e9e4a6", "#d9cbe8"];
        const PW = 340, PH = 300, WT = 14;
        // people own these: a plot stays where it was, whatever else on the map changes
        const FIXED = [[8319,12968,"E"],[13746,21326,"W"],[17314,31342,"N"],[24744,37054,"E"],[30694,45703,"W"],[36054,54028,"W"],[40450,64098,"E"],[46391,72328,"E"],[52539,80755,"W"],[51277,91073,"E"],[53796,101266,"E"],[59486,109975,"W"],[64379,119085,"W"],[65424,129569,"W"],[66296,139906,"E"],[68238,150002,"W"],[73777,158680,"W"],[77210,168779,"W"],[83773,174683,"E"],[65905,118286,"E"],[64589,103136,"W"],[67336,98431,"N"],[73902,93809,"S"],[71221,115944,"S"],[75846,122826,"E"],[76475,130525,"E"],[74755,147248,"E"],[78713,154173,"N"],[83142,161008,"E"],[86258,168268,"W"],[88908,176497,"E"],[49083,72234,"S"],[63084,80492,"N"],[71068,78620,"S"],[76962,84176,"E"],[45005,64789,"E"],[50828,59147,"W"],[55385,52430,"W"],[62208,50113,"S"],[76445,120891,"N"]];
        for (let pi = 0; pi < map.highways && map.plots.length < 40; pi++) {
          const P = map.paths[pi].pts;
          for (let i = 30; i < P.length - 30 && map.plots.length < 40; i += pi === 0 ? 95 : 75) {
            const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = pr() < 0.5 ? -1 : 1;
            const nx = -(b[1] - a[1]) / l * side, ny = (b[0] - a[0]) / l * side;
            const off = map.paths[pi].w / 2 + 340;
            const fx = FIXED[map.plots.length], kept = fx && !map.inAir(fx[0], fx[1], 260) && [fx[0], fx[1]];
            const spot = kept || placeFree(a[0] + nx * off, a[1] + ny * off, PW + 60, PH + 60, 20, 500);
            if (!spot) continue;
            const [cx, cy] = spot, x = cx - PW / 2, y = cy - PH / 2;
            // the gate faces the road: pick the wall side nearest it
            const gs = kept ? fx[2] : Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? "W" : "E") : (ny > 0 ? "N" : "S");
            // whatever stood on this land makes way
            const onPlot = (r) => r.x < x + PW + 8 && r.x + r.w > x - 8 && r.y < y + PH + 8 && r.y + r.h > y - 8;
            map.sites = map.sites.filter((q) => !(["vchurch", "mosque", "smalltemple"].includes(q.type) && map.rects.some((r) => r.kind === "tsr" && onPlot(r) && q.x > r.x && q.x < r.x + r.w && q.y > r.y && q.y < r.y + r.h)));
            map.rects = map.rects.filter((r) => !(onPlot(r) && ["bldg", "home", "house", "tsr"].includes(r.kind)));
            const wall = (wx, wy, ww, wh) => map.rects.push({ x: Math.round(wx), y: Math.round(wy), w: Math.round(ww), h: Math.round(wh), kind: "cwall" });
            const G = 70;
            if (gs === "N") { wall(x, y, PW / 2 - G / 2, WT); wall(x + PW / 2 + G / 2, y, PW / 2 - G / 2, WT); } else wall(x, y, PW, WT);
            if (gs === "S") { wall(x, y + PH - WT, PW / 2 - G / 2, WT); wall(x + PW / 2 + G / 2, y + PH - WT, PW / 2 - G / 2, WT); } else wall(x, y + PH - WT, PW, WT);
            if (gs === "W") { wall(x, y + WT, WT, PH / 2 - G / 2 - WT); wall(x, y + PH / 2 + G / 2, WT, PH / 2 - G / 2 - WT); } else wall(x, y + WT, WT, PH - 2 * WT);
            if (gs === "E") { wall(x + PW - WT, y + WT, WT, PH / 2 - G / 2 - WT); wall(x + PW - WT, y + PH / 2 + G / 2, WT, PH / 2 - G / 2 - WT); } else wall(x + PW - WT, y + WT, WT, PH - 2 * WT);
            const gate = gs === "N" ? [cx, y] : gs === "S" ? [cx, y + PH] : gs === "W" ? [x, cy] : [x + PW, cy];
            // the house, set back from the gate, facing it
            const hw = 150, hh = 130;
            const home = gs === "N" || gs === "S"
              ? { x: Math.round(cx - hw / 2), y: Math.round(gs === "N" ? y + PH - WT - 30 - hh : y + WT + 30), w: hw, h: hh, kind: "home", face: 1, fz: gs === "N" ? -1 : 1, fl: pr() < 0.4 ? 2 : 1, roof: "tile", col: COLS[Math.floor(pr() * COLS.length)], plot: map.plots.length }
              : { x: Math.round(gs === "W" ? x + PW - WT - 30 - hh : x + WT + 30), y: Math.round(cy - hw / 2), w: hh, h: hw, kind: "home", face: gs === "W" ? -1 : 1, fl: pr() < 0.4 ? 2 : 1, roof: "tile", col: COLS[Math.floor(pr() * COLS.length)], plot: map.plots.length };
            map.rects.push(home);
            for (const [tx, ty] of [[x + 40, y + 40], [x + PW - 40, y + 40], [x + 40, y + PH - 40], [x + PW - 40, y + PH - 40]]) map.trees.push({ x: Math.round(tx), y: Math.round(ty), r: 15, canopy: 72, kind: pr() < 0.75 ? "coconut" : "mango" });
            map.flat.push({ x: x - 30, y: y - 30, w: PW + 60, h: PH + 60 });
            map.floors.push({ x: x + WT, y: y + WT, w: PW - 2 * WT, h: PH - 2 * WT, kind: "courtyard" });
            let tn = null, td = Infinity; for (const t of map.towns) { const d = Math.hypot(t.x - cx, t.y - cy); if (d < td) { td = d; tn = t; } }
            const price = Math.round((td < 6000 ? 3000 : td < 15000 ? 1800 : 900) * (0.85 + pr() * 0.3) / 50) * 50;
            const nm = NAMES[map.plots.length % NAMES.length];
            map.plots.push({ id: "plot" + map.plots.length, name: nm[0], ml: nm[1], x: Math.round(cx), y: Math.round(cy), w: PW, h: PH, gate: gate.map(Math.round), gs, price, near: tn ? tn.name : "" });
          }
        }
        map.forSale = [];
      }
      // ---- coconut groves: thousands of extra palms (thick by the coast, round every home,
      // thinner inland). Solid like trees, drawn by the client as instanced palms. ----
      {
        let gs = 777; const gr = () => ((gs = (gs * 16807) % 2147483647) / 2147483647);
        const C = 120, block = new Set(), key = (x, y) => Math.floor(x / C) * 100000 + Math.floor(y / C);
        const markLine = (pts, rad) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 40); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; for (let dx = -rad; dx <= rad; dx += C / 2) for (let dy = -rad; dy <= rad; dy += C / 2) block.add(key(x + dx, y + dy)); } } };
        // two real lanes: the tar runs right up to the shops' footpath, so full-size cars and buses fit
        for (let pi = 0; pi < map.highways; pi++) map.paths[pi].w = Math.round(map.paths[pi].w * 1.55);
        for (const pth of map.paths) markLine(pth.pts, pth.w / 2 + 50);
        if (map.railway) markLine(map.railway, 90);
        const boxOut = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x += C / 2) for (let y = y0; y <= y1; y += C / 2) block.add(key(x, y)); };
        for (const r of map.roads) boxOut(r.x - 40, r.y - 40, r.x + r.w + 40, r.y + r.h + 40);
        for (const f of map.floors) if (!f.pts) boxOut(f.x - 30, f.y - 30, f.x + f.w + 30, f.y + f.h + 30);
        for (const ap of map.airports || []) boxOut(ap.box.x0 - 60, ap.box.y0 - 60, ap.box.x1 + 60, ap.box.y1 + 60);
        for (const st of map.stations || []) boxOut(st.x - 640, st.y - 880, st.x + 820, st.y + 880);
        if (map.metro) { markLine(map.metro.pts, 90); for (const S of map.metro.stations) boxOut(S.x - 640, S.y - 640, S.x + 640, S.y + 640); }
        for (const pm of map.pumps || []) boxOut(pm.x - 240, pm.y - 240, pm.x + 240, pm.y + 240);
        for (const pt of map.portals || []) boxOut(pt.x - 210, pt.y - 210, pt.x + 210, pt.y + 210);
        for (const tw of map.towns) boxOut(tw.ox - 100, tw.oy - 440, tw.ox + 860, tw.oy + 440);
        if (map.zoo) boxOut(map.zoo.x - 440, map.zoo.y - 380, map.zoo.x + 440, map.zoo.y + 380);
        if (map.jail) boxOut(map.jail.x - 260, map.jail.y - 240, map.jail.x + map.jail.w + 60, map.jail.y + map.jail.h + 60);
        const groves = [];
        const ok = (x, y) => {
          if (x < coastX(y) + 230 || x > eastX(y) - 80 || y < 60 || y > H2 - 60 || block.has(key(x, y))) return false;
          const z = zoneAt(map, x, y); if (z && z.type !== "land") return false;
          if (map.landmarks.some((l) => Math.abs(l.x - x) < l.r + 140 && Math.abs(l.y - y) < l.r + 140)) return false;
          if (map.thrissur && (Math.hypot(x - map.thrissur.cx, y - map.thrissur.cy) < map.thrissur.RR + 420 || map.thrissur.temples.some((t) => Math.abs(t.x - x) < t.s / 2 + 60 && Math.abs(t.y - y) < t.s / 2 + 60))) return false;
          const near = nearby(map, x, y);
          for (const r of near.rects) if (x > r.x - 46 && x < r.x + r.w + 46 && y > r.y - 46 && y < r.y + r.h + 46) return false;
          for (const t of near.trees) if (Math.abs(t.x - x) < 60 && Math.abs(t.y - y) < 60) return false;
          return heightAt(map, x, y) < 320;
        };
        const S2 = 170;
        for (let y = 100; y < H2 - 100; y += S2) {
          const cx = coastX(y), ex = eastX(y);
          for (let x = cx + 240; x < ex - 100; x += S2) {
            const d = x - cx, p = d < 2600 ? 0.24 : d < 9000 ? 0.07 : 0.016;
            if (gr() > p) continue;
            const px = Math.round(x + (gr() - 0.5) * S2 * 0.8), py = Math.round(y + (gr() - 0.5) * S2 * 0.8);
            if (!ok(px, py)) continue;
            if (groves.length && Math.abs(groves[groves.length - 1][0] - px) < 70 && Math.abs(groves[groves.length - 1][1] - py) < 70) continue;
            groves.push([px, py]);
          }
        }
        // two or three palms round every house
        for (const r of map.rects) {
          if (r.kind !== "home") continue;
          for (let k = 0; k < 3; k++) {
            const a = gr() * Math.PI * 2, rr = Math.max(r.w, r.h) / 2 + 70 + gr() * 60;
            const px = Math.round(r.x + r.w / 2 + Math.cos(a) * rr), py = Math.round(r.y + r.h / 2 + Math.sin(a) * rr);
            if (ok(px, py) && !groves.some(([gx, gy]) => Math.abs(gx - px) < 60 && Math.abs(gy - py) < 60)) groves.push([px, py]);
          }
        }
        map.groves = groves;
      }
      // spawn points along the highway
      map.spawns = [];
      for (const [x, y] of map.paths[0].pts) for (const off of [-150, 150]) if (!blocked2(x + off, y, 30) && map.spawns.length < 400 && Math.round(y) % 2 === 0) map.spawns.push([Math.round(x + off), Math.round(y)]);
      void W2;
    }

    map.spawns = map.spawns.filter(([x, y]) => { const r = resolveCircle(map, x, y, 18); return Math.hypot(r.x - x, r.y - y) < 1 && !inWater(map, x, y) && heightAt(map, x, y) < 60; });
    return map;
  })();

  // make the shooting maps 25% bigger: spread everything out; small objects keep their size
  function scaleMap(m, k) {
    const keep = new Set(["auto", "crate", "bench"]);
    m.world = { w: Math.round(m.world.w * k), h: Math.round(m.world.h * k) };
    for (const z of m.zones) {
      if (z.shape === "ellipse") { z.cx *= k; z.cy *= k; z.rx *= k; z.ry *= k; }
      else { z.x *= k; z.y *= k; z.w *= k; z.h *= k; }
    }
    for (const r of [...m.roads, ...m.floors]) { r.x *= k; r.y *= k; r.w *= k; r.h *= k; }
    for (const r of m.rects) {
      if (keep.has(r.kind)) { r.x = (r.x + r.w / 2) * k - r.w / 2; r.y = (r.y + r.h / 2) * k - r.h / 2; }
      else if (r.kind === "house" || r.kind === "laterite" || r.kind === "rail" || r.kind === "hedge" || r.kind === "stone") {
        // walls: stretch their length, keep their thickness
        const thin = Math.min(r.w, r.h), horiz = r.w >= r.h;
        r.x *= k; r.y *= k;
        if (horiz) { r.w *= k; r.h = thin; } else { r.h *= k; r.w = thin; }
      } else { r.x *= k; r.y *= k; r.w *= k; r.h *= k; }
    }
    for (const t of m.trees) { t.x *= k; t.y *= k; }
    for (const p of m.props) { p.x *= k; p.y *= k; if (p.w) p.w *= k; }
    m.spawns = m.spawns.map(([x, y]) => [x * k, y * k]);
    m.labels = m.labels.map(([x, y, t]) => [x * k, y * k, t]);
  }
  for (const m of [GRAMAM, KAYAL, MUNNAR]) scaleMap(m, 1.25);

  // =====================================================================
  // KAVALA — a junction town for Kallanum Policum (cops & robbers)
  // A grid of roads; shops to loot; the police station with its jail in the middle-right;
  // the thieves' kalappura (old barn) hideout in the bottom-left corner.
  // =====================================================================
  const KAVALA = (() => {
    const shop = (x, y, w, h, sign) => ({ x, y, w, h, kind: "shop", sign });
    const loot = [
      { id: 1, x: 1030, y: 470, em: "💍", name: "Jewellery", ml: "ജ്വല്ലറി", value: 1500, big: true },
      { id: 2, x: 1400, y: 470, em: "☕", name: "Chayakada", ml: "ചായക്കട", value: 200 },
      { id: 3, x: 2150, y: 470, em: "🏦", name: "Bank", ml: "ബാങ്ക്", value: 2000, big: true },
      { id: 4, x: 2550, y: 470, em: "💊", name: "Medicals", ml: "മെഡിക്കൽസ്", value: 400 },
      { id: 5, x: 930, y: 610, em: "👕", name: "Textiles", ml: "തുണിക്കട", value: 600 },
      { id: 6, x: 1480, y: 1212, em: "📺", name: "Electronics", ml: "ഇലക്ട്രോണിക്സ്", value: 1000, big: true },
      { id: 7, x: 880, y: 1378, em: "🍬", name: "Pettikada", ml: "പെട്ടിക്കട", value: 250 },
      { id: 8, x: 1430, y: 2066, em: "🐟", name: "Fish market", ml: "മീൻ ചന്ത", value: 300 },
      { id: 9, x: 2450, y: 1388, em: "🛒", name: "Supermarket", ml: "സൂപ്പർമാർക്കറ്റ്", value: 700 },
    ];
    const rects = [
      shop(900, 280, 260, 150, ["ജ്വല്ലറി", "JEWELLERY"]),
      shop(1300, 300, 200, 130, ["ചായക്കട", "CHAYAKADA"]),
      shop(2000, 260, 300, 170, ["ബാങ്ക്", "KAVALA BANK"]),
      shop(2450, 300, 200, 130, ["മെഡിക്കൽസ്", "MEDICALS"]),
      shop(800, 640, 260, 150, ["തുണിക്കട", "TEXTILES"]),
      shop(1350, 1020, 260, 150, ["ഇലക്ട്രോണിക്സ്", "ELECTRONICS"]),
      shop(800, 1400, 160, 110, ["പെട്ടിക്കട", "PETTIKADA"]),
      shop(1300, 1900, 260, 130, ["മീൻ ചന്ത", "FISH MARKET"]),
      shop(2300, 1420, 300, 160, ["സൂപ്പർമാർക്കറ്റ്", "SUPERMARKET"]),
      // police station and the jail (a walled yard with one gate on the road side)
      shop(2500, 640, 320, 170, ["പോലീസ് സ്റ്റേഷൻ", "POLICE STATION"]),
      { x: 1980, y: 700, w: 340, h: 20, kind: "laterite" },
      { x: 1980, y: 720, w: 20, h: 300, kind: "laterite" },
      { x: 2300, y: 720, w: 20, h: 300, kind: "laterite" },
      { x: 1980, y: 1000, w: 120, h: 20, kind: "laterite" },
      { x: 2180, y: 1000, w: 140, h: 20, kind: "laterite" },
      // the kalappura hideout: three walls, open to the road
      { x: 100, y: 2220, w: 20, h: 340, kind: "laterite" },
      { x: 480, y: 2220, w: 20, h: 340, kind: "laterite" },
      { x: 100, y: 2540, w: 400, h: 20, kind: "laterite" },
      // houses
      shop(150, 150, 220, 160), shop(3200, 150, 240, 160), shop(150, 800, 220, 160), shop(3200, 800, 240, 170),
      shop(150, 1500, 220, 160), shop(3220, 2260, 220, 150), shop(2600, 2260, 200, 140), shop(820, 2250, 200, 140),
      { x: 2200, y: 2270, w: 180, h: 150, kind: "temple" },
      // compound walls to dodge round
      { x: 700, y: 900, w: 24, h: 220, kind: "laterite" }, { x: 1520, y: 640, w: 170, h: 24, kind: "laterite" },
      { x: 2000, y: 1700, w: 24, h: 250, kind: "laterite" }, { x: 2650, y: 1820, w: 220, h: 24, kind: "laterite" },
      { x: 330, y: 620, w: 24, h: 140, kind: "laterite" }, { x: 3300, y: 1120, w: 200, h: 24, kind: "laterite" },
      { x: 900, y: 1720, w: 200, h: 24, kind: "laterite" }, { x: 3150, y: 320, w: 24, h: 150, kind: "laterite" },
      { x: 400, y: 1820, w: 24, h: 200, kind: "laterite" }, { x: 2750, y: 1450, w: 24, h: 200, kind: "laterite" },
      { x: 1600, y: 1420, w: 74, h: 46, kind: "auto", color: "#f4c430" }, { x: 1600, y: 1500, w: 74, h: 46, kind: "auto", color: "#2f9e5b" },
      { x: 1200, y: 1960, w: 40, h: 40, kind: "crate" }, { x: 1180, y: 1910, w: 40, h: 40, kind: "crate" },
      { x: 2650, y: 1650, w: 40, h: 40, kind: "crate" },
    ];
    const trees = [
      ...coco([[300, 440], [470, 60], [760, 120], [1600, 120], [1640, 440], [1900, 100], [2800, 120], [2900, 440], [3400, 440], [3500, 60],
        [100, 640], [480, 1180], [720, 1200], [1700, 860], [1900, 640], [2900, 1180], [3120, 640], [3550, 1180], [3540, 640],
        [80, 1400], [520, 1420], [560, 2050], [720, 1480], [1700, 2050], [1900, 1420], [1900, 2050], [2950, 1420], [2950, 2050],
        [80, 2580], [560, 2560], [720, 2560], [1700, 2560], [1900, 2560], [2950, 2560], [3550, 2560], [3100, 2200]]),
      mango(1100, 1600), mango(2600, 1000), jack(450, 900), jack(2700, 2000), mango(3350, 600), jack(1500, 820),
    ];
    return {
      id: "kavala", name: "Kavala", ml: "കവല", price: 0, police: true,
      desc: "A junction town: shops, a bank, the police station and an old barn on the edge of town.",
      world: { w: 3600, h: 2600 },
      theme: { grass: "#5c9a48", outer: "#4f8a3f", sky: "#cfe9f3", fog: [1300, 3600], swatch: ["#5c9a48", "#86b85a", "#4b9cbf"] },
      zones: [
        { type: "paddy", shape: "rect", x: 3120, y: 1400, w: 440, h: 660 },
        { type: "water", shape: "ellipse", cx: 1250, cy: 2400, rx: 230, ry: 120 },
      ],
      roads: [
        { x: 0, y: 500, w: 3600, h: 80 }, { x: 0, y: 1250, w: 3600, h: 100 }, { x: 0, y: 2100, w: 3600, h: 80 },
        { x: 600, y: 0, w: 80, h: 2600 }, { x: 1750, y: 0, w: 100, h: 2600 }, { x: 3000, y: 0, w: 80, h: 2600 },
      ],
      floors: [{ x: 120, y: 2220, w: 360, h: 320, kind: "redoxide" }, { x: 2000, y: 720, w: 300, h: 280, kind: "courtyard" }],
      rects, trees,
      props: [{ kind: "flag", x: 2470, y: 860 }, { kind: "npc", x: 1450, y: 450, o: "mundu", c: "#2a9d8f", a: 1.57 }, { kind: "npc", x: 1350, y: 2050, o: "lungi", c: "#e63946", a: 1.57 }],
      spawns: [[640, 540], [1800, 540], [3040, 540], [640, 1300], [1800, 1300], [3040, 1300], [640, 2140], [1800, 2140], [3040, 2140], [300, 1300], [2400, 1300], [1200, 2140]],
      labels: [[2650, 860, "Police station"], [2140, 860, "Jail"], [300, 2380, "Kalappura (hideout)"], [1250, 2400, "Kulam"], [3340, 1730, "Padam"], [1800, 1300, "Junction"]],
      loot,
      jail: { x: 2010, y: 730, w: 280, h: 260, door: [2140, 1040] },
      hideout: { x: 120, y: 2225, w: 360, h: 320 },
      pspawn: [[2500, 900], [2600, 950], [2700, 900], [2450, 1000], [2800, 1000], [2650, 1100]],
      kspawn: [[250, 2330], [350, 2330], [250, 2450], [350, 2450], [300, 2390], [200, 2400], [400, 2400]],
      pcars: [[2450, 1300, 0], [2700, 1300, 0]],
      kcars: [[800, 2140, 0], [1050, 2140, 0]],
    };
  })();
  const POLICE_MAPS = { kavala: KAVALA };
  KAVALA.mangoTrees = KAVALA.trees.filter((t) => t.kind === "mango");
  const POLICE = {
    MATCH_MS: 5 * 60 * 1000, CATCH_R: 48, CAR_CATCH_R: 90, CAR_CATCH_SPEED: 170, RUNOVER_R: 60, STEAL_R: 80,
    STEAL_SMALL: 2500, STEAL_BIG: 6000, RESTOCK_MS: 45000, ALARM_MS: 9000, DOOR_R: 60, FREE_SHIELD: 3500,
    WHISTLE_R: 380, WHISTLE_MS: 2500, WHISTLE_CD: 15000, SLOW: 0.7, SPRINT: 1.45, SPRINT_MS: 1600, SPRINT_CD: 12000,
    BAG_SPEED: 0.88, POLICE_SPEED: 1.06, TARGET_PER_THIEF: 1100, SEATS: 4, CAR_R: 95,
  };

  const MAPS = { gramam: GRAMAM, kayal: KAYAL, munnar: MUNNAR };
  const RACE_MAPS = { circuit: CIRCUIT };
  const ADV_MAPS = { keralam: KERALAM };
  const MAP_LIST = [GRAMAM, KAYAL, MUNNAR];
  for (const m of [...MAP_LIST, CIRCUIT, KERALAM]) m.mangoTrees = m.trees.filter((t) => t.kind === "mango");

  // ---- Hide & Seek (prop hunt): things hiders can turn into, and real ones placed around the map ----
  const DISGUISES = [
    { id: "kudam", name: "Kudam", ml: "കുടം", emoji: "🏺", key: "1" },
    { id: "vaikol", name: "Vaikol kuna", ml: "വൈക്കോൽ", emoji: "🌾", key: "2" },
    { id: "chakka", name: "Chakka", ml: "ചക്ക", emoji: "🍈", key: "3" },
    { id: "thenga", name: "Thenga kuna", ml: "തേങ്ങ", emoji: "🥥", key: "4" },
    { id: "bench", name: "Bench", ml: "ബെഞ്ച്", emoji: "🪑", key: "5" },
    { id: "cycle", name: "Cycle", ml: "സൈക്കിൾ", emoji: "🚲", key: "6" },
    { id: "paal", name: "Paal paathram", ml: "പാൽ പാത്രം", emoji: "🥛", key: "7" },
  ];
  function makeDecoys(map) {
    let ds = map.id.length * 7919;
    const dr = () => ((ds = (ds * 16807) % 2147483647) / 2147483647);
    const out = [];
    const anchorsList = [...map.rects.filter((r) => r.kind !== "hedge").map((r) => [r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) / 2]), ...map.trees.map((t) => [t.x, t.y, t.r])];
    for (let i = 0; i < 900 && out.length < 70; i++) {
      // most decoys sit next to a wall or a tree, where a hider would also stand
      const [ax, ay, ar] = anchorsList[(dr() * anchorsList.length) | 0];
      const a = dr() * Math.PI * 2, d = ar + 30 + dr() * 50;
      const x = ax + Math.cos(a) * d, y = ay + Math.sin(a) * d;
      const r = resolveCircle(map, x, y, 18);
      if (Math.hypot(r.x - x, r.y - y) > 1 || inWater(map, x, y)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 70)) continue;
      out.push({ kind: DISGUISES[(dr() * DISGUISES.length) | 0].id, x: Math.round(x), y: Math.round(y), a: +(dr() * 6.28).toFixed(2) });
    }
    return out;
  }
  for (const m of MAP_LIST) m.decoys = makeDecoys(m);
  const getMap = (id) => MAPS[id] || RACE_MAPS[id] || ADV_MAPS[id] || POLICE_MAPS[id] || GRAMAM;

  // ---------------- helpers ----------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function inZone(z, x, y) {
    if (z.shape === "poly") {
      if (!z.bb) { z.bb = z.pts.reduce((b, [px, py]) => [Math.min(b[0], px), Math.min(b[1], py), Math.max(b[2], px), Math.max(b[3], py)], [Infinity, Infinity, -Infinity, -Infinity]); }
      if (x < z.bb[0] || y < z.bb[1] || x > z.bb[2] || y > z.bb[3]) return false;
      // edges sorted into horizontal bands, so a long coastline only tests the few edges at this y
      if (!z._eb) {
        const B = 400, eb = new Map();
        for (let i = 0, j = z.pts.length - 1; i < z.pts.length; j = i++) {
          const y0 = Math.min(z.pts[i][1], z.pts[j][1]), y1 = Math.max(z.pts[i][1], z.pts[j][1]);
          for (let b = Math.floor(y0 / B); b <= Math.floor(y1 / B); b++) { let l = eb.get(b); if (!l) eb.set(b, (l = [])); l.push(i, j); }
        }
        Object.defineProperty(z, "_eb", { value: eb, enumerable: false });
      }
      const list = z._eb.get(Math.floor(y / 400));
      if (!list) return false;
      let inside = false;
      for (let k = 0; k < list.length; k += 2) {
        const [xi, yi] = z.pts[list[k]], [xj, yj] = z.pts[list[k + 1]];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    }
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

  // Rects and trees sorted into a 256-unit grid (padded by 64), so collision checks only look at
  // what's nearby instead of every building and tree in Kerala. Rebuilt if the lists change size.
  function nearby(map, x, y) {
    let g = map._cg;
    if (!g || g.nr !== map.rects.length || g.nt !== map.trees.length || g.ng !== (map.groves || []).length) {
      const cells = new Map(), P = 64, put = (key, it, bx0, by0, bx1, by1) => {
        for (let cx = Math.floor((bx0 - P) / 256); cx <= Math.floor((bx1 + P) / 256); cx++)
          for (let cy = Math.floor((by0 - P) / 256); cy <= Math.floor((by1 + P) / 256); cy++) {
            const k = cx * 65536 + cy; let c = cells.get(k); if (!c) cells.set(k, (c = { rects: [], trees: [] })); c[key].push(it);
          }
      };
      for (const b of map.rects) put("rects", b, b.x, b.y, b.x + b.w, b.y + b.h);
      for (const t of map.trees) put("trees", t, t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r);
      for (const [x, y] of map.groves || []) put("trees", { x, y, r: 12 }, x - 12, y - 12, x + 12, y + 12);
      g = { cells, nr: map.rects.length, nt: map.trees.length, ng: (map.groves || []).length };
      Object.defineProperty(map, "_cg", { value: g, enumerable: false, writable: true, configurable: true });
    }
    return g.cells.get(Math.floor(x / 256) * 65536 + Math.floor(y / 256)) || g.none || (g.none = { rects: [], trees: [] });
  }

  function resolveCircle(map, x, y, r) {
    const near = r <= 60 ? nearby(map, x, y) : map;
    for (let iter = 0; iter < 2; iter++) {
      for (const b of near.rects) {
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
      for (const t of near.trees) {
        const dx = x - t.x, dy = y - t.y, rr = r + t.r, d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0) { const d = Math.sqrt(d2); x = t.x + (dx / d) * rr; y = t.y + (dy / d) * rr; }
      }
    }
    return { x: clamp(x, r, map.world.w - r), y: clamp(y, r, map.world.h - r) };
  }

  // ground height (0 on flat maps). Smooth bumps, flattened near landmarks, water and level areas.
  function heightAt(map, x, y) {
    if (!map.hills) return 0;
    let h = 0;
    // hills sorted into an 800-unit grid so each lookup only checks nearby ones
    if (!map._hg) {
      const g = new Map();
      for (const q of map.hills) {
        const R = q.r * 2.97;
        for (let cx = Math.floor((q.x - R) / 800); cx <= Math.floor((q.x + R) / 800); cx++)
          for (let cy = Math.floor((q.y - R) / 800); cy <= Math.floor((q.y + R) / 800); cy++) {
            const k = cx * 4096 + cy; if (!g.has(k)) g.set(k, []); g.get(k).push(q);
          }
      }
      Object.defineProperty(map, "_hg", { value: g, enumerable: false });
    }
    for (const q of map._hg.get(Math.floor(x / 800) * 4096 + Math.floor(y / 800)) || []) {
      const dx = x - q.x, dy = y - q.y, d2 = dx * dx + dy * dy, r2 = q.r * q.r * 2.2;
      if (d2 < r2 * 4) h += q.h * Math.exp(-d2 / r2);
    }
    if (h < 0.5) return 0;
    h = 460 * Math.tanh(h / 460); // overlapping hills don't stack into spikes
    let f = 1;
    for (const l of map.landmarks || []) { const d = Math.hypot(x - l.x, y - l.y); if (d < l.r + 220) f = Math.min(f, Math.max(0, (d - l.r) / 220)); }
    for (const r of map.flat || []) { const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h); f = Math.min(f, Math.min(1, Math.hypot(dx, dy) / 180)); }
    for (const z of map.zones) if (z.type === "water" && inZone(z, x, y)) return 0;
    return h * f * f * (3 - 2 * f);
  }

  function step(map, x, y, mx, my, dt, speedMul = 1) {
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    let sp = C.SPEED * (map.adventure ? 0.86 : 1) * speedFactor(map, x, y) * speedMul;
    if (map.hills && (mx || my)) {
      // slower climbing uphill, a little quicker going down
      const h0 = heightAt(map, x, y), h1 = heightAt(map, x + mx * 12, y + my * 12);
      sp *= clamp(1 - ((h1 - h0) / 12) * 0.7, 0.45, 1.2);
    }
    return resolveCircle(map, x + mx * sp * dt, y + my * sp * dt, C.PLAYER_R);
  }

  function blocksBullet(map, x, y) {
    if (x < 0 || y < 0 || x > map.world.w || y > map.world.h) return true;
    const near = nearby(map, x, y);
    for (const b of near.rects) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
    for (const t of near.trees) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy < t.r * t.r) return true; }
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
    const wet = inWater(map, st.x, st.y);
    if (v.water) {
      if (!wet) max *= 0.25;
    } else if (!v.air) {
      if (wet) max *= RACE.WATER;
      else if (map.track && !onTrack(map, st.x, st.y)) max *= RACE.OFFTRACK;
    }
    if (th > 0) st.s += v.accel * th * dt;
    else if (th < 0) st.s += (st.s > 0 ? v.accel * 2.2 : v.accel * 0.6) * th * dt;
    else st.s *= 1 - 0.9 * dt;
    if (st.s > max) st.s -= Math.min(st.s - max, v.accel * 1.6 * dt);
    st.s = Math.max(-v.max * (v.air ? 0.15 : 0.3), st.s);
    // steering eases in/out (keyboard is on/off), turns well at low speed, a little less at top speed
    st.sw = (st.sw || 0) + (steer - (st.sw || 0)) * Math.min(1, dt * 10);
    const sp = Math.abs(st.s);
    const turnK = v.heli ? 1 : Math.min(1, 0.5 + sp / 300) * (1 - 0.28 * Math.min(1, sp / v.max));
    if (sp > 4 || v.heli) st.h += st.sw * v.turn * 1.15 * dt * turnK * (st.s < 0 && !v.heli ? -1 : 1);
    const fx = Math.cos(st.h), fy = Math.sin(st.h);
    // grip: how fast the motion follows the nose (bikes slide a little, jeeps stick)
    const g = Math.min(1, (3 + v.grip * 10) * dt);
    st.vx += (fx * st.s - st.vx) * g;
    st.vy += (fy * st.s - st.vy) * g;
    const nx = st.x + st.vx * dt, ny = st.y + st.vy * dt;
    // aircraft altitude: planes lift off above 260 speed; helicopters hover when moving or throttling
    if (v.air) {
      const targetAlt = v.heli ? (th > 0 || sp > 25 ? 340 + Math.min(260, sp * 0.25) : 0) : (sp > 260 ? Math.min(760, (sp - 260) * 0.9) : 0);
      st.alt = (st.alt || 0) + (targetAlt - (st.alt || 0)) * Math.min(1, dt * (v.heli ? 2.8 : 2.2));
    } else st.alt = 0;
    if (v.air && (st.alt || 0) > 80) {
      st.x = clamp(nx, v.r, map.world.w - v.r);
      st.y = clamp(ny, v.r, map.world.h - v.r);
      return false;
    }
    const VR = map.adventure && !v.air ? v.r * 0.72 : v.r, VL = map.adventure ? (v.len || 0) * 0.66 : 0;
    const pos = resolveCircle(map, nx, ny, VR);
    // the nose and tail of a long vehicle don't go through walls either
    if (VL) for (const e of [VL, -VL]) { const ex = pos.x + fx * e, ey = pos.y + fy * e, q = resolveCircle(map, ex, ey, VR * 0.85); pos.x += q.x - ex; pos.y += q.y - ey; }
    if (map.metro && !v.air) { const k = yardAt(map, pos.x, pos.y); if (k >= 0) { const S = map.stations[k]; if (inYard(S, pos.x - S.x, pos.y - S.y) && !inYard(S, st.x - S.x, st.y - S.y)) { pos.x = st.x; pos.y = st.y; } } }   // no driving onto the platforms
    const hit = Math.hypot(pos.x - nx, pos.y - ny) > 0.5;
    if (hit) { st.s *= 0.55; st.vx *= 0.55; st.vy *= 0.55; }
    st.x = pos.x; st.y = pos.y;
    return hit;
  }

  // ---- Adventure: jobs, food & drinks, energy ----
  const JOBS = {
    kinar: { name: "Draw water", ml: "വെള്ളം കോരൽ", emoji: "🪣", pay: 25, desc: "Draw water from the well and carry it to a house" },
    chaya: { name: "Tea delivery", ml: "ചായ കൊടുക്കൽ", emoji: "☕", pay: 30, time: 60, desc: "Take a hot chaya to a customer within 60 seconds" },
    thenga: { name: "Coconut plucking", ml: "തേങ്ങയിടൽ", emoji: "🥥", pay: 40, desc: "Pluck coconuts from 3 trees and bring them back" },
    meen: { name: "Fishing", ml: "മീൻ പിടുത്തം", emoji: "🐟", pay: 45, desc: "Fish at the beach and sell the catch in town" },
    tea: { name: "Tea plucking", ml: "തേയില നുള്ളൽ", emoji: "🍃", pay: 45, desc: "Pluck tea leaves in 3 rows of the estate" },
  };
  const FOODS = [
    { id: "vellam", name: "Vellam", ml: "വെള്ളം", emoji: "💧", price: 2, en: 15, at: ["kada", "chaya"] },
    { id: "chaya", name: "Chaya", ml: "ചായ", emoji: "☕", price: 5, en: 30, at: ["chaya", "kada"] },
    { id: "pazhampori", name: "Pazhampori", ml: "പഴംപൊരി", emoji: "🍌", price: 6, en: 35, at: ["chaya"] },
    { id: "sarbath", name: "Kulukki sarbath", ml: "കുലുക്കി സർബത്ത്", emoji: "🍹", price: 10, en: 55, at: ["chaya", "kada"] },
    { id: "kappa", name: "Kappa & meen curry", ml: "കപ്പയും മീനും", emoji: "🍛", price: 18, en: 100, at: ["kada"] },
  ];
  // tired players walk slower
  const tiredSpeed = (en) => (en == null ? 1 : en <= 0 ? 0.5 : en < 20 ? 0.72 : 1);

  // ---- Paambum Koniyum (snakes & ladders) ----
  const SNL = {
    snakes: { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 },
    ladders: { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 },
    chakka: [7, 23, 34, 58, 69, 77, 89],   // bonus squares: +5 coins
    DICE_MS: 1250, HOP_MS: 230, SLIDE_MS: 1700, PAUSE_MS: 450, TURN_MS: 15000,
    MAX: 6,
  };
  // time the client needs to show one roll; the server waits this long before the next turn
  SNL.animMs = (steps, via) => SNL.DICE_MS + steps * SNL.HOP_MS + (via ? SNL.SLIDE_MS : 0) + SNL.PAUSE_MS;

  // ---- Ludo ----
  // 15 x 15 grid; the 52-square track runs clockwise from red's start square
  const LUDO = (() => {
    const track = [];
    const seg = (pts) => track.push(...pts);
    for (let x = 1; x <= 5; x++) seg([[x, 6]]);
    for (let y = 5; y >= 0; y--) seg([[6, y]]);
    seg([[7, 0]]);
    for (let y = 0; y <= 5; y++) seg([[8, y]]);
    for (let x = 9; x <= 14; x++) seg([[x, 6]]);
    seg([[14, 7]]);
    for (let x = 14; x >= 9; x--) seg([[x, 8]]);
    for (let y = 9; y <= 14; y++) seg([[8, y]]);
    seg([[7, 14]]);
    for (let y = 14; y >= 9; y--) seg([[6, y]]);
    for (let x = 5; x >= 0; x--) seg([[x, 8]]);
    seg([[0, 7]]);
    seg([[0, 6]]);
    const SEATS = [
      { name: "Red", ml: "ചുവപ്പ്", color: "#d62839", start: 0, home: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], yard: [2, 2] },
      { name: "Green", ml: "പച്ച", color: "#2f9e5b", start: 13, home: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]], yard: [12, 2] },
      { name: "Yellow", ml: "മഞ്ഞ", color: "#f2c12e", start: 26, home: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]], yard: [12, 12] },
      { name: "Blue", ml: "നീല", color: "#2f7fd0", start: 39, home: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]], yard: [2, 12] },
    ];
    const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
    // progress: -1 in the yard, 0..50 on the track, 51..55 home column, 56 finished
    const cell = (seat, prog) => {
      if (prog < 0) return null;
      if (prog <= 50) return track[(SEATS[seat].start + prog) % 52];
      if (prog <= 55) return SEATS[seat].home[prog - 51];
      return [7, 7];
    };
    const trackIdx = (seat, prog) => (prog >= 0 && prog <= 50 ? (SEATS[seat].start + prog) % 52 : -1);
    return { track, SEATS, SAFE, cell, trackIdx, END: 56, DICE_MS: 1250, HOP_MS: 200, OUT_MS: 450, CAP_MS: 900, PAUSE_MS: 350, TURN_MS: 15000 };
  })();
  LUDO.moveMs = (steps, caps) => (steps ? steps * LUDO.HOP_MS : 0) + (caps ? LUDO.CAP_MS : 0) + LUDO.PAUSE_MS;

  // ---- Carrom: one physics engine for server and phones ----
  // Only + - * / and Math.sqrt are used inside the simulation, so every device gets the same result.
  const CARROM = (() => {
    const HALF = 370, R = 16, SR = 21, POCKET = 25, PC = 344, BASE = 262, SLIDE = 205, MAX_V = 2000, DT = 1 / 240;
    const setup = () => {
      const pieces = [{ id: 0, k: "s", x: 0, y: BASE, vx: 0, vy: 0, r: SR, m: 2.2, in: false }];
      pieces.push({ id: 19, k: "q", x: 0, y: 0, vx: 0, vy: 0, r: R, m: 1, in: false });
      let w = 1, b = 10;
      const ring = (n, rad, start) => {
        for (let i = 0; i < n; i++) {
          const a = start + (i / n) * Math.PI * 2, white = i % 2 === 0;
          pieces.push({ id: white ? w++ : b++, k: white ? "w" : "b", x: Math.round(Math.cos(a) * rad * 100) / 100, y: Math.round(Math.sin(a) * rad * 100) / 100, vx: 0, vy: 0, r: R, m: 1, in: false });
        }
      };
      ring(6, 2 * R + 1, Math.PI / 6);
      ring(12, 4 * R + 3, 0);
      return pieces;
    };
    const POCKETS = [[PC, PC], [-PC, PC], [-PC, -PC], [PC, -PC]];
    // one step; onEvent(type, a, b, speed) for sounds
    const step = (ps, onEvent) => {
      let moving = false;
      for (const p of ps) {
        if (p.in) continue;
        let sp2 = p.vx * p.vx + p.vy * p.vy;
        if (sp2 === 0) continue;
        const sp = Math.sqrt(sp2);
        let ns = sp - (p.k === "s" ? 330 : 280) * DT;
        ns = ns * (1 - 0.5 * DT);
        if (ns < 2) { p.vx = 0; p.vy = 0; continue; }
        p.vx = (p.vx / sp) * ns; p.vy = (p.vy / sp) * ns;
        p.x += p.vx * DT; p.y += p.vy * DT;
        moving = true;
      }
      // pockets
      for (const p of ps) {
        if (p.in) continue;
        for (const q of POCKETS) {
          const dx = p.x - q[0], dy = p.y - q[1];
          if (dx * dx + dy * dy < POCKET * POCKET) { p.in = true; p.vx = 0; p.vy = 0; p.x = q[0]; p.y = q[1]; if (onEvent) onEvent("pocket", p); break; }
        }
      }
      // pieces hitting each other
      for (let i = 0; i < ps.length; i++) {
        const a = ps[i]; if (a.in) continue;
        for (let j = i + 1; j < ps.length; j++) {
          const b = ps[j]; if (b.in) continue;
          const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
          if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
          const ia = 1 / a.m, ib = 1 / b.m, over = rr - d;
          a.x -= nx * over * ia / (ia + ib); a.y -= ny * over * ia / (ia + ib);
          b.x += nx * over * ib / (ia + ib); b.y += ny * over * ib / (ia + ib);
          const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (vrel <= 0) continue;
          const J = (1.92 * vrel) / (ia + ib);
          a.vx -= J * ia * nx; a.vy -= J * ia * ny; b.vx += J * ib * nx; b.vy += J * ib * ny;
          if (onEvent) onEvent("hit", a, b, vrel);
        }
      }
      // cushions
      for (const p of ps) {
        if (p.in) continue;
        const lim = HALF - p.r;
        if (p.x > lim) { p.x = lim; if (p.vx > 0) { if (onEvent) onEvent("wall", p, null, p.vx); p.vx = -p.vx * 0.75; } }
        if (p.x < -lim) { p.x = -lim; if (p.vx < 0) { if (onEvent) onEvent("wall", p, null, -p.vx); p.vx = -p.vx * 0.75; } }
        if (p.y > lim) { p.y = lim; if (p.vy > 0) { if (onEvent) onEvent("wall", p, null, p.vy); p.vy = -p.vy * 0.75; } }
        if (p.y < -lim) { p.y = -lim; if (p.vy < 0) { if (onEvent) onEvent("wall", p, null, -p.vy); p.vy = -p.vy * 0.75; } }
      }
      return moving;
    };
    const run = (ps, onEvent, max = 240 * 12) => { let n = 0; while (n < max && step(ps, onEvent)) n++; return n; };
    // where seat s puts the striker: its baseline, rotated a quarter turn per seat
    const baseline = (seat, sx) => {
      const c = [1, 0, -1, 0][seat], s = [0, 1, 0, -1][seat];
      return [sx * c - BASE * s, sx * s + BASE * c];
    };
    return { HALF, R, SR, POCKET, PC, BASE, SLIDE, MAX_V, DT, POCKETS, setup, step, run, baseline, TURN_MS: 25000 };
  })();

  // ---- Kachavadam: a Kerala property-trading board game ----
  const MONO = (() => {
    const P = (name, ml, group, price) => ({ t: "prop", name, ml, group, price });
    const S = [
      { t: "start", name: "Start", ml: "തുടക്കം" },
      P("Kasaragod", "കാസർഗോഡ്", 0, 60), { t: "panchayat", name: "Panchayat", ml: "പഞ്ചായത്ത്" }, P("Kannur", "കണ്ണൂർ", 0, 60),
      { t: "tax", name: "Income tax", ml: "ആദായ നികുതി", amount: 200 }, { t: "bus", name: "KSRTC Kozhikode", ml: "കെഎസ്ആർടിസി", price: 200 },
      P("Kozhikode Beach", "കോഴിക്കോട് ബീച്ച്", 1, 100), { t: "lottery", name: "Kerala Lottery", ml: "ലോട്ടറി" }, P("Malappuram", "മലപ്പുറം", 1, 100), P("Wayanad", "വയനാട്", 1, 120),
      { t: "jail", name: "Police station", ml: "പോലീസ് സ്റ്റേഷൻ" },
      P("Palakkad Fort", "പാലക്കാട് കോട്ട", 2, 140), { t: "util", name: "KSEB", ml: "കെഎസ്ഇബി", price: 150 }, P("Thrissur Round", "തൃശ്ശൂർ റൗണ്ട്", 2, 140), P("Guruvayur", "ഗുരുവായൂർ", 2, 160),
      { t: "bus", name: "KSRTC Thrissur", ml: "കെഎസ്ആർടിസി", price: 200 },
      P("Kottayam", "കോട്ടയം", 3, 180), { t: "panchayat", name: "Panchayat", ml: "പഞ്ചായത്ത്" }, P("Alappuzha", "ആലപ്പുഴ", 3, 180), P("Kumarakom", "കുമരകം", 3, 200),
      { t: "rest", name: "Chayakkada", ml: "ചായക്കട" },
      P("Idukki Dam", "ഇടുക്കി ഡാം", 4, 220), { t: "lottery", name: "Kerala Lottery", ml: "ലോട്ടറി" }, P("Thekkady", "തേക്കടി", 4, 220), P("Munnar", "മൂന്നാർ", 4, 240),
      { t: "bus", name: "KSRTC Ernakulam", ml: "കെഎസ്ആർടിസി", price: 200 },
      P("Kollam", "കൊല്ലം", 5, 260), P("Varkala", "വർക്കല", 5, 260), { t: "util", name: "Water Authority", ml: "ജല അതോറിറ്റി", price: 150 }, P("Kovalam", "കോവളം", 5, 280),
      { t: "gojail", name: "Go to the police station", ml: "പോലീസ് പിടിച്ചു" },
      P("Technopark", "ടെക്നോപാർക്ക്", 6, 300), P("Lulu Mall", "ലുലു മാൾ", 6, 300), { t: "panchayat", name: "Panchayat", ml: "പഞ്ചായത്ത്" }, P("Kochi Metro", "കൊച്ചി മെട്രോ", 6, 320),
      { t: "bus", name: "KSRTC Thampanoor", ml: "കെഎസ്ആർടിസി", price: 200 },
      { t: "lottery", name: "Kerala Lottery", ml: "ലോട്ടറി" }, P("Fort Kochi", "ഫോർട്ട് കൊച്ചി", 7, 350), { t: "tax", name: "Luxury tax", ml: "ആഡംബര നികുതി", amount: 100 }, P("MG Road Kochi", "എംജി റോഡ്", 7, 400),
    ];
    const GROUPS = [
      { color: "#8b5a2b", house: 50 }, { color: "#7fd3f0", house: 50 }, { color: "#d9488f", house: 100 }, { color: "#f08a24", house: 100 },
      { color: "#d62839", house: 150 }, { color: "#f2c12e", house: 150 }, { color: "#2f9e5b", house: 200 }, { color: "#2a4fa8", house: 200 },
    ];
    // rent with 0-4 houses, and a hotel (5)
    for (const q of S) if (q.t === "prop") {
      const base = Math.max(2, Math.round(q.price / 10 - 4));
      q.rent = [base, ...[5, 15, 40, 55, 70].map((m) => Math.round((base * m) / 10) * 10)];
    }
    const cell = (i) => (i <= 10 ? [10 - i, 10] : i <= 20 ? [0, 10 - (i - 10)] : i <= 30 ? [i - 20, 0] : [10, i - 30]);
    return { S, GROUPS, cell, START_CASH: 1500, SALARY: 200, JAIL_FEE: 50, DICE_MS: 1250, HOP_MS: 170, PAUSE_MS: 500, TURN_MS: 15000, GAME_MS: 18 * 60 * 1000 };
  })();

  // ---- Gotti kali (marbles): a chalk ring in the courtyard; same idea as the carrom engine ----
  // Only + - * / and Math.sqrt inside the simulation, so the server and every phone agree.
  const GOTTI = (() => {
    const RING = 160, LINE = 300, ARENA = 500, R = 10, SR = 12, MAX_V = 1500, DT = 1 / 240, SLIDE = 0.38;
    // the marbles in the ring: a cross, like the classic "ringer" game
    const pot = () => {
      const ps = [{ id: 0, x: 0, y: 0 }];
      let id = 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= 3; k++) ps.push({ id: id++, x: dx * k * 26, y: dy * k * 26 });
      return ps.map((p) => ({ ...p, k: "m", vx: 0, vy: 0, r: R, m: 1, in: false }));
    };
    const step = (ps, onEvent) => {
      let moving = false;
      for (const p of ps) {
        const sp2 = p.vx * p.vx + p.vy * p.vy;
        if (sp2 === 0) continue;
        const sp = Math.sqrt(sp2);
        let ns = (sp - 520 * DT) * (1 - 0.9 * DT);
        if (ns < 2) { p.vx = 0; p.vy = 0; continue; }
        p.vx = (p.vx / sp) * ns; p.vy = (p.vy / sp) * ns;
        p.x += p.vx * DT; p.y += p.vy * DT;
        moving = true;
      }
      for (let i = 0; i < ps.length; i++) {
        const a = ps[i];
        for (let j = i + 1; j < ps.length; j++) {
          const b = ps[j], dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
          if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ia = 1 / a.m, ib = 1 / b.m, over = rr - d;
          a.x -= nx * over * ia / (ia + ib); a.y -= ny * over * ia / (ia + ib);
          b.x += nx * over * ib / (ia + ib); b.y += ny * over * ib / (ia + ib);
          const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (vrel <= 0) continue;
          const J = (1.9 * vrel) / (ia + ib);
          a.vx -= J * ia * nx; a.vy -= J * ia * ny; b.vx += J * ib * nx; b.vy += J * ib * ny;
          if (onEvent) onEvent("hit", a, b, vrel);
        }
      }
      // the low courtyard wall stops anything rolling too far
      for (const p of ps) {
        const d2 = p.x * p.x + p.y * p.y, lim = ARENA - p.r;
        if (d2 > lim * lim) {
          const d = Math.sqrt(d2), nx = p.x / d, ny = p.y / d;
          p.x = nx * lim; p.y = ny * lim;
          const vn = p.vx * nx + p.vy * ny;
          if (vn > 0) { p.vx -= 1.5 * vn * nx; p.vy -= 1.5 * vn * ny; if (onEvent) onEvent("wall", p, null, vn); }
        }
      }
      return moving;
    };
    const run = (ps, onEvent, max = 240 * 10) => { let n = 0; while (n < max && step(ps, onEvent)) n++; return n; };
    // where a seat shoots from: its spot on the outer line, slid along it a little (sx -1..1)
    const seatAngle = (seat) => Math.PI / 2 + (seat * Math.PI) / 3;
    const linePos = (seat, sx) => { const a = seatAngle(seat) + sx * SLIDE; return [Math.cos(a) * LINE, Math.sin(a) * LINE]; };
    const outside = (p) => p.x * p.x + p.y * p.y > RING * RING;
    return { RING, LINE, ARENA, R, SR, MAX_V, DT, SLIDE, pot, step, run, seatAngle, linePos, outside, TURN_MS: 20000 };
  })();

  // ---- Vallamkali: a rhythm boat race; the beat schedule is shared so phones judge taps the same way ----
  // ---------- Kuttiyum Kolum (gilli-danda) ----------
  // The kutti lies across a little pit. Pop it up with the kol when the power meter is high, then
  // strike it while it hangs in the air. Field faces +z from the pit at the origin.
  const KUTTI = (() => {
    const POP_MS = 1200;
    const meter = (t) => { const u = (((t % POP_MS) + POP_MS) % POP_MS) / (POP_MS / 2); return u < 1 ? u : 2 - u; };
    const air = (popQ) => 520 + 420 * popQ;          // ms the kutti spends in the air after the pop
    const sweet = (popQ) => air(popQ) * 0.55;         // best moment to strike
    const hitQ = (dt) => { const a = Math.abs(dt); return a < 75 ? 1 : a < 165 ? 0.65 : 0.3; };
    const dist = (popQ, q) => (380 + 1150 * q) * (0.7 + 0.3 * popQ);
    const flight = (d) => 800 + d * 0.8;
    const height = (d) => 120 + d * 0.3;
    const AIM = 0.85;
    const land = (aim, dt, d) => { const a = Math.max(-1.1, Math.min(1.1, aim + Math.max(-300, Math.min(300, dt)) * 0.0012)); return [Math.sin(a) * d, Math.cos(a) * d]; };
    const at = (lx, lz, d, u) => [lx * u, 22 + height(d) * 4 * u * (1 - u), lz * u];
    // fielders spread over the field in a fan, near and deep
    const spot = (k, n) => { const a = n <= 1 ? 0 : -0.75 + (1.5 * k) / (n - 1), r = [700, 1150, 900, 1400, 550, 1250, 1000][k % 7]; return [Math.sin(a) * r, Math.cos(a) * r]; };
    return { POP_MS, meter, air, sweet, hitQ, dist, flight, height, land, at, spot, AIM, KOL: 55, CATCH_R: 65, RUN: 340, HITS: 3, FIELD_R: 1900, TURN_MS: 10000, PROCESS_MS: 300 };
  })();

  const VALLAM = (() => {
    const BOATS = [
      { name: "Karichal Chundan", ml: "കാരിച്ചാൽ ചുണ്ടൻ", color: "#d62839" },
      { name: "Kavalam Chundan", ml: "കാവാലം ചുണ്ടൻ", color: "#2f9e5b" },
      { name: "Nadubhagam Chundan", ml: "നടുഭാഗം ചുണ്ടൻ", color: "#f2c12e" },
      { name: "Payippad Chundan", ml: "പായിപ്പാട് ചുണ്ടൻ", color: "#2f7fd0" },
    ];
    // the drum speeds up in three stages
    const STAGES = [{ beats: 26, ms: 760 }, { beats: 34, ms: 620 }, { beats: 9999, ms: 520 }];
    const beatAt = (i) => { let t = 0; for (const st of STAGES) { const n = Math.min(i, st.beats); t += n * st.ms; i -= n; if (i <= 0) break; } return t; };
    const stageOf = (i) => (i < STAGES[0].beats ? 0 : i < STAGES[0].beats + STAGES[1].beats ? 1 : 2);
    // nearest beat to a moment (ms since the start)
    const beatNear = (t) => {
      let i = 0, base = 0;
      for (const st of STAGES) {
        const end = base + st.beats * st.ms;
        if (t < end - st.ms / 2 || st.beats > 1000) { const k = Math.max(0, Math.round((t - base) / st.ms)); return i + Math.min(k, st.beats); }
        base = end; i += st.beats;
      }
      return i;
    };
    const quality = (dt) => { const a = Math.abs(dt); return a < 80 ? 1 : a < 170 ? 0.6 : 0; };
    return { BOATS, STAGES, beatAt, beatNear, stageOf, quality, LEN: 1000, STROKE: 5.6, DRAG: 0.55, PROCESS_MS: 320, COUNT_MS: 3500, MAX_MS: 95000 };
  })();

  // ---- the airliners: where each one is at a moment, the same on every screen ----
  // slot 0 and 1 land, taxi to their stand, wait, push back and take off, half a cycle apart
  const FLIGHT_T = 220, FLIGHT_GAP = 120;      // seconds for a full turn-round; how far ahead slot 1 runs
  function flightPose(ap, slot, sec) {
    const t = (((sec + slot * FLIGHT_GAP + ap.L * 0.013 + (ap.code.charCodeAt(0) % 7) * 13) % FLIGHT_T) + FLIGHT_T) % FLIGHT_T;
    const H = ap.L / 2, E = H - 200, s = ap.stands[slot ? 2 : 0], X = 650, PK = 1540, R = 200, P = Math.PI;
    const o = { t, x: 0, y: 0, alt: 0, h: P / 2, pitch: 0, roll: 0, on: true, gear: 1, thr: 0.25, dock: 0, phase: "" };
    const ez = (u) => u * u * (3 - 2 * u), arc = (cx, cy, a0, a1, u) => { const a = a0 + (a1 - a0) * u; o.x = cx + Math.cos(a) * R; o.y = cy + Math.sin(a) * R; };
    let q = t;
    const seg = (d, f, name) => { if (q < 0) return true; if (q < d) { f(q / d); o.phase = name; q = -1; return true; } q -= d; return false; };
    seg(17, (u) => { const g = -H + 520; o.y = g - 8400 * (1 - u); const v = 1 - u; o.alt = 1250 * v * v * 0.55 + 560 * v; if (u > 0.9) o.alt *= 1; o.pitch = 0.045 + 0.05 * ez(Math.max(0, (u - 0.75) / 0.25)); o.thr = 0.5; }, "landing")
      || seg(15, (u) => { const a = -H + 520, b = E - R; o.y = a + (b - a) * (1 - (1 - u) * (1 - u) * 0.86 - 0.14 * (1 - u)); o.pitch = 0.095 * Math.max(0, 1 - u * 5); o.thr = u < 0.4 ? 0.9 : 0.2; }, "landed")
      || seg(5, (u) => { arc(R, E - R, P, P / 2, u); o.h = P / 2 * (1 - u); }, "landed")
      || seg(3, (u) => { o.x = R + (X - 2 * R) * u; o.y = E; o.h = 0; }, "landed")
      || seg(5, (u) => { arc(X - R, E - R, P / 2, 0, u); o.h = -P / 2 * u; }, "landed")
      || seg(20, (u) => { o.x = X; o.y = E - R + (s + R - E + R) * ez(u); o.h = -P / 2; }, "taxi")
      || seg(5, (u) => { arc(X + R, s + R, P, P * 1.5, u); o.h = -P / 2 * (1 - u); }, "taxi")
      || seg(7, (u) => { o.x = X + R + (PK - X - R) * (1 - (1 - u) * (1 - u)); o.y = s; o.h = 0; }, "taxi")
      || seg(FLIGHT_T - 152, (u) => { o.x = PK; o.y = s; o.h = 0; o.thr = 0; o.dock = Math.min(1, u * 9, (1 - u) * 9); }, "boarding")
      || seg(9, (u) => { o.x = PK + (X + R - PK) * ez(u); o.y = s; o.h = 0; }, "pushback")
      || seg(8, (u) => { arc(X + R, s + R, P * 1.5, P, ez(u)); o.h = -P / 2 * ez(u); }, "pushback")
      || seg(3, () => { o.x = X; o.y = s + R; o.h = -P / 2; }, "pushback")
      || seg(17, (u) => { o.x = X; o.y = s + R + (-E + R - s - R) * ez(u); o.h = -P / 2; }, "taxi")
      || seg(5, (u) => { arc(X - R, -E + R, 0, -P / 2, u); o.h = -P / 2 - P / 2 * u; }, "taxi")
      || seg(3, (u) => { o.x = X - R - (X - 2 * R) * u; o.y = -E; o.h = -P; }, "taxi")
      || seg(5, (u) => { arc(R, -E + R, -P / 2, -P, u); o.h = -P - P / 2 * u; }, "taxi")
      || seg(3, () => { o.y = -E + R; o.thr = 0.8; }, "takeoff")
      || seg(9, (u) => { o.y = -E + R + (H * 1.15) * u * u; o.thr = 1; o.pitch = 0.17 * ez(Math.max(0, (u - 0.8) / 0.2)); }, "takeoff")
      || seg(13, (u) => { const y0 = -E + R + H * 1.15, v = 2.3 * H / 9 * 13; o.y = y0 + v * u + 2600 * u * u; o.alt = 2600 * u * u * (1.35 - 0.35 * u); o.pitch = 0.17 + 0.06 * Math.min(1, u * 4); o.gear = Math.max(0, 1 - Math.max(0, u - 0.12) * 5); o.thr = 1; }, "takeoff")
      || (o.on = false);
    o.x += ap.rx; o.y += ap.y; return o;
  }

  // ---- Kochi Metro: positions, the timetable and walking on the upper level ----
  function metroAt(M, s) {
    const C = M.cum; s = Math.max(0, Math.min(M.L, s)); let lo = 0, hi = C.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m] <= s) lo = m; else hi = m; }
    const a = M.pts[lo], b = M.pts[hi], t = (s - C[lo]) / (C[hi] - C[lo] || 1); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  const METRO = { N: 5, DWELL: 15, TURN: 12, SPEED: 480, ACC: 110, CAR: 250, CARS: 3, OUT: 460 };
  // the Kerala Express: stops at all stations, runs out past the last one to turn round
  const RAIL = { N: 8, DWELL: 22, TURN: 14, SPEED: 1000, ACC: 85, OUT: 0, TR: 60, SC: 1.25, LEN: 1540, P1: 106, P2: 276, PH: 38, HALF: 760, GATE: 330, DECK: 236 };
  const hop = (D, v, a) => (D > v * v / a ? D / v + v / a : 2 * Math.sqrt(D / a));
  const hopAt = (D, v, a, t) => { const T = hop(D, v, a), tu = Math.min(v / a, T / 2); t = Math.max(0, Math.min(T, t)); if (t < tu) return a * t * t / 2; if (t > T - tu) return D - a * (T - t) * (T - t) / 2; return a * tu * tu / 2 + a * tu * (t - tu); };
  // M: { stations: [{ s }] }; O: METRO or RAIL. The whole timetable of one round trip
  function linePlan(M, O) {
    if (M.plan) return M.plan;
    const S = M.stations, seg = []; let t = 0; const put = (d, o) => { seg.push({ t0: t, d, ...o }); t += d; };
    for (const dir of [1, -1]) {
      const ks = S.map((_, k) => k); if (dir < 0) ks.reverse();
      ks.forEach((k, i) => { if (S[k].stop !== false) put(O.DWELL, { a: k, b: k, dir, at: k }); else put(O.TURN / 2, { a: k, b: k, dir, turn: 1 }); if (i < ks.length - 1) put(hop(Math.abs(S[ks[i + 1]].s - S[k].s), O.SPEED, O.ACC), { a: k, b: ks[i + 1], dir }); });
      const e = ks[ks.length - 1]; put(O.TURN, { a: e, b: e, dir, turn: 1, out: O.OUT });
    }
    Object.defineProperty(M, "plan", { value: { seg, T: t }, enumerable: false }); return M.plan;
  }
  // train i at a moment: the middle of the train along the line (s), its direction, the station it stands at
  function linePose(M, O, i, sec) {
    const P = linePlan(M, O), t = (((sec + i * P.T / O.N) % P.T) + P.T) % P.T; let lo = 0, hi = P.seg.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P.seg[m].t0 <= t) lo = m; else hi = m - 1; }
    const g = P.seg[lo], S = M.stations, q = t - g.t0, u = q / g.d;
    if (g.at != null) return { s: S[g.a].s, dir: g.dir, at: g.at, left: g.d - q, next: g.at, side: g.dir, v: 0 };
    if (g.turn) return { s: S[g.a].s + g.dir * (g.out || 0) * Math.sin(u * Math.PI), dir: g.dir, at: -1, left: 0, next: g.a, side: g.out ? g.dir * Math.cos(u * Math.PI) : g.dir * (u < 0.5 || !g.d ? 1 : -1), v: g.out ? 120 : 0, turn: 1 };
    const D = Math.abs(S[g.b].s - S[g.a].s), x = hopAt(D, O.SPEED, O.ACC, q), v = Math.min(O.SPEED, O.ACC * q, O.ACC * Math.max(0, g.d - q)); let nx = g.b; if (S[nx].stop === false) nx = -1;
    return { s: S[g.a].s + g.dir * x, dir: g.dir, at: -1, left: g.d - q, next: nx, side: g.dir, v };
  }
  function lineEta(M, O, k, dir, sec) {
    const P = linePlan(M, O), g = P.seg.find((q) => q.at === k && q.dir === dir); let best = 1e9; if (!g) return best;
    for (let i = 0; i < O.N; i++) { const t = (((sec + i * P.T / O.N) % P.T) + P.T) % P.T; let w = g.t0 - t; if (w <= 0 && w > -g.d + 1) return 0; if (w <= 0) w += P.T; best = Math.min(best, w); } return best;
  }
  const metroPose = (M, i, sec) => linePose(M, METRO, i, sec), metroEta = (M, k, dir, sec) => lineEta(M, METRO, k, dir, sec);
  // the railway as such a line: pts/cum from map.railway, stations by nearest point, and the turning places
  function railLine(map) {
    if (map._rail) return map._rail;
    const pts = map.railway, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const sAt = (st) => { let b = 0, bd = 1e18; for (let i = 0; i < pts.length - 1; i++) { const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0] - ax, by = pts[i + 1][1] - ay, L2 = bx * bx + by * by || 1, t = Math.max(0, Math.min(1, ((st.x - ax) * bx + (st.y - ay) * by) / L2)), d = (ax + bx * t - st.x) ** 2 + (ay + by * t - st.y) ** 2; if (d < bd) { bd = d; b = cum[i] + Math.sqrt(L2) * t; } } return b; };
    const L = cum[cum.length - 1], S = map.stations.map((st) => ({ s: sAt(st) })), n = S.length;
    const M = { pts, cum, L, stations: [{ s: Math.max(900, S[0].s - 7000), stop: false }, ...S, { s: Math.min(L - 900, S[n - 1].s + 7000), stop: false }] };
    Object.defineProperty(map, "_rail", { value: M, enumerable: false }); return M;
  }
  // station numbers here count from 0 as in map.stations
  const railPose = (map, i, sec) => { const p = linePose(railLine(map), RAIL, i, sec); if (p.at >= 0) p.at--; p.next = Math.max(0, Math.min(map.stations.length - 1, p.next - 1)); return p; };
  const railEta = (map, k, dir, sec) => lineEta(railLine(map), RAIL, k + 1, dir, sec);
  // where a point of a train is: s along the line, on the left-hand track of its direction
  function railAt(map, s, side) { const p = metroAt(railLine(map), s); return { x: p.x + Math.sin(p.h) * RAIL.TR * side, y: p.y - Math.cos(p.h) * RAIL.TR * side, h: p.h }; }
  const mLoc = (S, x, y) => [(x - S.x) * S.c + (y - S.y) * S.n, (x - S.x) * S.n - (y - S.y) * S.c], mWld = (S, u, v) => ({ x: S.x + u * S.c + v * S.n, y: S.y + u * S.n - v * S.c });
  const RAMP = { top: 70, bot: 560, in: 178, out: 226, edge: 90, wall: 160 };
  // standing at the foot of the stairs or escalator? lv = 1 + station * 2 + (left platform ? 1 : 0)
  function metroGate(map, x, y) {
    for (const S of map.metro.stations) { if (Math.abs(x - S.x) > 700 || Math.abs(y - S.y) > 700) continue; const [u, v] = mLoc(S, x, y), au = Math.abs(u), av = Math.abs(v); if (au > 528 && au < 590 && av > RAMP.in - 6 && av < RAMP.out + 6) return { S, u, v, lv: 1 + S.k * 2 + (v > 0 ? 0 : 1) }; } return null;
  }
  const okUp = (u, av) => { const au = Math.abs(u); return (au < 366 && av > RAMP.edge && av < RAMP.wall) || (au < RAMP.top + 2 && au > 6 && av >= RAMP.wall - 1 && av < RAMP.out) || (au >= RAMP.top && au < 600 && av > RAMP.in && av < RAMP.out); };
  // ---- railway stations: the yard is closed; you go in with a ticket and out past the ticket examiner ----
  const yardAt = (map, x, y) => { for (let k = 0; k < map.stations.length; k++) { const S = map.stations[k]; if (Math.abs(y - S.y) < 900 && Math.abs(x - S.x) < 720) return k; } return -1; };
  const inYard = (S, u, v) => Math.abs(v) < 750 && u > (S.big ? -520 : -276) && u < (Math.abs(v) < 152 ? RAIL.GATE : 284);
  const okFob = (u, v) => { const au = Math.abs(u); return (au > 202 && au < 258 && v > -478 && v < -112) || (au < 258 && v > -478 && v < -416); };
  // like step(), but knows the upper levels and the gates. o: { x, y, lv }; pass: { m: metro token, r: rail ticket, o: may leave the station }
  // lv 0 ground, 1.. metro platforms (1 + station * 2 + right-hand side), 101.. the foot bridge of a railway station
  function stepLv(map, o, mx, my, dt, mul, pass) {
    if (!map.metro) return Object.assign(step(map, o.x, o.y, mx, my, dt, mul), { lv: 0 });
    const len = Math.hypot(mx, my), sp = C.SPEED * 0.86 * (mul || 1) * dt; let ux = mx, uy = my; if (len > 1) { ux /= len; uy /= len; }
    if (!o.lv) {
      const p = step(map, o.x, o.y, mx, my, dt, mul), k = yardAt(map, p.x, p.y);
      if (k >= 0) {
        const S = map.stations[k], a = inYard(S, o.x - S.x, o.y - S.y), b = inYard(S, p.x - S.x, p.y - S.y);
        if (a !== b && !(b ? pass.r : pass.o)) { const q = inYard(S, o.x - S.x, p.y - S.y) === a ? { x: o.x, y: p.y } : { x: o.x, y: o.y }; return { ...q, lv: 0, stop: b ? "rail" : "tte", k }; }
        const u = p.x - S.x, v = p.y - S.y; if (Math.abs(u) > 202 && Math.abs(u) < 258 && v < -140 && v > -168) return { x: p.x, y: p.y, lv: 101 + k };
        return { x: p.x, y: p.y, lv: 0, k, inn: a && !b ? 1 : 0, out: a && !b };
      }
      if (!pass.f) for (const A of map.airports) if (p.y > A.ty && p.y < A.ty + A.th && o.x >= A.tx + 140 && p.x < A.tx + 140 && p.x > A.tx - 60) return { x: o.x, y: p.y, lv: 0, stop: "air" };      // airport security
      const g = metroGate(map, p.x, p.y); if (!g) return { x: p.x, y: p.y, lv: 0 }; if (pass.m) return { x: p.x, y: p.y, lv: g.lv };
      const q = mWld(g.S, Math.sign(g.u) * 594, g.v); return { x: q.x, y: q.y, lv: 0, stop: "metro", k: g.S.k };
    }
    if (o.lv > 100) {
      const S = map.stations[o.lv - 101]; let u = o.x - S.x, v = o.y - S.y; const du = ux * sp, dv = uy * sp * (Math.abs(u) > 202 && v > -416 ? 0.8 : 1);
      if (okFob(u + du, v + dv)) { u += du; v += dv; } else if (okFob(u, v + dv)) v += dv; else if (okFob(u + du, v)) u += du; else if (!okFob(u, v)) { u = Math.max(-250, Math.min(250, u)); v = -450; }
      if (v > -137) return { x: S.x + u, y: S.y - 128, lv: 0, k: o.lv - 101 };
      return { x: S.x + u, y: S.y + v, lv: o.lv };
    }
    const S = map.metro.stations[(o.lv - 1) >> 1], sv = (o.lv - 1) & 1 ? -1 : 1;
    let [u, v] = mLoc(S, o.x, o.y); const du = (ux * S.c + uy * S.n) * sp, dv = (ux * S.n - uy * S.c) * sp;
    // the escalator (on the +u side) carries you up, or down if you face that way
    let e = 0; if (Math.abs(v) > RAMP.in && u > RAMP.top && u < RAMP.bot) e = (du > 0.01 ? 1 : -1) * 70 * dt;
    if (okUp(u + du + e, sv * (v + dv))) { u += du + e; v += dv; } else if (okUp(u + du + e, sv * v)) u += du + e; else if (okUp(u, sv * (v + dv))) v += dv; else if (!okUp(u, sv * v)) { v = sv * 130; u = Math.max(-340, Math.min(340, u)); }
    const p = mWld(S, u, v); if (Math.abs(u) > 591) return { ...mWld(S, Math.sign(u) * 612, v), lv: 0, left: 1 }; return { x: p.x, y: p.y, lv: o.lv };
  }
  // fares in coins, by distance
  const fare = (kind, a, b) => (kind === "metro" ? 5 + 2 * Math.ceil(Math.abs(a - b) / 2) : 10 + 5 * Math.abs(a - b));
  const ramp = (t) => Math.max(0, Math.min(1, t));
  function floorAt(map, p) {
    const g = heightAt(map, p.x, p.y); if (!map.metro) return g;
    if (!p.lv) {
      const k = yardAt(map, p.x, p.y); if (k < 0) return g; const S = map.stations[k], u = p.x - S.x, v = Math.abs(p.y - S.y), au = Math.abs(u);
      if (v < 152 && u > RAIL.P1) return g + RAIL.PH * ramp((u - RAIL.P1 + 8) / 8) * ramp((640 - u) / 80);
      if (v < RAIL.HALF && au < RAIL.P2 + 8) return g + RAIL.PH * ramp((au - RAIL.P1 + 8) / 8) * ramp((RAIL.HALF - v) / 90);
      return g;
    }
    if (p.lv > 100) { const S = map.stations[p.lv - 101], v = p.y - S.y; return heightAt(map, S.x, S.y) + RAIL.PH + (RAIL.DECK - RAIL.PH) * ramp((-138 - v) / 276); }
    const S = map.metro.stations[(p.lv - 1) >> 1], [u, v] = mLoc(S, p.x, p.y), au = Math.abs(u), b = heightAt(map, S.x, S.y); return Math.abs(v) < RAMP.wall + 8 ? b + map.metro.H : b + map.metro.H * ramp((RAMP.bot - au) / (RAMP.bot - RAMP.top));
  }

  // In the open world everything is built at 32 units to the metre; people, vehicles and animals
  // are modelled larger (51.5 to the metre), so there they are drawn at this size.
  const PEOPLE = 0.62;
  const SK = {
    PEOPLE, METRO, RAIL, metroAt, metroPose, metroEta, metroGate, railLine, railPose, railEta, railAt, yardAt, inYard, fare, stepLv, floorAt, mLoc, mWld, RAMP,
    flightPose, FLIGHT_T,
    KUTTI, VALLAM,
    GOTTI,
    MONO,
    CARROM,
    LUDO,
    JOBS, FOODS, tiredSpeed, SNL,
    C, WEAPONS, OUTFITS, EXTRAS, cleanExtras, parseExtras, botExtras, DISTRICTS, DISGUISES, ZONE, MAPS, MAP_LIST, RACE_MAPS, ADV_MAPS, POLICE_MAPS, POLICE, VEHICLES, RACE, getMap, trackDist, onTrack, driveStep,
    clamp, inZone, zoneAt, inWater, heightAt, speedFactor, resolveCircle, step, blocksBullet, lineClear, segDist,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SK;
  else root.SK = SK;
})(typeof self !== "undefined" ? self : this);
