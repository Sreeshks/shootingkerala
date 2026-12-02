/* Shooting Kerala — 3D third-person client (Three.js)
   World mapping: server (x, y) on the ground  ->  three.js (x, height, z=y) */
import * as THREE from "three";

const SK = window.SK;
const { C, WEAPONS, DISTRICTS } = SK;

// ---------------- helpers ----------------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAng = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
const store = {
  get(k, d) { try { const v = localStorage.getItem("sk-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("sk-" + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
const placeLabel = (i, crowned) => (i === 0 ? (crowned ? "👑" : "1st") : i === 1 ? "🥈" : i === 2 ? "🥉" : ordinal(i + 1));
const rankSort = (a, b) => b.k - a.k || a.de - b.de || b.pt - a.pt;
let seed = 7;
const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const isTouch = "ontouchstart" in window || matchMedia("(pointer: coarse)").matches;
if (isTouch) document.body.classList.add("touch");

// sizes (world units = server px)
const GUN_Y = 58;
const HEIGHTS = { house: 120, laterite: 62, shop: 105, bench: 22, auto: 48 };

// ---------------- home screen ----------------
const nameIn = $("#nameIn"), districtIn = $("#districtIn"), codeIn = $("#codeIn");
districtIn.innerHTML = DISTRICTS.map((d) => `<option>${d}</option>`).join("");
nameIn.value = store.get("name", "");
districtIn.value = store.get("district", "Ernakulam");
const urlRoom = new URLSearchParams(location.search).get("room");
if (urlRoom) codeIn.value = urlRoom.toUpperCase().slice(0, 4);
if (urlRoom) $("#liteLink").href = "lite.html?room=" + encodeURIComponent(urlRoom);
let wallet = store.get("wallet", 0);
$("#walletAmt").textContent = wallet;
const setErr = (m) => ($("#homeErr").textContent = m || "");

const socket = io({ transports: ["websocket", "polling"] });
socket.on("connect_error", () => setErr("Can't reach the game server. Check your internet and try again."));
socket.on("disconnect", () => { if (inGame) { exitGame(); setErr("Disconnected from the server. Tap a button to play again."); } });

function join(mode) {
  const name = nameIn.value.trim();
  if (!name) { setErr("Enter your name first."); nameIn.focus(); return; }
  if (mode === "join" && codeIn.value.trim().length < 4) { setErr("Enter the 4-letter room code your friend shared."); codeIn.focus(); return; }
  store.set("name", name); store.set("district", districtIn.value); setErr("");
  document.querySelectorAll(".home-card .btn").forEach((b) => (b.disabled = true));
  socket.emit("join", { mode, name, district: districtIn.value, code: codeIn.value, bots: $("#botsIn").checked, map: MapUI.selected() }, (res) => {
    document.querySelectorAll(".home-card .btn").forEach((b) => (b.disabled = false));
    if (!res || !res.ok) { setErr(res ? res.error : "Couldn't join. Try again."); return; }
    startGame(res);
  });
}
$("#quickBtn").onclick = () => join("quick");
$("#createBtn").onclick = () => join("create");
$("#joinBtn").onclick = () => join("join");
codeIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join("join"); });
nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join("quick"); });

// ---------------- game state ----------------
let inGame = false, myId = null, roomCode = "";
let snaps = [], latest = null, clockOffset = null;
const me = { x: 0, y: 0, alive: false };
const view = { yaw: 0, pitch: 0.12 };
let announceQ = [], announceUntil = 0;
let prevPlaces = new Map(), lastPhase = null, matchKey = null, banked = 0;
let lastMyAlive = true, killedByText = "", firstSnap = true;
let sbOpen = false, sbTab = "players";

function startGame(res) {
  myId = res.id; roomCode = res.code; inGame = true; firstSnap = true;
  if (res.map !== builtMap) buildWorld(SK.getMap(res.map));
  snaps = []; latest = null; announceQ = []; prevPlaces = new Map();
  lastPhase = null; banked = 0; matchKey = null; lastMyAlive = true;
  $("#home").classList.add("hidden");
  $("#hud").classList.remove("hidden");
  $("#roomCode").textContent = roomCode;
  $("#feed").innerHTML = "";
  if (isTouch) {
    $("#touch").classList.remove("hidden");
    if (innerHeight > innerWidth) { $("#rotate").classList.remove("hidden"); setTimeout(() => $("#rotate").classList.add("hidden"), 4000); }
  } else {
    $("#lockHint").classList.remove("hidden");
  }
  history.replaceState(null, "", "?room=" + roomCode);
  pushFeed(`You joined room <b>${esc(roomCode)}</b>. Share the code with friends!`, "info");
  audioInit();
}

function bankCoins() {
  const mine = latest && latest.players.find((p) => p.id === myId);
  if (!mine) return;
  const add = Math.max(0, mine.co - banked);
  if (add) { wallet += add; banked += add; store.set("wallet", wallet); }
}

function exitGame() {
  bankCoins();
  inGame = false;
  socket.emit("leave");
  if (document.pointerLockElement) document.exitPointerLock();
  MapUI.closeFull();
  ["#hud", "#death", "#results", "#scoreboard", "#touch"].forEach((s) => $(s).classList.add("hidden"));
  $("#home").classList.remove("hidden");
  $("#walletAmt").textContent = wallet;
  codeIn.value = roomCode;
  for (const av of avatars.values()) av.dispose();
  avatars.clear();
}
$("#leaveBtn").onclick = exitGame;
function toggleMap() {
  if (!inGame) return;
  if (!MapUI.isFullOpen() && document.pointerLockElement) document.exitPointerLock();
  MapUI.toggleFull(MAP, () => latest && {
    me: { x: me.x, y: me.y, a: view.yaw },
    pickups: latest.pickups,
    leader: (() => { const l = latest.players.find((p) => p.id === latest.leaderId && p.al && p.id !== myId); return l && { x: l.x, y: l.y, name: l.n }; })(),
  });
}
$("#mapBtn").onclick = toggleMap;
$("#minimap").addEventListener("click", toggleMap);

$("#copyBtn").onclick = () => {
  const link = `${location.origin}${location.pathname}?room=${roomCode}`;
  const done = () => { $("#copyBtn").textContent = "Copied"; setTimeout(() => ($("#copyBtn").textContent = "Copy"), 1500); };
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, done); else done();
};

// ---------------- network ----------------
socket.on("snap", (s) => {
  if (!inGame) return;
  const now = Date.now();
  const sample = s.t - now;
  clockOffset = clockOffset == null ? sample : Math.min(clockOffset + 2, sample) * 0.1 + clockOffset * 0.9;
  s.recv = now;
  snaps.push(s);
  if (snaps.length > 30) snaps.shift();
  latest = s;
  if (firstSnap) {
    const mine = s.players.find((p) => p.id === myId);
    if (mine) { me.x = mine.x; me.y = mine.y; view.yaw = Math.atan2(WORLD.h / 2 - mine.y, WORLD.w / 2 - mine.x); }
    firstSnap = false;
  }
  handleEvents(s);
  handlePhase(s);
  updateHud(s);
});

function findPlayer(id) { return latest && latest.players.find((p) => p.id === id); }

