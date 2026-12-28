/* Town streets: shop rows along the highway (1-3 floors, shutters, sign boards, sunshades,
   water tanks on flat roofs) and Kerala homes behind them (laterite plinth, painted walls with
   wooden windows, big tiled roofs, a small sit-out with pillars).
   Everything is plain meshes so the world's chunk baking merges them into a few draw calls. */
import * as THREE from "three";

const FLOOR0 = 140, FLOOR = 118;
let T = null;   // textures/materials, made once

function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
function tex(c, renderer) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
let sd = 3;
const r = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
function grain(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${a * r()})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }

function makeAssets(renderer, signs) {
  // upper-floor wall bay: plaster with an aluminium window and a concrete sunshade above it
  const wallUp = canvas(128, 128, (g, w, h) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); grain(g, w, h, 500, 0.05);
    g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(20, 22, 88, 6);                       // sunshade shadow line
    g.fillStyle = "#cfd3d6"; g.fillRect(24, 34, 80, 62);                               // frame
    const gl = g.createLinearGradient(0, 38, 0, 92); gl.addColorStop(0, "#5d7f99"); gl.addColorStop(0.5, "#2f465a"); gl.addColorStop(1, "#405d73");
    g.fillStyle = gl; g.fillRect(28, 38, 34, 54); g.fillRect(66, 38, 34, 54);
    g.fillStyle = "rgba(255,255,255,0.22)"; g.beginPath(); g.moveTo(30, 90); g.lineTo(46, 40); g.lineTo(54, 40); g.lineTo(38, 90); g.fill();
    g.fillStyle = "#9aa1a6"; for (let x = 30; x < 100; x += 8) g.fillRect(x, 38, 2, 54);  // grill bars
    g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, h - 6, w, 6);
  });
  // ground-floor shop bay: half-open rolling shutter over a lit shop
  const shopFront = canvas(128, 128, (g, w, h) => {
    g.fillStyle = "#3b3631"; g.fillRect(0, 0, w, h);
    const sh = g.createLinearGradient(0, 0, 0, 46); sh.addColorStop(0, "#b8bcbf"); sh.addColorStop(1, "#8d9296");
    g.fillStyle = sh; g.fillRect(6, 0, w - 12, 46);
    g.fillStyle = "rgba(0,0,0,0.25)"; for (let y = 3; y < 46; y += 5) g.fillRect(6, y, w - 12, 1);
    const inside = g.createLinearGradient(0, 46, 0, h); inside.addColorStop(0, "#f3e2b0"); inside.addColorStop(1, "#c9a873");
    g.fillStyle = inside; g.fillRect(6, 46, w - 12, h - 52);
    // shelves with goods
    for (const y of [62, 86]) { g.fillStyle = "#6b4426"; g.fillRect(10, y, w - 20, 4); for (let x = 12; x < w - 14; x += 7) { g.fillStyle = `hsl(${r() * 360},60%,${45 + r() * 20}%)`; g.fillRect(x, y - 10 - r() * 4, 5, 10 + r() * 4); } }
    g.fillStyle = "#7a5534"; g.fillRect(14, 104, w - 28, 18);   // counter
    g.fillStyle = "#2a2a2a"; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  });
  // home wall bay: painted plaster, wooden window with shutters, a laterite skirting at the bottom
  const homeWall = canvas(128, 128, (g, w, h) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); grain(g, w, h, 500, 0.05);
    g.fillStyle = "#6b4426"; g.fillRect(36, 30, 56, 58);
    g.fillStyle = "#24323d"; g.fillRect(42, 36, 44, 46);
    g.fillStyle = "#3f7d5a"; g.fillRect(28, 32, 12, 54); g.fillRect(88, 32, 12, 54);    // open shutters
    g.fillStyle = "rgba(0,0,0,0.25)"; for (let y = 36; y < 84; y += 6) { g.fillRect(29, y, 10, 1); g.fillRect(89, y, 10, 1); }
    g.fillStyle = "#6b4426"; for (let x = 46; x < 86; x += 9) g.fillRect(x, 36, 2, 46);
    g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(30, 26, 68, 4);
    g.fillStyle = "#a9472c"; g.fillRect(0, h - 22, w, 22); grain(g, w, 22, 80, 0.2);
  });
  const sign = canvas(1024, 1024, (g) => {
    const pal = ["#c8302a", "#1f4fa3", "#2a7a3b", "#f2c12e", "#7a2a8a", "#e06a1a", "#0f6f6f", "#222222"];
    signs.forEach(([en, ml], i) => {
      const x = (i % 2) * 512, y = Math.floor(i / 2) * 128, bg = pal[i % pal.length], dark = bg === "#f2c12e";
      g.fillStyle = bg; g.fillRect(x, y, 512, 128);
      g.strokeStyle = dark ? "#2b1d12" : "#ffffff"; g.lineWidth = 6; g.strokeRect(x + 8, y + 8, 496, 112);
      g.fillStyle = dark ? "#2b1d12" : "#ffffff"; g.textAlign = "center";
      g.font = "700 46px 'Baloo Chettan 2', sans-serif"; g.fillText(ml, x + 256, y + 58, 470);
      g.font = "700 30px sans-serif"; g.fillText(en.toUpperCase(), x + 256, y + 104, 470);
    });
  });
  const mk = (c) => tex(c, renderer);
  const wallTex = mk(wallUp), homeTex = mk(homeWall);
  T = {
    wallTex, homeTex,
    walls: new Map(), homes: new Map(),
    shop: new THREE.MeshLambertMaterial({ map: mk(shopFront) }),
    sign: new THREE.MeshLambertMaterial({ map: mk(sign), emissive: "#222222" }),
    signTex: null,
  };
  T.sign.map.wrapS = T.sign.map.wrapT = THREE.ClampToEdgeWrapping;
  for (const m of [T.shop, T.sign]) m.userData.shared = true;
}
// shops light up after dark (the lit shop interior and sign boards glow a little)
export function setTownNight(v) {
  if (!T) return;
  T.shop.emissive.setRGB(0.55 * v, 0.45 * v, 0.28 * v);
  if (T.shop.emissiveMap !== T.shop.map) { T.shop.emissiveMap = T.shop.map; T.shop.needsUpdate = true; }
  T.sign.emissive.setRGB(0.13 + 0.35 * v, 0.13 + 0.35 * v, 0.13 + 0.35 * v);
}
const tinted = (map, store, col) => {
  if (!store.has(col)) { const m = new THREE.MeshLambertMaterial({ map, color: col }); m.userData.shared = true; store.set(col, m); }
  return store.get(col);
};
const plain = new Map();
const lam = (c) => { if (!plain.has(c)) { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.shared = true; plain.set(c, m); } return plain.get(c); };

