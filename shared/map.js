/* Shared between server (Node) and client (browser).
   Map layout, game constants and collision helpers. */
(function (root) {
  "use strict";

  const WORLD = { w: 2400, h: 1600 };

  const C = {
    PLAYER_R: 18,
    SPEED: 230,               // px per second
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

  const WEAPONS = {
    pistol: { name: "Pistol", dmg: 20, interval: 330, mag: 12, reload: 1500, speed: 950, range: 760, spread: 0.035 },
  };

  const DISTRICTS = [
    "Thiruvananthapuram", "Kollam", "Pathanamthitta", "Alappuzha", "Kottayam", "Idukki", "Ernakulam",
    "Thrissur", "Palakkad", "Malappuram", "Kozhikode", "Wayanad", "Kannur", "Kasaragod",
  ];

  // ---- Zones (walkable, but change movement) ----
  const PADAM = { x: 80, y: 80, w: 760, h: 520 };                       // paddy field: slow
  const KULAM = { cx: 520, cy: 1160, rx: 270, ry: 170 };                 // pond: very slow, can't shoot
  const ROAD = { x: 0, y: 660, w: WORLD.w, h: 80 };                      // mud road (visual, phase 3 bus)

  // ---- Solid rectangles ----
  // kind: laterite (compound wall), house (tharavadu wall), shop, auto, bench
  const RECTS = [
    // Tharavadu (old house) — outer walls with doorways
    { x: 1700, y: 120, w: 550, h: 24, kind: "house" },
    { x: 1700, y: 536, w: 200, h: 24, kind: "house" },
    { x: 2010, y: 536, w: 240, h: 24, kind: "house" },
    { x: 1700, y: 120, w: 24, h: 150, kind: "house" },
    { x: 1700, y: 380, w: 24, h: 180, kind: "house" },
    { x: 2226, y: 120, w: 24, h: 440, kind: "house" },
    { x: 1960, y: 144, w: 24, h: 150, kind: "house" },
    { x: 1960, y: 400, w: 24, h: 136, kind: "house" },
    // Chayakada (tea shop) + bench
    { x: 1100, y: 830, w: 230, h: 140, kind: "shop" },
    { x: 1115, y: 990, w: 200, h: 18, kind: "bench" },
    // Laterite compound walls (cover)
    { x: 920, y: 260, w: 24, h: 220, kind: "laterite" },
    { x: 1320, y: 1110, w: 230, h: 24, kind: "laterite" },
    { x: 640, y: 880, w: 210, h: 24, kind: "laterite" },
    { x: 2020, y: 860, w: 24, h: 230, kind: "laterite" },
    { x: 1420, y: 470, w: 190, h: 24, kind: "laterite" },
    { x: 260, y: 1440, w: 220, h: 24, kind: "laterite" },
    { x: 1180, y: 1360, w: 24, h: 160, kind: "laterite" },
    // Auto stand
    { x: 1560, y: 1300, w: 74, h: 46, kind: "auto", color: "#f4c430" },
    { x: 1665, y: 1320, w: 74, h: 46, kind: "auto", color: "#2f9e5b" },
    { x: 1770, y: 1290, w: 74, h: 46, kind: "auto", color: "#f4c430" },
  ];

  // ---- Trees (solid trunk circles, canopy drawn above players) ----
  const TREES = [];
  const coconut = (x, y) => TREES.push({ x, y, r: 15, canopy: 72, kind: "coconut" });
  // coconut grove (bottom right)
  [[1960, 1180], [2100, 1150], [2250, 1200], [1900, 1340], [2050, 1310], [2200, 1360], [2320, 1460], [1980, 1480], [2130, 1500]]
    .forEach(([x, y]) => coconut(x, y));
  // along the pond and paddy edges
  [[200, 960], [860, 1060], [880, 1290], [140, 1300], [900, 120], [880, 560], [1240, 180], [1600, 760], [1460, 940], [720, 1500], [1050, 1520], [1580, 120], [2330, 760]]
    .forEach(([x, y]) => coconut(x, y));
  const MANGO_TREES = [
    { x: 300, y: 790, r: 26, canopy: 115, kind: "mango" },
    { x: 1250, y: 330, r: 26, canopy: 110, kind: "mango" },
  ];
  MANGO_TREES.forEach((t) => TREES.push(t));

  const SPAWNS = [
    [180, 700], [600, 700], [1000, 700], [1450, 700], [1900, 700], [2300, 700],
    [1840, 330], [2100, 330], [1000, 1250], [1400, 1250], [2300, 1050], [600, 1450],
    [450, 300], [1150, 560], [1700, 1050], [2250, 1560],
  ];

  // ---- helpers ----
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function inPadam(x, y) { return x > PADAM.x && x < PADAM.x + PADAM.w && y > PADAM.y && y < PADAM.y + PADAM.h; }
  function inKulam(x, y) {
    const dx = (x - KULAM.cx) / KULAM.rx, dy = (y - KULAM.cy) / KULAM.ry;
    return dx * dx + dy * dy < 1;
  }
  function speedFactor(x, y) {
    if (inKulam(x, y)) return 0.45;
    if (inPadam(x, y)) return 0.68;
    return 1;
  }

  // push a circle out of rects / trees / world bounds
  function resolveCircle(x, y, r) {
    for (let iter = 0; iter < 2; iter++) {
      for (const b of RECTS) {
        const nx = clamp(x, b.x, b.x + b.w), ny = clamp(y, b.y, b.y + b.h);
        let dx = x - nx, dy = y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          if (d2 === 0) {
            // centre inside rect: push out along the shortest axis
            const left = x - b.x, right = b.x + b.w - x, top = y - b.y, bottom = b.y + b.h - y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) x = b.x - r; else if (m === right) x = b.x + b.w + r;
            else if (m === top) y = b.y - r; else y = b.y + b.h + r;
          } else {
            const d = Math.sqrt(d2);
            x = nx + (dx / d) * r; y = ny + (dy / d) * r;
          }
        }
      }
      for (const t of TREES) {
        const dx = x - t.x, dy = y - t.y, rr = r + t.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0) {
          const d = Math.sqrt(d2);
          x = t.x + (dx / d) * rr; y = t.y + (dy / d) * rr;
        }
      }
    }
    return { x: clamp(x, r, WORLD.w - r), y: clamp(y, r, WORLD.h - r) };
  }

  // move with input vector (mx,my in -1..1), dt seconds
  function step(x, y, mx, my, dt, speedMul = 1) {
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const sp = C.SPEED * speedFactor(x, y) * speedMul;
    return resolveCircle(x + mx * sp * dt, y + my * sp * dt, C.PLAYER_R);
  }

  // is point inside something that stops bullets?
  function blocksBullet(x, y) {
    if (x < 0 || y < 0 || x > WORLD.w || y > WORLD.h) return true;
    for (const b of RECTS) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
    for (const t of TREES) { const dx = x - t.x, dy = y - t.y; if (dx * dx + dy * dy < t.r * t.r) return true; }
    return false;
  }

  // clear line of sight between two points (used by bots)
  function lineClear(x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 10);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (blocksBullet(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  }

  // shortest distance from point (px,py) to segment (x1,y1)-(x2,y2)
  function segDist(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
    let t = l2 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  }

  const SK = {
    WORLD, C, WEAPONS, DISTRICTS, PADAM, KULAM, ROAD, RECTS, TREES, MANGO_TREES, SPAWNS,
    clamp, inPadam, inKulam, speedFactor, resolveCircle, step, blocksBullet, lineClear, segDist,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = SK;
  else root.SK = SK;
})(typeof self !== "undefined" ? self : this);