function handleEvents(s) {
  for (const e of s.events) {
    switch (e.type) {
      case "shot": fxFlash(e.x, e.y); sfx("shot", e.x, e.y); if (e.id === myId) kickCrosshair(); break;
      case "spark": fxSpark(e.x, e.y); break;
      case "blocked": fxRing(e.x, e.y); break;
      case "hit":
        dmgText(e.x, e.y, "-" + e.dmg, e.by === myId ? "mine" : "");
        if (e.by === myId) { sfx("hit"); hitMarker(); }
        if (e.id === myId) { sfx("hit"); hurtFlash(); }
        break;
      case "pickup": dmgText(e.x, e.y, "+25 🥭", "heal"); if (e.id === myId) sfx("coin"); break;
      case "kill": onKill(e); break;
      case "new_leader":
        if (s.players.length > 1) queueAnnounce(e.id === myId ? "You're No. 1! 👑" : `${esc(e.name)} is now No. 1! 👑`, esc(e.district));
        break;
      case "joined": pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info"); break;
      case "left": pushFeed(`<b>${esc(e.name)}</b> left`, "info"); break;
      case "match_start": banked = 0; break;
    }
  }
}

function onKill(e) {
  const v = e.victim, k = e.killer;
  const vp = findPlayer(v.id);
  if (vp) fxPuff(vp.x, vp.y);
  const mineK = k && k.id === myId, mineV = v.id === myId;
  const line = k && k.id !== v.id
    ? `<b style="color:${k.color}">${esc(k.name)}</b> <span class="dist">${esc(k.district)}</span> 🔫 <b style="color:${v.color}">${esc(v.name)}</b> <span class="dist">${esc(v.district)}</span>`
    : `<b>${esc(v.name)}</b> fell`;
  pushFeed(line, mineK || mineV ? "me" : "");
  if (mineV) { killedByText = k && k.id !== v.id ? `Taken down by <b>${esc(k.name)}</b> <small>(${esc(k.district)})</small>` : "You fell"; sfx("die"); }
  if (mineK) {
    sfx("kill");
    queueAnnounce(`+${C.KILL_POINTS} points`, `+${C.KILL_COINS} coins`);
    for (const b of e.bonus) queueAnnounce(b.label + "!", `+${b.coins} bonus coins`);
  }
}

function handlePhase(s) {
  if (s.phase !== lastPhase) {
    if (s.phase === "results") { showResults(s); if (document.pointerLockElement) document.exitPointerLock(); }
    else { $("#results").classList.add("hidden"); if (lastPhase === "results") queueAnnounce("New match! Fight!", "Everyone starts at 0"); }
    lastPhase = s.phase;
  }
  if (s.phase === "results") $("#nextIn").textContent = Math.ceil(s.timeLeft / 1000);
}

// ---------------- three.js scene ----------------
const cv = $("#game");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !isTouch, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const SKY = new THREE.Color("#cfe9f3");
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 700, 2600);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 2, 4000);

scene.add(new THREE.HemisphereLight("#e8f6ff", "#4f7f3c", 1.15));
const sun = new THREE.DirectionalLight("#fff0d2", 2.0);
sun.position.set(-500, 900, -300);
sun.castShadow = !isTouch;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -650, right: 650, top: 650, bottom: -650, near: 10, far: 2500 });
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const solids = []; // meshes the camera and aim ray collide with

function shadow(m, cast = true, recv = true) { m.castShadow = cast; m.receiveShadow = recv; return m; }

function canvasTex(cvs, repeat) {
  const t = new THREE.CanvasTexture(cvs);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function makeTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }

const lateriteCv = makeTex(128, 128, (g, w, h) => {
  g.fillStyle = "#a9472c"; g.fillRect(0, 0, w, h);
  seed = 11;
  for (let i = 0; i < 300; i++) { g.fillStyle = srand() < 0.5 ? "rgba(60,20,10,0.35)" : "rgba(230,140,90,0.25)"; g.fillRect(srand() * w, srand() * h, 2 + srand() * 3, 2 + srand() * 3); }
  g.strokeStyle = "rgba(60,25,10,0.6)"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 64); g.lineTo(w, 64); g.moveTo(0, 127); g.lineTo(w, 127);
  g.moveTo(64, 0); g.lineTo(64, 64); g.moveTo(0, 64); g.lineTo(0, 128); g.stroke();
});
const plasterCv = makeTex(64, 128, (g, w, h) => {
  g.fillStyle = "#efe6d2"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#7a4a2a"; g.fillRect(0, h - 26, w, 26);   // wooden/laterite base band
  g.fillStyle = "#5b3420"; g.fillRect(0, 0, w, 8);         // wooden beam on top
});
const tileCv = makeTex(128, 128, (g, w, h) => {
  g.fillStyle = "#b4472e"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = "rgba(80,20,10,0.4)"; g.fillRect(0, y, w, 3); for (let x = (y / 16) % 2 ? 0 : 8; x < w; x += 16) { g.fillStyle = "rgba(255,170,120,0.18)"; g.fillRect(x, y + 3, 8, 13); } }
});

let MAP = SK.getMap(MapUI.selected());
let WORLD = MAP.world;
let worldGroup = null, builtMap = null;
const groundCv = document.createElement("canvas");

function disposeTree(o) {
  o.traverse((n) => {
    if (n.geometry && !n.geometry.userData.shared) n.geometry.dispose();
    if (n.material) { const ms = Array.isArray(n.material) ? n.material : [n.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); }
  });
}