// a box whose side faces repeat the texture once per bay (ru across, rv up); top/bottom stay plain-ish
function bayBox(w, h, d, bayW, rows) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  // faces: +x,-x,+y,-y,+z,-z, 4 verts each
  for (let f = 0; f < 6; f++) {
    const across = f < 2 ? d : w;
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      if (f === 2 || f === 3) uv.setXY(i, 0.02, 0.02);
      else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(across / bayW)), uv.getY(i) * rows);
    }
  }
  return g;
}
function hipRoof(w, d, rise, over, mat) {
  // four-sided Kerala roof: a 4-sided cone turned 45° and stretched to the footprint
  const R = Math.SQRT1_2 * 2 * 0.5;   // unit square inscribed
  const g = new THREE.ConeGeometry(R, 1, 4, 1); g.rotateY(Math.PI / 4);
  const m = new THREE.Mesh(g, mat);
  m.scale.set(w + over * 2, rise, d + over * 2);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function buildStreetBuilding(b, ctx) {
  if (b.fz) {
    // a building facing north or south: build it facing x, then turn it a quarter round
    const res = buildStreetBuilding({ ...b, fz: 0, face: b.fz, w: b.h, h: b.w, x: -b.h / 2, y: -b.w / 2 }, ctx);
    res.group.rotation.y = -Math.PI / 2;
    res.group.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
    return res;
  }
  if (!T) makeAssets(ctx.renderer, ctx.signs);
  const g = new THREE.Group(), parts = [];
  const put = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };
  const w = b.w, d = b.h, fx = b.face;          // w along x (depth from road), d along y/z (frontage)
  const frontX = fx > 0 ? w / 2 : -w / 2;       // local x of the road-facing wall
  if (b.kind === "bldg") {
    const H = FLOOR0 + (b.fl - 1) * FLOOR;
    // ground floor shell + shop front on the road side
    const base = put(new THREE.Mesh(bayBox(w, FLOOR0, d, 70, 1), tinted(T.wallTex, T.walls, b.col)), 0, FLOOR0 / 2, 0);
    parts.push(base);
    const front = new THREE.PlaneGeometry(d - 16, FLOOR0 - 26);
    { const uv = front.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(1, Math.round(d / 75))); }
    const fp = put(new THREE.Mesh(front, T.shop), frontX + fx * 0.8, (FLOOR0 - 26) / 2, 0); fp.rotation.y = fx > 0 ? Math.PI / 2 : -Math.PI / 2; fp.castShadow = false;
    if (b.fl > 1) {
      const up = put(new THREE.Mesh(bayBox(w, H - FLOOR0, d, 70, b.fl - 1), tinted(T.wallTex, T.walls, b.col)), 0, FLOOR0 + (H - FLOOR0) / 2, 0);
      parts.push(up);
    }
    // footpath in front of the shop: a raised concrete strip with a kerb
    put(new THREE.Mesh(new THREE.BoxGeometry(36, 4, d + 16), lam("#bdb6a8")), frontX + fx * 18, 2, 0).castShadow = false;
    put(new THREE.Mesh(new THREE.BoxGeometry(3, 6, d + 16), lam("#e8e4da")), frontX + fx * 36, 3, 0).castShadow = false;
    // floor slabs that stick out a little, like real concrete bands
    for (let f = 1; f < b.fl; f++) put(new THREE.Mesh(new THREE.BoxGeometry(w + 10, 7, d + 10), lam("#d9d4c8")), 0, FLOOR0 + (f - 1) * FLOOR, 0);
    // sunshade over the shop front + sign board above it
    const shade = put(new THREE.Mesh(new THREE.BoxGeometry(34, 4, d + 4), lam(["#2f6fb0", "#3f8f4a", "#c8302a", "#d9d4c8"][b.sign % 4])), frontX + fx * 17, FLOOR0 - 18, 0);
    shade.rotation.z = fx * -0.22;
    const sg = new THREE.PlaneGeometry(Math.min(d - 10, 190), 44), uv = sg.attributes.uv, cx = (b.sign % 2) * 0.5, cy = 1 - (Math.floor(b.sign / 2) + 1) / 8;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, cx + uv.getX(i) * 0.5, cy + uv.getY(i) * 0.125);
    const signM = put(new THREE.Mesh(sg, T.sign), frontX + fx * 5.6, FLOOR0 + 8 + (b.fl > 1 ? -2 : 6), 0); signM.rotation.y = fx > 0 ? Math.PI / 2 : -Math.PI / 2; signM.castShadow = false;
    if (b.fl === 1) signM.position.y = FLOOR0 - 2 + 24;
    // roof
    if (b.roof === "flat") {
      const pw = 6, ph = 20, top = H + ph / 2;
      put(new THREE.Mesh(new THREE.BoxGeometry(w, ph, pw), lam("#e6e1d4")), 0, top, d / 2 - pw / 2);
      put(new THREE.Mesh(new THREE.BoxGeometry(w, ph, pw), lam("#e6e1d4")), 0, top, -d / 2 + pw / 2);
      put(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, d), lam("#e6e1d4")), w / 2 - pw / 2, top, 0);
      put(new THREE.Mesh(new THREE.BoxGeometry(pw, ph, d), lam("#e6e1d4")), -w / 2 + pw / 2, top, 0);
      put(new THREE.Mesh(new THREE.BoxGeometry(w - 4, 2, d - 4), lam("#9a958b")), 0, H + 1, 0);
      // the black/blue plastic water tank every Kerala roof has
      if (b.sign % 3 !== 1) {
        const tank = put(new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 30, 12), lam(b.sign % 2 ? "#1f2a33" : "#2a62b0")), -fx * (w / 2 - 26), H + 17, d / 2 - 28);
        put(new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 6, 10), lam(b.sign % 2 ? "#1f2a33" : "#2a62b0")), tank.position.x, H + 35, tank.position.z);
      }
    } else {
      const roof = hipRoof(w, d, Math.min(w, d) * 0.42 + 18, 16, ctx.tileMat); put(roof, 0, H + (Math.min(w, d) * 0.42 + 18) / 2, 0);
    }
  } else {
    // home: laterite plinth, walls, tiled roof with deep eaves, sit-out with pillars on the road side
    const H = 112 + (b.fl - 1) * FLOOR;
    put(new THREE.Mesh(new THREE.BoxGeometry(w + 12, 14, d + 12), ctx.laterite), 0, 7, 0);
    const body = put(new THREE.Mesh(bayBox(w, H, d, 62, b.fl), tinted(T.homeTex, T.homes, b.col)), 0, 14 + H / 2, 0);
    parts.push(body);
    if (b.fl > 1) put(new THREE.Mesh(new THREE.BoxGeometry(w + 8, 6, d + 8), lam("#d9d4c8")), 0, 14 + 112, 0);
    const rise = Math.min(w, d) * 0.5 + 16;
    put(hipRoof(w, d, rise, 30, ctx.tileMat), 0, 14 + H + rise / 2, 0);
    // door on the road side
    const door = put(new THREE.Mesh(new THREE.BoxGeometry(2, 70, 34), lam("#5b3420")), frontX + fx * 1, 14 + 35, 0); door.castShadow = false;
    // sit-out: a small porch roof on two pillars
    const px = frontX + fx * 26;
    for (const z of [-d / 2 + 14, d / 2 - 14]) put(new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 92, 8), lam("#f4f1e6")), px + fx * 14, 14 + 46, z * 0.7);
    put(new THREE.Mesh(new THREE.BoxGeometry(54, 8, d * 0.8), ctx.laterite), px, 4, 0);
    const pr = put(new THREE.Mesh(new THREE.BoxGeometry(62, 5, d * 0.86), ctx.tileMat), px + fx * 6, 14 + 98, 0);
    pr.rotation.z = fx * -0.25;
  }
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return { group: g, solids: parts };
}
