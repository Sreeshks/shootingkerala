// Paambum Koniyum: a 3D snakes & ladders board in a Kerala courtyard.
// The server decides every roll; this module only plays each roll as an animation
// (dice tumble, hops square by square, ladder climb, snake slide), so nothing here can lag the game.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildPerson } from "./person3d.js";

const SK = window.SK;
const { SNL } = SK;
const S = 64;            // one square
const BH = 12;           // board top height
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const TEAM_EM = { T: "🥥", M: "🥭" }, TEAM_NAME = { T: "Team Thenga", M: "Team Manga" };

// square number -> board position (1 bottom-left, snaking up to 100 at the top-left)
function tileXZ(n) {
  if (n <= 0) return { x: -5.5 * S - 26, z: 4.5 * S };
  const row = Math.floor((n - 1) / 10), c = (n - 1) % 10, col = row % 2 === 0 ? c : 9 - c;
  return { x: (col - 4.5) * S, z: (4.5 - row) * S };
}

export function createSnakes({ renderer, sfx, pushFeed, announce, socket, isTouch }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 5, 6000);
  const lambert = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  let built = false, myId = null, latest = null, teams = false;
  const pieces = new Map();      // id -> { root, fig, ring, label, tile, color }
  const queue = [];              // roll events waiting to play
  let anim = null;               // the roll being shown
  const snakes = [];             // { curve, head, from, to }
  const ladders = new Map();     // bottom -> { a, b }
  let dice = null, diceShow = 0, lastTurn = null, camT = new THREE.Vector3(30, 0, 0), camP = new THREE.Vector3(30, 640, 700);

  // ---------------- world ----------------
  function build() {
    built = true;
    scene.background = new THREE.Color("#f3d3a2");
    scene.fog = new THREE.Fog("#f3d3a2", 1500, 3600);
    scene.add(new THREE.HemisphereLight("#fff3dc", "#6b5a3a", 1.25));
    const sun = new THREE.DirectionalLight("#ffe2b0", 2.1);
    sun.position.set(-420, 900, 520); sun.castShadow = !isTouch;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -560, right: 560, top: 560, bottom: -560, near: 100, far: 2200 });
    scene.add(sun);

    // courtyard floor (cow-dung-polished red floor look) and grass outside
    const floorTex = tex(512, 512, (g, w, h) => {
      g.fillStyle = "#b45a3c"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(90,30,20,0.08)" : "rgba(255,210,170,0.06)"; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 8, 3 + Math.random() * 8); }
      g.strokeStyle = "rgba(70,25,15,0.25)"; g.lineWidth = 2;
      for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); }
    }, [6, 6]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshLambertMaterial({ map: floorTex }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), lambert("#5f9a48"));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -1; scene.add(grass);

    buildBoard();
    buildLadders();
    buildSnakes();
    buildCourtyard();
    buildTray();
    dice = buildDice();
    scene.add(dice);
    dice.position.set(5.9 * S + 60, BH + 15, 3 * S);
  }

  function tex(w, h, draw, repeat) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  }

  function buildBoard() {
    const pal = ["#fbf3df", "#cfe3b0", "#f3d98a", "#f6c3a6", "#bfe0e6"];
    const t = tex(1280, 1280, (g, w) => {
      const k = w / 10;
      for (let n = 1; n <= 100; n++) {
        const { x, z } = tileXZ(n), cx = (x / S + 4.5) * k, cy = (4.5 - z / S) * k;
        const px = cx, py = w - cy - k;
        g.fillStyle = n === 100 ? "#e6bf5a" : pal[(n * 7 + Math.floor((n - 1) / 10)) % pal.length];
        g.fillRect(px, py, k, k);
        g.strokeStyle = "rgba(60,40,20,0.35)"; g.lineWidth = 3; g.strokeRect(px + 1.5, py + 1.5, k - 3, k - 3);
        g.fillStyle = "#2b1d12"; g.textAlign = "left"; g.font = "800 34px 'Baloo Chettan 2', sans-serif";
        g.fillText(String(n), px + 10, py + 38);
        if (SNL.chakka.includes(n)) { g.font = "48px serif"; g.textAlign = "center"; g.fillText("🍈", px + k / 2 + 14, py + k - 18); }
        if (n === 100) { g.font = "62px serif"; g.textAlign = "center"; g.fillText("🏆", px + k / 2 + 10, py + k - 20); }
        if (n === 1) { g.font = "700 24px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center"; g.fillStyle = "#b4472e"; g.fillText("START", px + k / 2, py + k - 18); }
      }
    });
    const W = S * 10;
    const top = new THREE.Mesh(new THREE.BoxGeometry(W, BH, W), [lambert("#6b4426"), lambert("#6b4426"), new THREE.MeshLambertMaterial({ map: t }), lambert("#6b4426"), lambert("#6b4426"), lambert("#6b4426")]);
    top.position.y = BH / 2; top.receiveShadow = true; scene.add(top);
    // carved wooden frame
    const wood = lambert("#7a4a2a");
    for (const [x, z, w, d] of [[0, W / 2 + 14, W + 56, 28], [0, -W / 2 - 14, W + 56, 28], [W / 2 + 14, 0, 28, W], [-W / 2 - 14, 0, 28, W]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, BH + 8, d), wood); m.position.set(x, (BH + 8) / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    }
    const trim = lambert("#e0b23a");
    for (const [x, z, w, d] of [[0, W / 2 + 1, W + 2, 3], [0, -W / 2 - 1, W + 2, 3], [W / 2 + 1, 0, 3, W], [-W / 2 - 1, 0, 3, W]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), trim); m.position.set(x, BH + 1.6, z); scene.add(m);
    }
    // start mat beside square 1
    const st = tileXZ(0);
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(40, 44, 8, 28), lambert("#c9962b")); mat.position.set(st.x, 4, st.z); mat.receiveShadow = true; scene.add(mat);
  }

  // ladders rest like little bridges from the bottom square to the top one
  function ladderPoint(a, b, t, side = 0) {
    const A = tileXZ(a), B = tileXZ(b), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz);
    const nx = -dz / L, nz = dx / L;
    return new THREE.Vector3(A.x + dx * t + nx * side, BH + 6 + Math.sin(Math.PI * t) * Math.min(90, L * 0.13), A.z + dz * t + nz * side);
  }
  function buildLadders() {
    const geos = [];
    const add = (geo, p, q) => { geo.applyQuaternion(q); geo.translate(p.x, p.y, p.z); geos.push(geo.index ? geo.toNonIndexed() : geo); };
    for (const [a, b] of Object.entries(SNL.ladders).map(([a, b]) => [+a, +b])) {
      ladders.set(a, { a, b });
      const L = Math.hypot(tileXZ(b).x - tileXZ(a).x, tileXZ(b).z - tileXZ(a).z);
      const N = 24;
      for (const side of [-13, 13]) for (let i = 0; i < N; i++) {
        const p0 = ladderPoint(a, b, i / N, side), p1 = ladderPoint(a, b, (i + 1) / N, side);
        const len = p0.distanceTo(p1), mid = p0.clone().add(p1).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
        add(new THREE.CylinderGeometry(2.6, 2.6, len + 0.6, 6), mid, q);
      }
      const rungs = Math.max(3, Math.round(L / 20));
      for (let i = 1; i < rungs; i++) {
        const t = i / rungs, p0 = ladderPoint(a, b, t, -13), p1 = ladderPoint(a, b, t, 13);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
        add(new THREE.CylinderGeometry(1.8, 1.8, 26, 6), mid, q);
      }
      for (const t of [0, 1]) for (const side of [-13, 13]) {
        const p = ladderPoint(a, b, t, side);
        add(new THREE.CylinderGeometry(2.4, 3, p.y - BH + 2, 6), new THREE.Vector3(p.x, (p.y + BH) / 2, p.z), new THREE.Quaternion());
      }
    }
    const m = new THREE.Mesh(mergeGeometries(geos), lambert("#9a6a3a"));
    m.castShadow = true; scene.add(m);
  }

  // snakes: tapered striped tubes winding from the head square down to the tail
  const SNAKE_COL = [["#3f9a3a", "#1e5a1e"], ["#d9532b", "#7a2412"], ["#8a3fb5", "#3e1660"], ["#e8c22c", "#2a2a2a"], ["#2f7fd0", "#163f72"]];
  function buildSnakes() {
    let k = 0;
    for (const [h, t] of Object.entries(SNL.snakes).map(([a, b]) => [+a, +b])) {
      const A = tileXZ(h), B = tileXZ(t), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
      const waves = Math.max(1, Math.round(L / 180)), amp = Math.min(34, 12 + L * 0.05);
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, w = Math.sin(u * Math.PI * 2 * waves) * amp * Math.sin(Math.PI * u) * (k % 2 ? 1 : -1);
        pts.push(new THREE.Vector3(A.x + dx * u + nx * w, BH + 8, A.z + dz * u + nz * w));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const segs = 120, rad = 9, radial = 10;
      const geo = new THREE.TubeGeometry(curve, segs, rad, radial, false);
      // taper towards the tail, stripes along the body
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
      const [c1, c2] = SNAKE_COL[k % SNAKE_COL.length].map((c) => new THREE.Color(c));
      const v = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs, c = curve.getPointAt(u), f = 1 - 0.78 * Math.pow(u, 1.3);
        for (let j = 0; j <= radial; j++) {
          const idx = i * (radial + 1) + j;
          v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(f).add(c);
          v.y = Math.max(BH + 1, v.y - (1 - f) * 6);
          pos.setXYZ(idx, v.x, v.y, v.z);
          const band = Math.floor(u * 26) % 2 === 0 ? c1 : c2;
          col[idx * 3] = band.r; col[idx * 3 + 1] = band.g; col[idx * 3 + 2] = band.b;
        }
      }
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      const body = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: "#555" }));
      body.castShadow = true; scene.add(body);
      // head
      const head = new THREE.Group();
      const skull = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshPhongMaterial({ color: c1, shininess: 60 }));
      skull.scale.set(1.35, 0.75, 1); skull.castShadow = true; head.add(skull);
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(12, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshPhongMaterial({ color: c2 }));
      jaw.scale.set(1.3, 0.6, 0.95); jaw.position.y = -2; head.add(jaw);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 8), lambert("#fffbe8")); eye.position.set(8, 6, s * 7); head.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 6), lambert("#111")); pupil.position.set(10.6, 6.6, s * 7.4); head.add(pupil);
      }
      const tongue = new THREE.Group();
      const tm = lambert("#d62839");
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 1.6), tm); t1.position.x = 7; tongue.add(t1);
      for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 1.4), tm); f.position.set(15, 0, s * 2); f.rotation.y = s * 0.5; tongue.add(f); }
      tongue.position.set(17, -3, 0); head.add(tongue);
      const p0 = curve.getPointAt(0), dir = curve.getTangentAt(0).multiplyScalar(-1);
      head.position.set(p0.x, BH + 12, p0.z);
      head.rotation.y = Math.atan2(-dir.z, dir.x);
      scene.add(head);
      snakes.push({ from: h, to: t, curve, head, jaw, tongue, phase: Math.random() * 6 });
      k++;
    }
  }

  function buildCourtyard() {
    // nalukettu: low walls, wooden pillars and a sloping tiled roof on three sides
    const R = 820, wall = lambert("#f1e6cf"), wood = lambert("#5b3420"), roof = lambert("#a8452c");
    const geos = { wall: [], wood: [], roof: [] };
    const box = (arr, w, h, d, x, y, z, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); arr.push(g.toNonIndexed()); };
    for (const side of [0, 1, 2]) {
      const rot = [0, Math.PI / 2, -Math.PI / 2][side];
      const grp = [];
      box(grp, 1700, 40, 30, 0, 20, -R);                     // plinth
      box(grp, 1700, 220, 20, 0, 150, -R - 160);             // back wall
      for (let x = -800; x <= 800; x += 200) box(grp, 14, 200, 14, x, 140, -R + 4);
      const roofG = new THREE.BoxGeometry(1760, 10, 240); roofG.rotateX(-0.42); roofG.translate(0, 275, -R - 70);
      // rotate this side into place
      const m = new THREE.Matrix4().makeRotationY(rot);
      for (const g of grp) g.applyMatrix4(m);
      roofG.applyMatrix4(m);
      geos.wall.push(grp[0], grp[1]); geos.wood.push(...grp.slice(2)); geos.roof.push(roofG.toNonIndexed());
    }
    for (const [k, m] of [["wall", wall], ["wood", wood], ["roof", roof]]) {
      const mesh = new THREE.Mesh(mergeGeometries(geos[k]), m); mesh.castShadow = k !== "roof"; mesh.receiveShadow = true; scene.add(mesh);
    }
    // coconut palms beyond the walls
    const trunkG = [], leafG = [];
    let s = 3;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = 1150 + rnd() * 600, x = Math.cos(a) * r, z = Math.sin(a) * r, hgt = 380 + rnd() * 220, lean = (rnd() - 0.5) * 0.25;
      const tr = new THREE.CylinderGeometry(7, 11, hgt, 7); tr.translate(0, hgt / 2, 0); tr.rotateZ(lean); tr.translate(x, 0, z); trunkG.push(tr.toNonIndexed());
      const tx = x - Math.sin(lean) * hgt, ty = Math.cos(lean) * hgt;
      for (let j = 0; j < 7; j++) {
        const l = new THREE.ConeGeometry(14, 150, 4); l.translate(0, 75, 0); l.rotateZ(-1.9); l.rotateY((j / 7) * Math.PI * 2 + rnd()); l.translate(tx, ty, z);
        leafG.push(l.toNonIndexed());
      }
    }
    scene.add(new THREE.Mesh(mergeGeometries(trunkG), lambert("#7a5a3a")));
    scene.add(new THREE.Mesh(mergeGeometries(leafG), lambert("#3f8a35", { flatShading: true })));
    // brass nilavilakku lamp by the board, with a flame
    const lamp = new THREE.Group();
    const brass = new THREE.MeshPhongMaterial({ color: "#d4a63a", shininess: 90, specular: "#fff0b0" });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(18, 26, 8, 20), brass); base.position.y = 4; lamp.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 110, 10), brass); stem.position.y = 62; lamp.add(stem);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(22, 8, 10, 20), brass); bowl.position.y = 120; lamp.add(bowl);
    for (let i = 0; i < 5; i++) { const fl = new THREE.Mesh(new THREE.ConeGeometry(2.6, 12, 8), new THREE.MeshBasicMaterial({ color: "#ffcf4a" })); const a = (i / 5) * Math.PI * 2; fl.position.set(Math.cos(a) * 17, 131, Math.sin(a) * 17); lamp.add(fl); }
    lamp.position.set(-5.5 * S - 40, 0, -4 * S); lamp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(lamp);
    const glow = new THREE.PointLight("#ffb347", 1.6, 600, 1.5); glow.position.set(lamp.position.x, 140, lamp.position.z); scene.add(glow);
  }

  function buildTray() {
    const g = new THREE.Group();
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(78, 84, 8, 32), lambert("#6b4426")); tray.position.y = 4; tray.receiveShadow = true; g.add(tray);
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 2, 32), lambert("#2f6b3f")); felt.position.y = 8.6; felt.receiveShadow = true; g.add(felt);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(78, 4, 8, 40), lambert("#c9962b")); rim.rotation.x = Math.PI / 2; rim.position.y = 9; g.add(rim);
    g.position.set(5.9 * S + 60, 0, 3 * S);
    scene.add(g);
  }

  // a dice with pips; faces are placed so the result number ends on top
  const FACE = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] };
  function buildDice() {
    const pip = { 1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], 6: [[0.27, 0.22], [0.73, 0.22], [0.27, 0.5], [0.73, 0.5], [0.27, 0.78], [0.73, 0.78]] };
    const face = (n) => new THREE.MeshLambertMaterial({ map: tex(128, 128, (g, w) => {
      g.fillStyle = "#fbf3df"; g.fillRect(0, 0, w, w); g.strokeStyle = "#d8c9a8"; g.lineWidth = 8; g.strokeRect(0, 0, w, w);
      g.fillStyle = n === 1 ? "#c8302a" : "#2b1d12";
      for (const [x, y] of pip[n]) { g.beginPath(); g.arc(x * w, y * w, n === 1 ? 17 : 11, 0, Math.PI * 2); g.fill(); }
    }) });
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    const m = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), [face(3), face(4), face(1), face(6), face(2), face(5)]);
    m.castShadow = true;
    return m;
  }
  const diceQ = (n, yaw) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE[n])));

  // ---------------- pieces ----------------
  function labelSprite(text, color) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64;
    const g = c.getContext("2d");
    g.font = "800 34px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center"; g.lineJoin = "round";
    g.lineWidth = 7; g.strokeStyle = "rgba(0,0,0,0.65)"; g.strokeText(text, 128, 44); g.fillStyle = color; g.fillText(text, 128, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
    sp.scale.set(84, 21, 1); sp.position.y = 74; sp.renderOrder = 5;
    return sp;
  }
  function ensurePiece(p) {
    let o = pieces.get(p.id);
    const key = `${p.o}|${p.gl}|${p.c}`;
    if (o && o.key === key) return o;
    if (o) scene.remove(o.root);
    const root = new THREE.Group();
    const fig = buildPerson(p.o, p.c, !!p.gl); fig.scale.setScalar(0.62); root.add(fig);
    fig.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    const ring = new THREE.Mesh(new THREE.RingGeometry(15, 21, 28), new THREE.MeshBasicMaterial({ color: p.c, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.6; root.add(ring);
    const label = labelSprite((p.tm ? TEAM_EM[p.tm] + " " : "") + p.n, p.id === myId ? "#7ff3ff" : "#ffffff");
    root.add(label);
    scene.add(root);
    o = { root, fig, ring, label, key, tile: p.pos, yaw: 0 };
    o.root.position.copy(restPos(p.id, p.pos));
    pieces.set(p.id, o);
    return o;
  }
  // spot inside a square, so several pieces on one square stand side by side
  // the square a piece is shown on: a roll still waiting to play keeps it where it was
  function shownTile(id, pos) {
    if (anim && anim.mover === id) return anim.endTile;
    const q = queue.find((e) => e.mover === id);
    return q ? q.from : pos;
  }
  function restPos(id, tile) {
    const here = latest ? latest.players.filter((q) => shownTile(q.id, q.pos) === tile) : [];
    const i = Math.max(0, here.findIndex((q) => q.id === id)), n = Math.max(1, here.length);
    const { x, z } = tileXZ(tile);
    const off = n === 1 ? [0, 0] : [[-14, -12], [14, 12], [14, -12], [-14, 12], [0, 0], [0, 18]][i % 6];
    return new THREE.Vector3(x + off[0], tile === 0 ? 8 : BH, z + off[1]);
  }

  // ---------------- roll animation ----------------
  function startAnim(e) {
    const mover = e.mover;
    anim = { ...e, t0: performance.now(), endTile: e.end, hopped: -1, slid: false, dice: false };
    const yaw = Math.random() * Math.PI * 2;
    anim.dq = diceQ(e.d, yaw);
    anim.spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    anim.spinAngle = 14 + Math.random() * 6;
    const tray = new THREE.Vector3(5.9 * S + 60, 0, 3 * S);
    anim.diceFrom = tray.clone().add(new THREE.Vector3(-150, 170, -40));
    anim.diceTo = tray.clone().add(new THREE.Vector3((Math.random() - 0.5) * 50, 24, (Math.random() - 0.5) * 50));
    sfx("dice");
    const p = latest && latest.players.find((q) => q.id === e.id);
    const who = p ? (e.id === myId ? "You" : p.n) : "";
    const forWho = e.mover !== e.id && latest ? latest.players.find((q) => q.id === mover) : null;
    showDiceNum(e.d, who + (forWho ? ` for ${forWho.n}` : ""));
  }

  function pieceAt(e, t) {
    // position of the moving piece `t` ms after the roll
    const D = SNL.DICE_MS, H = SNL.HOP_MS, steps = e.to - e.from;
    if (t < D || e.over || e.lost) return { pos: restPos(e.mover, e.from), state: "wait" };
    const ht = t - D;
    if (ht < steps * H) {
      const i = Math.floor(ht / H), u = (ht - i * H) / H;
      const a = restPos(e.mover, e.from + i), b = restPos(e.mover, e.from + i + 1);
      const p = a.clone().lerp(b, ease(u)); p.y += Math.sin(Math.PI * u) * 30;
      return { pos: p, state: "hop", step: i, face: Math.atan2(b.z - a.z, b.x - a.x) };
    }
    const st = ht - steps * H;
    if (e.via && st < SNL.SLIDE_MS) {
      const u = st / SNL.SLIDE_MS;
      if (e.via === "ladder") {
        const k = ease(u), p = ladderPoint(e.to, e.end, k, 0); p.y += 2 + Math.abs(Math.sin(u * Math.PI * 9)) * 5;
        const q = ladderPoint(e.to, e.end, Math.min(1, k + 0.02), 0);
        return { pos: p, state: "ladder", face: Math.atan2(q.z - p.z, q.x - p.x), u };
      }
      const sn = snakes.find((s) => s.from === e.to);
      if (sn) {
        // swallowed at the head for a moment, then slides down the body
        if (u < 0.18) return { pos: sn.curve.getPointAt(0).clone().setY(BH + 10), state: "gulp", u: u / 0.18, snake: sn };
        const k = Math.pow((u - 0.18) / 0.82, 1.5), p = sn.curve.getPointAt(Math.min(1, k)).clone(); p.y += 6;
        const tg = sn.curve.getTangentAt(Math.min(1, k));
        return { pos: p, state: "slide", face: Math.atan2(tg.z, tg.x), snake: sn, u: k };
      }
    }
    return { pos: restPos(e.mover, e.end), state: "done" };
  }

  function updateAnim(now) {
    if (!anim && queue.length) startAnim(queue.shift());
    if (!anim) return;
    const t = now - anim.t0;
    // dice: thrown in an arc, bounces, settles on the result
    if (t < SNL.DICE_MS) {
      const u = clamp01(t / (SNL.DICE_MS * 0.75));
      const p = anim.diceFrom.clone().lerp(anim.diceTo, ease(u));
      p.y = anim.diceTo.y + Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - u) * 150;
      dice.position.copy(p);
      const left = (1 - ease(u)) * anim.spinAngle;
      dice.quaternion.copy(anim.dq).premultiply(new THREE.Quaternion().setFromAxisAngle(anim.spin, left));
      if (u >= 1 && !anim.dice) { anim.dice = true; sfx("hop"); }
    } else { dice.position.copy(anim.diceTo); dice.quaternion.copy(anim.dq); }
    const o = pieces.get(anim.mover);
    const r = pieceAt(anim, t);
    if (o) {
      o.root.position.copy(r.pos);
      if (r.face != null) o.yaw = -r.face;
      o.fig.rotation.y += ((o.yaw) - o.fig.rotation.y) * 0.3;
      o.fig.scale.setScalar(r.state === "gulp" ? 0.62 * (1 - 0.55 * r.u) : r.state === "slide" ? 0.4 + 0.22 * r.u : 0.62);
      o.fig.rotation.z = r.state === "slide" ? -0.5 : 0;
      if (r.state === "hop" && r.step !== anim.hopped) { anim.hopped = r.step; sfx("hop"); }
      if ((r.state === "ladder" || r.state === "gulp") && !anim.slid) {
        anim.slid = true;
        sfx(anim.via === "ladder" ? "ladder" : "snake");
        const p = latest && latest.players.find((q) => q.id === anim.mover);
        const nm = anim.mover === myId ? "You" : p ? p.n : "";
        if (anim.via === "ladder") floatMsg(`🪜 ${nm} climbed ${anim.to} → ${anim.end}!`, "good");
        else floatMsg(`🐍 Ayyo! ${nm} slid ${anim.to} → ${anim.end}`, "bad");
      }
    }
    if (r.state === "gulp" && r.snake) r.snake.jaw.rotation.z = -0.6 * Math.sin(Math.PI * r.u);
    if (t >= anim.dur - SNL.PAUSE_MS * 0.5) {
      if (o) { o.fig.scale.setScalar(0.62); o.fig.rotation.z = 0; }
      if (anim.over) floatMsg(`Needs exactly ${100 - anim.from} to reach 100`, "");
      if (anim.lost) floatMsg("Three 6s in a row! Turn lost 😅", "bad");
      if (anim.bonus) floatMsg(`🍈 Chakka square! +${anim.bonus} coins`, "good");
      anim = null;
    }
  }

  // ---------------- HUD ----------------
  let msgT = 0;
  function floatMsg(text, cls) {
    const m = $("#snMsg"); m.textContent = text; m.className = "sn-msg show " + (cls || "");
    clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 2200);
  }
  function showDiceNum(d, who) {
    const el = $("#snDice"); el.innerHTML = `<b>${d}</b><small>${esc(who)}</small>`;
    el.classList.remove("show"); void el.offsetWidth;
    setTimeout(() => el.classList.add("show"), SNL.DICE_MS * 0.7);
    diceShow = performance.now();
  }

  let hudKey = "";
  function updateHud(s) {
    const turnP = s.players.find((p) => p.id === s.turn);
    const mine = s.turn === myId && s.phase === "playing";
    const canRoll = mine && s.animLeft <= 0 && !anim && !queue.length;
    const btn = $("#snRoll");
    btn.disabled = !canRoll;
    btn.classList.toggle("ready", canRoll);
    // whose turn
    let turnTxt;
    if (s.phase === "waiting") turnTxt = s.players.length < 2 ? "Waiting for one more player…" : `Game starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "results") turnTxt = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    else if (turnP) {
      const helping = turnP.dn ? s.players.find((q) => q.tm === turnP.tm && !q.dn) : null;
      turnTxt = (turnP.id === myId ? "Your turn!" : `${turnP.n}'s turn`) + (helping ? ` (rolling for ${helping.id === myId ? "you" : helping.n})` : "");
    } else turnTxt = "…";
    $("#snTurn").innerHTML = `<i style="background:${turnP ? turnP.c : "#999"}"></i>${esc(turnTxt)}`;
    $("#snTurnBar").style.width = s.phase === "playing" && s.animLeft <= 0 ? `${(s.turnLeft / SNL.TURN_MS) * 100}%` : "0%";
    $("#snTurnWrap").classList.toggle("mine", mine);
    // players
    const order = s.order.map((id) => s.players.find((p) => p.id === id)).filter(Boolean);
    for (const p of s.players) if (!order.includes(p)) order.push(p);
    const key = order.map((p) => `${p.id}${p.pos}${p.dn}${p.pl}${p.co}${p.id === s.turn}`).join("|") + s.phase;
    if (key !== hudKey) {
      hudKey = key;
      $("#snPlayers").innerHTML = order.map((p) => `<li class="${p.id === s.turn ? "turn" : ""} ${p.id === myId ? "me" : ""}">
        <i style="background:${p.c}"></i>
        <span class="nm">${p.tm ? TEAM_EM[p.tm] + " " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${esc(p.d)}</small></span>
        <span class="ps">${p.dn ? ["🥇", "🥈", "🥉"][p.pl - 1] || "🏁" : p.pos || "–"}</span></li>`).join("");
      if (s.teams) {
        const t = (tm) => { const l = s.players.filter((p) => p.tm === tm); return `${TEAM_EM[tm]} ${l.filter((p) => p.dn).length}/${l.length} home`; };
        $("#snTeams").textContent = `${t("T")} · ${t("M")}`;
      }
      $("#snTeams").classList.toggle("hidden", !s.teams);
    }
    // results
    const res = $("#snResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results;
        const me = r.players.find((p) => p.id === myId);
        $("#snResTitle").textContent = r.winnerTeam ? `${TEAM_EM[r.winnerTeam]} ${TEAM_NAME[r.winnerTeam]} wins!` : r.players[0] ? `${r.players[0].id === myId ? "You win" : r.players[0].name + " wins"}! 🏆` : "Game over";
        $("#snResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][p.place - 1] || p.place}</span><i style="background:${p.color}"></i><b>${p.team ? TEAM_EM[p.team] + " " : ""}${esc(p.name)}</b><small>${p.pos === 100 ? "Reached 100" : "Stopped at " + p.pos} · 🪜${p.ladders} 🐍${p.snakes}</small><em>+${p.coins} 🪙</em></li>`).join("");
        $("#snResMe").textContent = me ? `You earned ${me.coins} coins` : "";
        res.classList.remove("hidden");
        sfx(me && (me.place === 1 || (r.winnerTeam && me.team === r.winnerTeam)) ? "ladder" : "kill");
      }
      $("#snResNext").textContent = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
    if (s.turn !== lastTurn) {
      lastTurn = s.turn;
      if (s.turn === myId && s.phase === "playing") { sfx("coin"); if (navigator.vibrate) navigator.vibrate(30); }
    }
  }

  function handleEvents(s) {
    for (const e of s.events) {
      if (e.type === "roll") queue.push(e);
      else if (e.type === "home") {
        const nm = e.id === myId ? "You" : e.name;
        setTimeout(() => { announce(`🏆 ${esc(nm)} reached 100!`, `${["1st", "2nd", "3rd"][e.place - 1] || e.place + "th"} place · +${e.coins} coins`); sfx("kill"); }, Math.max(0, e.at - s.t));
      } else if (e.type === "game_start") { announce("🐍 Paambum Koniyum 🪜", "Roll a 6 to roll again. Land exactly on 100 to win"); hudKey = ""; for (const o of pieces.values()) o.tile = 0; }
      else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
      else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
    }
  }

  // ---------------- public ----------------
  function roll() {
    if (!latest || latest.turn !== myId || latest.phase !== "playing" || anim || queue.length || latest.animLeft > 0) return;
    socket.emit("input", { roll: 1 });
    $("#snRoll").disabled = true; $("#snRoll").classList.remove("ready");
  }
  $("#snRoll").addEventListener("click", roll);

  return {
    start(res) {
      if (!built) build();
      myId = res.id; teams = !!res.teams; latest = null; anim = null; queue.length = 0; hudKey = ""; lastTurn = null;
      for (const o of pieces.values()) scene.remove(o.root);
      pieces.clear();
      $("#snUi").classList.remove("hidden");
      $("#snResults").classList.add("hidden");
      renderer.shadowMap.enabled = !isTouch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
      void teams;
    },
    stop() {
      $("#snUi").classList.add("hidden");
      $("#snResults").classList.add("hidden");
      for (const o of pieces.values()) scene.remove(o.root);
      pieces.clear(); anim = null; queue.length = 0; latest = null;
    },
    snap(s) {
      const first = !latest;
      latest = s;
      if (first) s.events = s.events.filter((e) => e.type !== "roll");
      handleEvents(s);
      const live = new Set();
      for (const p of s.players) { ensurePiece(p); live.add(p.id); }
      for (const [id, o] of pieces) if (!live.has(id)) { scene.remove(o.root); pieces.delete(id); }
      updateHud(s);
    },
    roll,
    frame(dt) {
      if (!latest) { renderer.render(scene, camera); return; }
      const now = performance.now();
      updateAnim(now);
      // pieces not being animated stand on their square (smoothly, in case others joined the square)
      for (const p of latest.players) {
        const o = pieces.get(p.id);
        if (!o || (anim && anim.mover === p.id)) continue;
        const target = restPos(p.id, shownTile(p.id, p.pos));
        o.root.position.lerp(target, Math.min(1, dt * 8));
        // the player whose turn it is bounces a little and faces the camera
        const turn = latest.turn === p.id && latest.phase === "playing" && !anim;
        o.fig.position.y = turn ? Math.abs(Math.sin(now / 220)) * 6 : 0;
        o.yaw = turn ? -Math.PI / 2 : o.yaw;
        o.fig.rotation.y += (o.yaw - o.fig.rotation.y) * Math.min(1, dt * 6);
        o.ring.material.opacity = turn ? 0.55 + Math.sin(now / 160) * 0.35 : 0.8;
      }
      for (const sn of snakes) { sn.tongue.scale.x = 0.4 + Math.max(0, Math.sin(now / 140 + sn.phase)) * 0.8; }
      // camera: whole board, leaning toward whoever is moving
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      const fit = aspect < 1.5 ? 1.15 : 1;
      let focus = new THREE.Vector3(40, 0, -20), dist = 1.06;
      const mo = anim && pieces.get(anim.mover);
      if (mo && performance.now() - anim.t0 > SNL.DICE_MS * 0.6) { focus = focus.lerp(mo.root.position, 0.45); dist = 0.86; }
      else if (anim) { focus = focus.lerp(new THREE.Vector3(5.9 * S + 60, 0, 3 * S), 0.25); }
      camT.lerp(focus, Math.min(1, dt * 2.2));
      const want = camT.clone().add(new THREE.Vector3(0, 620 * dist * fit, 560 * dist * fit));
      camP.lerp(want, Math.min(1, dt * 2));
      camera.position.copy(camP); camera.lookAt(camT);
      renderer.render(scene, camera);
      void diceShow;
    },
  };
}