function buildWorld(map) {
  MAP = map; WORLD = map.world; builtMap = map.id;
  if (worldGroup) { scene.remove(worldGroup); disposeTree(worldGroup); }
  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  solids.length = 0;
  const add = (o) => { worldGroup.add(o); return o; };

  // sky & fog per map
  const sky = new THREE.Color(map.theme.sky);
  scene.background = sky; scene.fog.color.copy(sky);
  scene.fog.near = map.theme.fog[0]; scene.fog.far = map.theme.fog[1];

  // ground
  groundCv.width = WORLD.w; groundCv.height = WORLD.h;
  MapDraw.drawGround(map, groundCv.getContext("2d"), { treeShadows: true });
  const ground = shadow(new THREE.Mesh(new THREE.PlaneGeometry(WORLD.w, WORLD.h), new THREE.MeshLambertMaterial({ map: canvasTex(groundCv) })), false, true);
  ground.rotation.x = -Math.PI / 2; ground.position.set(WORLD.w / 2, 0, WORLD.h / 2);
  add(ground); solids.push(ground);
  const outer = add(new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), lambert(map.theme.outer)));
  outer.rotation.x = -Math.PI / 2; outer.position.set(WORLD.w / 2, -1, WORLD.h / 2);
  miniCv.getContext("2d").drawImage(groundCv, 0, 0, 180, 120);

  // boundary wall
  const latMat = new THREE.MeshLambertMaterial({ map: canvasTex(lateriteCv, [1, 1]) });
  const edge = [[WORLD.w / 2, -10, WORLD.w + 40, 20], [WORLD.w / 2, WORLD.h + 10, WORLD.w + 40, 20], [-10, WORLD.h / 2, 20, WORLD.h], [WORLD.w + 10, WORLD.h / 2, 20, WORLD.h]];
  for (const [x, z, w, d] of edge) { const m = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(w, 45, d), latMat))); m.position.set(x, 22, z); solids.push(m); }

  // zones: water and rice
  const waterMat = new THREE.MeshPhongMaterial({ color: "#3f8fb0", transparent: true, opacity: 0.82, shininess: 90, specular: "#ffffff" });
  world.waters = [];
  seed = 21;
  for (const z of map.zones) {
    if (z.type === "water") {
      let w;
      if (z.shape === "ellipse") { w = new THREE.Mesh(new THREE.CircleGeometry(1, 48), waterMat); w.scale.set(z.rx, z.ry, 1); w.position.set(z.cx, 4, z.cy); }
      else { w = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.h), waterMat); w.position.set(z.x + z.w / 2, 4, z.y + z.h / 2); }
      w.rotation.x = -Math.PI / 2; add(w); world.waters.push(w);
      // lotus pads
      const n = z.shape === "ellipse" ? 10 : 24;
      for (let i = 0; i < n; i++) {
        const px = z.shape === "ellipse" ? z.cx + (srand() * 2 - 1) * z.rx * 0.6 : z.x + srand() * z.w;
        const pz = z.shape === "ellipse" ? z.cy + (srand() * 2 - 1) * z.ry * 0.5 : z.y + 20 + srand() * (z.h - 40);
        if (SK.zoneAt(map, px, pz) !== z) continue;
        const pad = add(new THREE.Mesh(new THREE.CircleGeometry(10, 12), lambert("#3f8f4a", { side: THREE.DoubleSide })));
        pad.rotation.x = -Math.PI / 2; pad.position.set(px, 5, pz);
        if (i % 3 === 0) { const f = add(new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), lambert("#f4a7c0"))); f.position.set(px, 9, pz); }
      }
    }
  }
  const riceSpots = [];
  for (const z of map.zones) {
    if (z.type !== "paddy") continue;
    for (let zz = z.y + 18; zz < z.y + z.h - 10; zz += 22) for (let x = z.x + 16; x < z.x + z.w - 10; x += 20) {
      if (Math.abs(x - (z.x + z.w / 3)) < 12 || Math.abs(x - (z.x + 2 * z.w / 3)) < 12 || Math.abs(zz - (z.y + z.h / 2)) < 12) continue;
      riceSpots.push([x, zz]);
    }
  }
  if (riceSpots.length) {
    const riceGeo = new THREE.ConeGeometry(3.5, 20, 4); riceGeo.translate(0, 10, 0);
    const rice = add(new THREE.InstancedMesh(riceGeo, lambert("#5fae3e"), riceSpots.length));
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    seed = 5;
    riceSpots.forEach(([x, z], i) => { e.set((srand() - 0.5) * 0.3, srand() * 3, (srand() - 0.5) * 0.3); q.setFromEuler(e); const s = 0.8 + srand() * 0.5; sc.set(s, s, s); pos.set(x + srand() * 6, 0, z + srand() * 6); mtx.compose(pos, q, sc); rice.setMatrixAt(i, mtx); });
  }

  // solid objects
  const plaster = new THREE.MeshLambertMaterial({ map: canvasTex(plasterCv) });
  const tileMat = new THREE.MeshLambertMaterial({ map: canvasTex(tileCv, [3, 2]) });
  const wood = lambert("#6b4426");
  const H = { house: 120, laterite: 62, shop: 105, bench: 22, auto: 48, rail: 30, boat: 80, hedge: 42, crate: 40, stone: 52 };
  for (const b of map.rects) {
    const h = H[b.kind] || 60;
    let mesh;
    if (b.kind === "house") {
      const mat = new THREE.MeshLambertMaterial({ map: canvasTex(plasterCv, [Math.max(1, Math.round(Math.max(b.w, b.h) / 60)), 1]) });
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), mat);
    } else if (b.kind === "laterite") {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), new THREE.MeshLambertMaterial({ map: canvasTex(lateriteCv, [Math.max(b.w, b.h) / 64, h / 64]) }));
    } else if (b.kind === "shop") {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), plaster);
      const roof = add(shadow(new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(b.w, b.h) / 2 + 30, 70, 4, 1), tileMat)));
      roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, b.h / b.w); roof.position.set(b.x + b.w / 2, h + 35, b.y + b.h / 2);
      if (b.sign) {
        const sign = makeTex(512, 160, (g, w, hh) => {
          g.fillStyle = "#fbf3df"; g.fillRect(0, 0, w, hh); g.strokeStyle = "#c9962b"; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, hh - 12);
          g.fillStyle = "#2b1d12"; g.textAlign = "center"; g.font = "700 60px 'Baloo Chettan 2', sans-serif"; g.fillText(b.sign[0], w / 2, 84);
          g.font = "600 32px 'Baloo Chettan 2', sans-serif"; g.fillText(b.sign[1], w / 2, 132);
        });
        const signMat = new THREE.MeshBasicMaterial({ map: canvasTex(sign) });
        for (const side of [1, -1]) {
          const s = add(new THREE.Mesh(new THREE.PlaneGeometry(Math.min(170, b.w - 20), 53), signMat));
          s.position.set(b.x + b.w / 2, h - 28, b.y + b.h / 2 + side * (b.h / 2 + 1)); if (side < 0) s.rotation.y = Math.PI;
        }
      }
    } else if (b.kind === "auto") { mesh = buildAuto(b); }
    else if (b.kind === "boat") { mesh = buildBoat(b); }
    else if (b.kind === "hedge") {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h + 8), lambert("#2f6b30"));
      const top = add(new THREE.Mesh(new THREE.BoxGeometry(b.w + 4, 8, b.h + 14), lambert("#4c8f3e")));
      top.position.set(b.x + b.w / 2, h, b.y + b.h / 2);
    } else if (b.kind === "stone") { mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), lambert("#8b8f8a")); }
    else if (b.kind === "crate") { mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), lambert("#9a6b3c")); }
    else { mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), wood); }
    if (b.kind !== "auto" && b.kind !== "boat") mesh.position.set(b.x + b.w / 2, h / 2, b.y + b.h / 2);
    shadow(mesh);
    add(mesh); solids.push(mesh);
  }
  // decorative props
  for (const p of map.props || []) {
    if (p.kind === "pillar") { const m = add(shadow(new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 110, 10), wood))); m.position.set(p.x, 55, p.y); }
    if (p.kind === "thulasi") { const m = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(26, 30, 26), lambert("#c8a24a")))); m.position.set(p.x, 15, p.y); const l = add(new THREE.Mesh(new THREE.IcosahedronGeometry(10, 0), lambert("#3f9443"))); l.position.set(p.x, 38, p.y); }
    if (p.kind === "steps") for (let i = 0; i < 4; i++) { const st = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(p.w - i * 14, 6, 12), latMat))); st.position.set(p.x, 3 + (3 - i) * 4, p.y - 12 + i * 11); }
  }
  // trees
  map.trees.forEach((t, i) => add(t.kind === "mango" ? buildMango(t, i) : t.kind === "euca" ? buildEuca(t, i) : buildCoconut(t, i)));
  // scenery outside the walls
  seed = 99;
  const outside = map.id === "munnar" ? buildEuca : buildCoconut;
  for (let i = 0; i < 70; i++) {
    const side = i % 4, t = srand();
    const x = side < 2 ? t * WORLD.w : side === 2 ? -80 - srand() * 400 : WORLD.w + 80 + srand() * 400;
    const z = side >= 2 ? t * WORLD.h : side === 0 ? -80 - srand() * 400 : WORLD.h + 80 + srand() * 400;
    add(outside({ x, y: z, r: 15 }, i + 100, false));
  }
}

function buildBoat(b) {
  // kettuvallam: long wooden hull with a curved thatched roof
  const g = new THREE.Group();
  const hull = shadow(new THREE.Mesh(new THREE.CylinderGeometry(b.h / 2, b.h / 2.4, b.w, 16, 1, false, 0, Math.PI), lambert("#5a3a1c")));
  hull.rotation.z = Math.PI / 2; hull.rotation.y = 0; hull.scale.set(1, 1, 0.6);
  hull.position.y = 18;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.92, 4, b.h * 0.9), lambert("#7a5230")); deck.position.y = 20;
  const roof = shadow(new THREE.Mesh(new THREE.CylinderGeometry(b.h * 0.45, b.h * 0.45, b.w * 0.62, 14, 1, true, 0, Math.PI), lambert("#c9a86a", { side: THREE.DoubleSide })));
  roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.order = "ZYX"; roof.rotation.x = -Math.PI / 2; roof.position.y = 30;
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.62, 50, b.h * 0.86), lambert("#d8bd84")); roof2.position.y = 46;
  g.add(hull, deck, roof2);
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return g;
}

const eucaMat = lambert("#d8d0bf");
const eucaLeaf = [lambert("#6f9b78", { flatShading: true }), lambert("#86b28e", { flatShading: true })];
function buildEuca(t, i, solid = true) {
  const g = new THREE.Group();
  seed = 700 + i;
  const h = 300 + srand() * 80;
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(5, 9, h, 7), eucaMat));
  trunk.position.y = h / 2; g.add(trunk);
  for (let k = 0; k < 5; k++) {
    const s = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(22 + srand() * 16, 0), eucaLeaf[k % 2]), true, false);
    s.position.set((srand() - 0.5) * 50, h - 60 + srand() * 90, (srand() - 0.5) * 50); s.scale.y = 1.6; g.add(s);
  }
  g.position.set(t.x, 0, t.y);
  if (solid) solids.push(trunk);
  return g;
}

function buildAuto(b) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(b.w, 30, b.h), lambert(b.color)));
  body.position.y = 22;
  const top = shadow(new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.62, 26, b.h - 4), lambert("#1c1c1c")));
  top.position.set(b.w * 0.12, 50, 0);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3, 20, b.h - 12), lambert("#cfe8ff"));
  glass.position.set(-b.w * 0.2, 48, 0);
  const wheelGeo = new THREE.CylinderGeometry(8, 8, 6, 12); wheelGeo.rotateX(Math.PI / 2);
  for (const [x, z] of [[-b.w / 2 + 12, 0], [b.w / 2 - 12, -b.h / 2 + 4], [b.w / 2 - 12, b.h / 2 - 4]]) { const w = new THREE.Mesh(wheelGeo, lambert("#222")); w.position.set(x, 8, z); g.add(w); }
  g.add(body, top, glass);
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return g;
}

const frondGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(60, 16, 125, 0); s.quadraticCurveTo(60, -16, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2);
  return g;
})();
const frondMats = [lambert("#2f7a34", { side: THREE.DoubleSide }), lambert("#3f9443", { side: THREE.DoubleSide })];
const trunkMat = lambert("#7a5a3a");
function buildCoconut(t, i, solid = true) {
  const g = new THREE.Group();
  seed = 300 + i;
  const h = 240 + srand() * 70, lean = (srand() - 0.5) * 0.18, leanDir = srand() * Math.PI * 2;
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(7, 12, h, 8), trunkMat));
  trunk.position.y = h / 2;
  const crown = new THREE.Group();
  crown.position.y = h;
  for (let k = 0; k < 10; k++) {
    const f = shadow(new THREE.Mesh(frondGeo, frondMats[k % 2]), true, false);
    f.rotation.set(0, (k / 10) * Math.PI * 2 + srand() * 0.3, -0.35 - srand() * 0.35, "YXZ");
    crown.add(f);
  }
  for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(7, 8, 6), lambert("#6b4a1f")); c.position.set(Math.cos(k * 1.3) * 8, -8, Math.sin(k * 1.3) * 8); crown.add(c); }
  const tree = new THREE.Group(); tree.add(trunk, crown);
  tree.rotation.set(Math.cos(leanDir) * lean, 0, Math.sin(leanDir) * lean);
  g.add(tree);
  g.position.set(t.x, 0, t.y);
  if (solid) solids.push(trunk);
  return g;
}
function buildMango(t, i) {
  const g = new THREE.Group();
  seed = 500 + i;
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(16, 24, 120, 10), lambert("#5a3b22")));
  trunk.position.y = 60;
  g.add(trunk);
  const leaf = [lambert("#2c6b2f", { flatShading: true }), lambert("#3d8240", { flatShading: true })];
  for (let k = 0; k < 9; k++) {
    const a = srand() * Math.PI * 2, d = srand() * 60;
    const s = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(55 + srand() * 25, 1), leaf[k % 2]));
    s.position.set(Math.cos(a) * d, 150 + srand() * 60, Math.sin(a) * d); g.add(s);
  }
  for (let k = 0; k < 10; k++) {
    const a = srand() * Math.PI * 2, d = 50 + srand() * 50;
    const m = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6), lambert("#f2b632")); m.scale.y = 1.3;
    m.position.set(Math.cos(a) * d, 115 + srand() * 40, Math.sin(a) * d); g.add(m);
  }
  g.position.set(t.x, 0, t.y);
  solids.push(trunk);
  return g;
}
const world = {};

// ---------------- avatars ----------------
const SKIN = "#8d5a3b";
const avatars = new Map();
const matCache = new Map();
const cachedMat = (c) => { if (!matCache.has(c)) matCache.set(c, lambert(c)); return matCache.get(c); };

class Avatar {
  constructor(p) {
    this.id = p.id;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const white = cachedMat("#f4f1e6"), skin = cachedMat(SKIN), black = cachedMat("#1b1410"), gold = cachedMat("#c9962b");
    // mundu (lower body) with kasavu border
    const mundu = shadow(new THREE.Mesh(new THREE.CylinderGeometry(11, 15, 38, 12), white)); mundu.position.y = 19;
    const border = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.6, 4, 12), gold); border.position.y = 3;
    const feet = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 16), black); feet.position.set(4, 1, 0);
    // banian (upper body)
    const torso = shadow(new THREE.Mesh(new THREE.CylinderGeometry(13, 11, 30, 12), white)); torso.position.y = 53;
    // thorthu (towel) on the shoulder in the player's colour
    const towel = new THREE.Mesh(new THREE.BoxGeometry(6, 34, 26.5), cachedMat(p.c)); towel.position.set(0, 55, 0); towel.rotation.x = 0.55;
    // head, hair, moustache
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(10, 14, 12), skin)); head.position.y = 78;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(10.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), black); hair.position.set(-1.5, 79, 0); hair.rotation.z = 0.35;
    const stache = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 9), black); stache.position.set(9.6, 75.5, 0);
    // arms forward holding the pistol
    const armGeo = new THREE.CylinderGeometry(3.6, 3.2, 26, 8); armGeo.rotateZ(Math.PI / 2); armGeo.translate(13, 0, 0);
    const armL = new THREE.Mesh(armGeo, skin); armL.position.set(0, 60, -9); armL.rotation.y = 0.35;
    const armR = new THREE.Mesh(armGeo, skin); armR.position.set(0, 60, 9); armR.rotation.y = -0.35;
    const gun = shadow(new THREE.Mesh(new THREE.BoxGeometry(18, 6, 4), cachedMat("#2a2a2a"))); gun.position.set(30, GUN_Y + 2, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(5, 9, 4), cachedMat("#3a3a3a")); grip.position.set(24, GUN_Y - 3, 0);
    this.body.add(mundu, border, feet, torso, towel, head, hair, stache, armL, armR, gun, grip);
    // spawn shield bubble
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(48, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffd75a", transparent: true, opacity: 0.18, depthWrite: false }));
    this.shield.position.y = 45; this.shield.visible = false;
    this.root.add(this.shield);
    // label
    this.labelCv = document.createElement("canvas"); this.labelCv.width = 256; this.labelCv.height = 112;
    this.labelTex = canvasTex(this.labelCv);
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelTex, depthWrite: false, transparent: true }));
    this.label.scale.set(105, 46, 1); this.label.position.y = 122;
    this.label.renderOrder = 10;
    this.root.add(this.label);
    this.labelKey = "";
    this.walk = 0; this.lastX = p.x; this.lastY = p.y;
    scene.add(this.root);
  }
  drawLabel(p, leader) {
    const hpb = Math.round(p.hp / 5);
    const key = `${p.n}|${p.d}|${leader}|${hpb}`;
    if (key === this.labelKey) return;
    this.labelKey = key;
    const g = this.labelCv.getContext("2d"), w = 256;
    g.clearRect(0, 0, w, 112);
    g.textAlign = "center"; g.lineJoin = "round";
    if (leader) { g.font = "30px serif"; g.fillText("👑", w / 2, 30); }
    g.font = "800 30px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,0.7)";
    g.strokeText(p.n, w / 2, 62); g.fillStyle = "#fff"; g.fillText(p.n, w / 2, 62);
    g.font = "700 20px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 4;
    g.strokeText(p.d, w / 2, 84); g.fillStyle = "#f3d27a"; g.fillText(p.d, w / 2, 84);
    if (p.hp < C.MAX_HP) {
      g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(w / 2 - 52, 94, 104, 12);
      g.fillStyle = p.hp > 35 ? "#6fd36a" : "#ff6a4a"; g.fillRect(w / 2 - 50, 96, 100 * Math.max(0, p.hp) / C.MAX_HP, 8);
    }
    this.labelTex.needsUpdate = true;
  }
  update(p, dt, isMe, leader, nowP) {
    this.root.visible = !!p.al;
    if (!p.al) return;
    const swim = SK.inWater(MAP, p.x, p.y);
    this.root.position.set(p.x, swim ? -46 : 0, p.y);
    this.root.rotation.y = -p.a;
    const moved = Math.hypot(p.x - this.lastX, p.y - this.lastY);
    this.lastX = p.x; this.lastY = p.y;
    this.walk += moved * 0.12;
    this.body.position.y = moved > 0.3 ? Math.abs(Math.sin(this.walk)) * 3 : 0;
    this.body.rotation.x = moved > 0.3 ? Math.sin(this.walk) * 0.05 : 0;
    this.shield.visible = !!p.sh;
    if (p.sh) this.shield.material.opacity = 0.12 + Math.sin(nowP / 90) * 0.08;
    this.label.visible = !isMe;
    if (!isMe) this.drawLabel(p, leader);
  }
  dispose() { scene.remove(this.root); this.labelTex.dispose(); this.label.material.dispose(); this.shield.material.dispose(); }
}

// ---------------- bullets, pickups, effects ----------------
const bulletGeo = new THREE.BoxGeometry(34, 2.2, 2.2);
const bulletMat = new THREE.MeshBasicMaterial({ color: "#fff2a8" });
const bulletPool = [];
function bulletMesh(i) { if (!bulletPool[i]) { bulletPool[i] = new THREE.Mesh(bulletGeo, bulletMat); scene.add(bulletPool[i]); } return bulletPool[i]; }

const mangoMeshes = new Map();
function mangoMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 10), lambert("#f2b632")); m.scale.set(1, 1.35, 1);
  const blush = new THREE.Mesh(new THREE.SphereGeometry(5, 10, 8), lambert("#e0662a")); blush.position.set(3.5, -2, 3);
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(3, 12, 4), lambert("#3f9443")); leaf.position.set(0, 12, 0); leaf.rotation.z = 0.7;
  g.add(m, blush, leaf);
  const ring = new THREE.Mesh(new THREE.RingGeometry(14, 17, 24), new THREE.MeshBasicMaterial({ color: "#ffe28a", transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -15; g.add(ring);
  scene.add(g);
  return g;
}

const fx = [];
const flashMat = new THREE.SpriteMaterial({ color: "#ffd27a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const puffMat = new THREE.MeshLambertMaterial({ color: "#f0ebe0", transparent: true });
function fxFlash(x, y) { const s = new THREE.Sprite(flashMat.clone()); s.position.set(x, GUN_Y + 2, y); s.scale.set(26, 26, 1); scene.add(s); fx.push({ o: s, t: performance.now(), life: 70, k: "flash" }); }
function fxSpark(x, y) { const s = new THREE.Sprite(flashMat.clone()); s.material.color.set("#fff6d0"); s.position.set(x, GUN_Y, y); s.scale.set(12, 12, 1); scene.add(s); fx.push({ o: s, t: performance.now(), life: 150, k: "spark" }); }
function fxRing(x, y) { const m = new THREE.Mesh(new THREE.SphereGeometry(50, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffd75a", transparent: true, opacity: 0.5, depthWrite: false })); m.position.set(x, 45, y); scene.add(m); fx.push({ o: m, t: performance.now(), life: 250, k: "ring" }); }
function fxPuff(x, y) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(12, 8, 6), puffMat.clone()); s.userData.dir = new THREE.Vector3(Math.cos(i * 0.8), 0.4 + (i % 3) * 0.3, Math.sin(i * 0.8)); s.position.y = 40; g.add(s); }
  g.position.set(x, 0, y); scene.add(g); fx.push({ o: g, t: performance.now(), life: 650, k: "puff" });
}
function updateFx(nowP) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = (nowP - f.t) / f.life;
    if (k >= 1) { scene.remove(f.o); f.o.traverse((o) => { if (o.material) o.material.dispose(); if (o.geometry && f.k !== "flash" && f.k !== "spark") o.geometry.dispose(); }); fx.splice(i, 1); continue; }
    if (f.k === "flash" || f.k === "spark") f.o.material.opacity = 1 - k;
    else if (f.k === "ring") { f.o.material.opacity = 0.5 * (1 - k); f.o.scale.setScalar(1 + k * 0.3); }
    else if (f.k === "puff") f.o.children.forEach((s) => { s.position.set(s.userData.dir.x * k * 45, 40 + s.userData.dir.y * k * 45, s.userData.dir.z * k * 45); s.material.opacity = 1 - k; s.scale.setScalar(1 - k * 0.4); });
  }
}

const dmgLayer = $("#dmgLayer");
const tmpV = new THREE.Vector3();
function dmgText(x, y, txt, cls) {
  tmpV.set(x, 95, y).project(camera);
  if (tmpV.z > 1) return;
  const el = document.createElement("div");
  el.className = "dmg " + (cls || "");
  el.textContent = txt;
  el.style.left = ((tmpV.x + 1) / 2) * innerWidth + (Math.random() * 30 - 15) + "px";
  el.style.top = ((1 - tmpV.y) / 2) * innerHeight + "px";
  dmgLayer.appendChild(el);
  setTimeout(() => el.remove(), 760);
}
let chTimer = 0;
function kickCrosshair() { const c = $("#crosshair"); c.classList.add("fire"); clearTimeout(chTimer); chTimer = setTimeout(() => c.classList.remove("fire"), 90); }
let hmTimer = 0;
function hitMarker() { const c = $("#crosshair"); c.classList.add("hit"); clearTimeout(hmTimer); hmTimer = setTimeout(() => c.classList.remove("hit"), 160); }
function hurtFlash() { const d = $("#hurt"); d.classList.remove("on"); void d.offsetWidth; d.classList.add("on"); }

// ---------------- input ----------------
const keys = new Set();
let mouseDown = false, wantReload = false;
const touchIn = { mx: 0, my: 0, fire: false, lookId: null, lx: 0, ly: 0 };
const SENS = 0.0024, TOUCH_SENS = 0.0065;

addEventListener("keydown", (e) => {
  if (!inGame) return;
  keys.add(e.code);
  if (e.code === "KeyR") wantReload = true;
  if (e.code === "Tab") { e.preventDefault(); openSb(true); }
  if (e.code === "KeyN") { muted = !muted; store.set("muted", muted); }
  if (e.code === "KeyM") toggleMap();
});
addEventListener("keyup", (e) => { keys.delete(e.code); if (e.code === "Tab") openSb(false); });
addEventListener("blur", () => { keys.clear(); mouseDown = false; });

cv.addEventListener("mousedown", (e) => {
  if (!inGame || isTouch) return;
  audioInit();
  if (document.pointerLockElement !== cv) { cv.requestPointerLock?.(); return; }
  if (e.button === 0) mouseDown = true;
});
addEventListener("mouseup", () => (mouseDown = false));
cv.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === cv;
  $("#lockHint").classList.toggle("hidden", locked || !inGame || isTouch);
  if (!locked) mouseDown = false;
});
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== cv) return;
  view.yaw += e.movementX * SENS;
  view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + e.movementY * SENS));
});

// touch: left stick to move, right side to look, FIRE buttons
const stickL = $("#stickL");
let stickId = null;
function stickVec(t) {
  const r = stickL.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2;
  let dx = t.clientX - cx, dy = t.clientY - cy; const d = Math.hypot(dx, dy);
  if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
  stickL.firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`;
  touchIn.mx = dx / max; touchIn.my = dy / max;
}
addEventListener("touchstart", (e) => {
  if (!inGame) return;
  audioInit();
  for (const t of e.changedTouches) {
    if (t.target.closest && t.target.closest("button")) continue;
    if (t.clientX < innerWidth * 0.42 && stickId == null) { stickId = t.identifier; stickVec(t); }
    else if (t.clientX >= innerWidth * 0.42 && touchIn.lookId == null) { touchIn.lookId = t.identifier; touchIn.lx = t.clientX; touchIn.ly = t.clientY; }
  }
}, { passive: true });
addEventListener("touchmove", (e) => {
  if (!inGame) return;
  for (const t of e.changedTouches) {
    if (t.identifier === stickId) stickVec(t);
    else if (t.identifier === touchIn.lookId) {
      view.yaw += (t.clientX - touchIn.lx) * TOUCH_SENS;
      view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + (t.clientY - touchIn.ly) * TOUCH_SENS));
      touchIn.lx = t.clientX; touchIn.ly = t.clientY;
    }
  }
}, { passive: true });
const endTouch = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === stickId) { stickId = null; touchIn.mx = touchIn.my = 0; stickL.firstElementChild.style.transform = ""; }
    if (t.identifier === touchIn.lookId) touchIn.lookId = null;
  }
};
addEventListener("touchend", endTouch);
addEventListener("touchcancel", endTouch);
for (const id of ["#fireBtn", "#fireBtnL"]) {
  const b = $(id);
  // fire button also works as a look pad while held
  b.addEventListener("touchstart", (e) => { e.preventDefault(); touchIn.fire = true; b.classList.add("on"); const t = e.changedTouches[0]; b._t = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: false });
  b.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) if (b._t && t.identifier === b._t.id) {
      view.yaw += (t.clientX - b._t.x) * TOUCH_SENS; view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + (t.clientY - b._t.y) * TOUCH_SENS));
      b._t.x = t.clientX; b._t.y = t.clientY;
    }
  }, { passive: true });
  const up = () => { touchIn.fire = false; b.classList.remove("on"); b._t = null; };
  b.addEventListener("touchend", up); b.addEventListener("touchcancel", up);
}
$("#reloadBtn").onclick = () => (wantReload = true);
$("#scoreBtn").onclick = () => openSb(!sbOpen);

const raycaster = new THREE.Raycaster();
const camDir = new THREE.Vector3();
function readInput() {
  let f = 0, s = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) s -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) s += 1;
  if (touchIn.mx || touchIn.my) { f = -touchIn.my; s = touchIn.mx; }
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
  let mx = f * cy - s * sy, my = f * sy + s * cy;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  // aim: where the crosshair ray hits, seen from the gun
  let a = view.yaw;
  camera.getWorldDirection(camDir);
  raycaster.set(camera.position, camDir);
  raycaster.far = 2500;
  const hit = raycaster.intersectObjects(aimTargets(), false)[0];
  const target = hit ? hit.point : camera.position.clone().addScaledVector(camDir, 2000);
  if (Math.hypot(target.x - me.x, target.z - me.y) > 40) a = Math.atan2(target.z - me.y, target.x - me.x);
  const fire = isTouch ? touchIn.fire : mouseDown && document.pointerLockElement === cv;
  return { mx, my, a, fire };
}
function aimTargets() {
  const list = solids.slice();
  for (const av of avatars.values()) if (av.id !== myId && av.root.visible) list.push(...av.body.children);
  return list;
}

// ---------------- camera ----------------
const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(), camRay = new THREE.Raycaster();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), lookDir = new THREE.Vector3();
function updateCamera(dt) {
  const swim = SK.inWater(MAP, me.x, me.y);
  const cyw = Math.cos(view.yaw), syw = Math.sin(view.yaw);
  fwd.set(cyw, 0, syw); right.set(-syw, 0, cyw);
  const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  lookDir.set(cyw * cp, -sp, syw * cp);
  camTarget.set(me.x, swim ? 44 : 90, me.y).addScaledVector(right, 34);
  let dist = 190;
  camRay.set(camTarget, lookDir.clone().negate());
  camRay.far = dist;
  const hit = camRay.intersectObjects(solids, false)[0];
  if (hit) dist = Math.max(30, hit.distance - 10);
  camPos.copy(camTarget).addScaledVector(lookDir, -dist);
  if (camPos.y < 12) camPos.y = 12;
  camera.position.lerp(camPos, Math.min(1, dt * 18));
  camera.lookAt(camTarget.clone().addScaledVector(lookDir, 300));
  // keep the sun's shadow box centred on us
  sun.position.set(me.x - 500, 900, me.y - 300); sun.target.position.set(me.x, 0, me.y);
}

// ---------------- audio ----------------
let actx = null, muted = store.get("muted", false);
function audioInit() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } } else if (actx.state === "suspended") actx.resume(); }
function sfx(kind, x, y) {
  if (!actx || muted) return;
  let vol = 0.25;
  if (x != null) { const d = Math.hypot(x - me.x, y - me.y); vol = 0.22 * Math.max(0, 1 - d / 1300); if (vol < 0.01) return; }
  const t = actx.currentTime;
  if (kind === "shot") {
    const len = 0.11, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = actx.createBufferSource(); src.buffer = buf;
    const f = actx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1900;
    const g = actx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(actx.destination); src.start(t);
    return;
  }
  const tones = { hit: [[320, 0.05]], kill: [[660, 0.08], [990, 0.12]], coin: [[1200, 0.06], [1600, 0.08]], die: [[220, 0.12], [140, 0.2]] }[kind] || [[440, 0.1]];
  let at = t;
  for (const [freq, dur] of tones) {
    const o = actx.createOscillator(); o.type = kind === "die" ? "sawtooth" : "square"; o.frequency.value = freq;
    const og = actx.createGain(); og.gain.setValueAtTime(0.0001, at); og.gain.exponentialRampToValueAtTime(vol * 0.5, at + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(og).connect(actx.destination); o.start(at); o.stop(at + dur + 0.02); at += dur * 0.8;
  }
}

// ---------------- main loop ----------------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < innerHeight ? 75 : 62;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

function interpPlayers() {
  if (!snaps.length) return [];
  const renderT = Date.now() + (clockOffset || 0) - 100;
  let a = snaps[0], b = snaps[snaps.length - 1];
  for (let i = snaps.length - 1; i > 0; i--) if (snaps[i - 1].t <= renderT) { a = snaps[i - 1]; b = snaps[i]; break; }
  const t = b.t === a.t ? 1 : Math.max(0, Math.min(1, (renderT - a.t) / (b.t - a.t)));
  const prev = new Map(a.players.map((p) => [p.id, p]));
  return latest.players.map((p) => {
    const bp = b.players.find((q) => q.id === p.id) || p, ap = prev.get(p.id);
    if (!ap || !ap.al || !bp.al) return { ...p, x: bp.x, y: bp.y, a: bp.a };
    return { ...p, x: lerp(ap.x, bp.x, t), y: lerp(ap.y, bp.y, t), a: lerpAng(ap.a, bp.a, t) };
  });
}

let lastFrame = performance.now(), lastSend = 0, idleT = 0;
function frame(nowP) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (nowP - lastFrame) / 1000);
  lastFrame = nowP;
  if (world.waters && world.waters[0]) world.waters[0].material.opacity = 0.8 + Math.sin(nowP / 900) * 0.04;

  if (!inGame || !latest) {
    // slow fly-over behind the home screen
    idleT += dt * 0.05;
    camera.position.set(WORLD.w / 2 + Math.cos(idleT) * 900, 420, WORLD.h / 2 + Math.sin(idleT) * 700);
    camera.lookAt(WORLD.w / 2, 0, WORLD.h / 2);
    renderer.render(scene, camera);
    return;
  }

  const mine = latest.players.find((p) => p.id === myId);
  const inp = readInput();
  if (mine) {
    if (!mine.al || latest.phase !== "playing") { me.x = mine.x; me.y = mine.y; }
    else {
      if (!lastMyAlive) { me.x = mine.x; me.y = mine.y; }
      const pos = SK.step(MAP, me.x, me.y, inp.mx, inp.my, dt);
      me.x = pos.x; me.y = pos.y;
      const ex = mine.x - me.x, ey = mine.y - me.y, err = Math.hypot(ex, ey);
      if (err > 110) { me.x = mine.x; me.y = mine.y; }
      else if (!inp.mx && !inp.my && err > 2) { me.x += ex * 0.15; me.y += ey * 0.15; }
    }
    updateDeath(mine);
  }
  if (nowP - lastSend > 33) {
    socket.emit("input", { mx: +inp.mx.toFixed(2), my: +inp.my.toFixed(2), a: +inp.a.toFixed(3), fire: inp.fire && !sbOpen, reload: wantReload });
    wantReload = false; lastSend = nowP;
  }

  // avatars
  const players = interpPlayers();
  const seen = new Set();
  for (const p0 of players) {
    const p = p0.id === myId ? { ...p0, x: me.x, y: me.y, a: inp.a } : p0;
    seen.add(p.id);
    let av = avatars.get(p.id);
    if (!av) { av = new Avatar(p); avatars.set(p.id, av); }
    av.update(p, dt, p.id === myId, latest.leaderId === p.id, nowP);
  }
  for (const [id, av] of avatars) if (!seen.has(id)) { av.dispose(); avatars.delete(id); }

  // bullets
  const since = (Date.now() - latest.recv) / 1000;
  latest.bullets.forEach(([x, y, a], i) => {
    const m = bulletMesh(i);
    m.visible = true;
    m.position.set(x + Math.cos(a) * WEAPONS.pistol.speed * since, GUN_Y + 2, y + Math.sin(a) * WEAPONS.pistol.speed * since);
    m.rotation.y = -a;
  });
  for (let i = latest.bullets.length; i < bulletPool.length; i++) bulletPool[i].visible = false;

  // mangoes
  const live = new Set();
  for (const [id, x, y] of latest.pickups) {
    live.add(id);
    let m = mangoMeshes.get(id);
    if (!m) { m = mangoMesh(); mangoMeshes.set(id, m); }
    m.position.set(x, 18 + Math.sin(nowP / 300 + id) * 4, y);
    m.rotation.y = nowP / 600;
  }
  for (const [id, m] of mangoMeshes) if (!live.has(id)) { scene.remove(m); mangoMeshes.delete(id); }

  updateFx(nowP);
  updateCamera(dt);
  renderer.render(scene, camera);
  drawMinimap();
}

// ---------------- HUD ----------------
function updateHud(s) {
  const mine = s.players.find((p) => p.id === myId);
  if (!mine) return;
  const secs = Math.ceil(s.timeLeft / 1000);
  const hurry = s.phase === "playing" && secs <= 30;
  $("#timer").textContent = s.phase === "playing" ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "0:00";
  $("#timer").classList.toggle("hurry", hurry);
  $("#board").classList.toggle("hurry", hurry);
  $("#hpFill").style.width = `${Math.max(0, mine.hp)}%`;
  $("#hpFill").classList.toggle("low", mine.hp <= 35);
  $("#hpTxt").textContent = Math.max(0, mine.hp);
  const ammo = $("#ammoTxt");
  ammo.textContent = mine.rl ? "Reloading…" : SK.inWater(MAP, me.x, me.y) ? "Swimming" : `${mine.am} / ${WEAPONS.pistol.mag}`;
  ammo.classList.toggle("reload", !!mine.rl);
  $("#coinTxt").textContent = mine.co;
  const ranked = [...s.players].sort(rankSort);
  const crowned = !!s.leaderId;
  const myIdx = ranked.findIndex((p) => p.id === myId);
  const row = (p, i) => {
    const prev = prevPlaces.get(p.id);
    const moved = prev != null && i < prev;
    return `<li class="${i === 0 ? "first" : ""} ${p.id === myId ? "me" : ""} ${moved ? "moved" : ""}">
      <span class="place">${placeLabel(i, crowned)}</span>
      <span class="who">${p.id === myId ? "▶ " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${esc(p.d)}</small></span>
      <span class="k">${p.k}</span></li>`;
  };
  const rows = ranked.slice(0, 5).map(row);
  if (myIdx >= 5) { rows.push('<li class="sep"></li>'); rows.push(row(ranked[myIdx], myIdx)); }
  $("#boardList").innerHTML = rows.join("");
  prevPlaces = new Map(ranked.map((p, i) => [p.id, i]));
  if (sbOpen) renderSb();
}

function updateDeath(mine) {
  const dead = !mine.al && latest.phase === "playing";
  $("#death").classList.toggle("hidden", !dead);
  $("#crosshair").classList.toggle("hidden", dead);
  if (dead) {
    $("#killedBy").innerHTML = killedByText || "You were taken down";
    const left = Math.max(0, mine.ra - (Date.now() + (clockOffset || 0)));
    $("#respawnCount").textContent = Math.ceil(left / 1000) || 1;
  }
  if (!lastMyAlive && mine.al) killedByText = "";
  lastMyAlive = !!mine.al;
}

function pushFeed(html, cls) {
  const el = document.createElement("div");
  el.className = `feed-item ${cls || ""}`;
  el.innerHTML = html;
  const box = $("#feed");
  box.prepend(el);
  while (box.children.length > 5) box.lastElementChild.remove();
  setTimeout(() => el.remove(), 6000);
}

function queueAnnounce(big, small) { announceQ.push({ big, small }); if (performance.now() > announceUntil) nextAnnounce(); }
function nextAnnounce() {
  const a = announceQ.shift(), el = $("#announce");
  if (!a) { el.classList.remove("show"); return; }
  el.innerHTML = `${a.big}${a.small ? `<small>${a.small}</small>` : ""}`;
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  announceUntil = performance.now() + 1800;
  setTimeout(nextAnnounce, 1800);
}

function openSb(open) { sbOpen = open; $("#scoreboard").classList.toggle("hidden", !open); if (open) renderSb(); }
document.querySelectorAll("[data-sb]").forEach((b) => (b.onclick = () => {
  sbTab = b.dataset.sb;
  document.querySelectorAll("[data-sb]").forEach((x) => x.classList.toggle("active", x === b));
  renderSb();
}));
$("#sbClose").onclick = () => openSb(false);

function playersTable(list, opts = {}) {
  return `<table><thead><tr><th>Place</th><th>Player</th><th class="num">Kills</th><th class="num">Deaths</th><th class="num">Points</th><th class="num">Coins</th></tr></thead><tbody>
    ${list.map((p, i) => `<tr class="${i === 0 && opts.crown ? "first" : ""} ${p.id === myId ? "me" : ""}">
      <td>${placeLabel(i, opts.crown)}</td>
      <td><span class="sw" style="background:${p.color}"></span>${esc(p.name)}${p.bot ? " 🤖" : ""} <small>${esc(p.district)}</small></td>
      <td class="num">${p.kills}</td><td class="num">${p.deaths}</td><td class="num">${p.points}</td><td class="num">${p.coins}</td></tr>`).join("")}
    </tbody></table>`;
}
function districtsTable(list) {
  return `<table><thead><tr><th>Place</th><th>District</th><th class="num">Players</th><th class="num">Kills</th></tr></thead><tbody>
    ${list.map((d, i) => `<tr class="${i === 0 && d.kills > 0 ? "first" : ""}"><td>${placeLabel(i, d.kills > 0)}</td><td>${esc(d.district)}</td><td class="num">${d.players}</td><td class="num">${d.kills}</td></tr>`).join("")}
    </tbody></table>`;
}
function liveDistricts(players) {
  const m = new Map();
  for (const p of players) { const d = m.get(p.d) || { district: p.d, players: 0, kills: 0 }; d.players++; d.kills += p.k; m.set(p.d, d); }
  return [...m.values()].sort((a, b) => b.kills - a.kills || b.players - a.players);
}
function renderSb() {
  if (!latest) return;
  const ranked = [...latest.players].sort(rankSort);
  $("#sbBody").innerHTML = sbTab === "players"
    ? playersTable(ranked.map((p) => ({ id: p.id, name: p.n, district: p.d, kills: p.k, deaths: p.de, points: p.pt, coins: p.co, color: p.c, bot: p.b })), { crown: !!latest.leaderId })
    : districtsTable(liveDistricts(latest.players));
}

function showResults(s) {
  const r = s.results;
  if (!r) return;
  $("#death").classList.add("hidden");
  openSb(false);
  const top = r.players[0];
  $("#resTitle").textContent = top && top.kills > 0 ? (top.id === myId ? "You win! 👑" : `${top.name} wins! 👑`) : "Match over";
  const d0 = r.districts[0];
  $("#resDistrict").textContent = d0 && d0.kills > 0 ? `${d0.district} wins this round! 🏆` : "";
  $("#podium").innerHTML = [1, 0, 2].map((i) => {
    const p = r.players[i];
    if (!p) return "";
    return `<div class="pod p${i + 1}"><div class="avatar" style="background:${p.color}">${i === 0 ? "👑" : ""}</div>
      <div class="nm">${esc(p.name)}</div><div class="ds">${esc(p.district)}</div><div class="kk">${p.kills} ${p.kills === 1 ? "kill" : "kills"}</div>
      <div class="block">${i + 1}</div></div>`;
  }).join("");
  $("#resPlayers").innerHTML = playersTable(r.players, { crown: !!(top && top.kills > 0) });
  $("#resDistricts").innerHTML = districtsTable(r.districts);
  const mine = r.players.find((p) => p.id === myId);
  const key = roomCode + ":" + s.t;
  if (mine && matchKey !== key) {
    matchKey = key;
    const add = Math.max(0, mine.coins - banked);
    wallet += add; banked += add; store.set("wallet", wallet);
    $("#resEarned").textContent = `You finished ${ordinal(mine.place)}, earned ${mine.coins} coins. Wallet: ${wallet} coins`;
  }
  $("#results").classList.remove("hidden");
}

// minimap (desktop)
const mm = $("#minimap"), mmx = mm.getContext("2d");
const miniCv = document.createElement("canvas"); miniCv.width = 180; miniCv.height = 120;
let mmLast = 0;
function drawMinimap() {
  if (isTouch || performance.now() - mmLast < 100) return;
  mmLast = performance.now();
  mmx.drawImage(miniCv, 0, 0);
  const sx = 180 / WORLD.w, sy = 120 / WORLD.h;
  mmx.fillStyle = "#5b3420";
  for (const b of MAP.rects) mmx.fillRect(b.x * sx, b.y * sy, Math.max(1, b.w * sx), Math.max(1, b.h * sy));
  for (const [, x, y] of latest.pickups) { mmx.fillStyle = "#f2b632"; mmx.fillRect(x * sx - 1.5, y * sy - 1.5, 3, 3); }
  const leader = latest.players.find((p) => p.id === latest.leaderId && p.al && p.id !== myId);
  if (leader) { mmx.font = "12px serif"; mmx.textAlign = "center"; mmx.fillText("👑", leader.x * sx, leader.y * sy + 4); }
  // me: arrow pointing where I look
  mmx.save(); mmx.translate(me.x * sx, me.y * sy); mmx.rotate(view.yaw);
  mmx.fillStyle = "#fff"; mmx.strokeStyle = "#b4472e"; mmx.lineWidth = 1.5;
  mmx.beginPath(); mmx.moveTo(7, 0); mmx.lineTo(-5, -5); mmx.lineTo(-2, 0); mmx.lineTo(-5, 5); mmx.closePath(); mmx.fill(); mmx.stroke();
  mmx.restore();
}

// ---------------- boot ----------------
function boot() {
  buildWorld(MAP);
  MapUI.renderCards();
  MapUI.onSelect((id) => { if (!inGame) buildWorld(SK.getMap(id)); });
  requestAnimationFrame(frame);
}
let booted = false;
const bootOnce = () => { if (!booted) { booted = true; boot(); } };
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(bootOnce, bootOnce);
setTimeout(bootOnce, 2500);
