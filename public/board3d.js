// Shared pieces for the board games (Paambum Koniyum, Ludo): the nalukettu courtyard,
// the dice and its tray, text textures and name labels.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const lambert = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const clamp01 = (t) => Math.max(0, Math.min(1, t));

// sky, light, the red courtyard floor and grass around it
export function setupScene(scene, isTouch) {
  scene.background = new THREE.Color("#f3d3a2");
  scene.fog = new THREE.Fog("#f3d3a2", 1500, 3600);
  scene.add(new THREE.HemisphereLight("#fff3dc", "#6b5a3a", 1.25));
  const sun = new THREE.DirectionalLight("#ffe2b0", 2.1);
  sun.position.set(-420, 900, 520); sun.castShadow = !isTouch;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -560, right: 560, top: 560, bottom: -560, near: 100, far: 2200 });
  scene.add(sun);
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
}

export function tex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}


export function buildCourtyard(scene, lampPos) {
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
  lamp.position.copy(lampPos); lamp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(lamp);
  const glow = new THREE.PointLight("#ffb347", 1.6, 600, 1.5); glow.position.set(lamp.position.x, 140, lamp.position.z); scene.add(glow);
}

export function buildTray(scene, pos) {
  const g = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(78, 84, 8, 32), lambert("#6b4426")); tray.position.y = 4; tray.receiveShadow = true; g.add(tray);
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 2, 32), lambert("#2f6b3f")); felt.position.y = 8.6; felt.receiveShadow = true; g.add(felt);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(78, 4, 8, 40), lambert("#c9962b")); rim.rotation.x = Math.PI / 2; rim.position.y = 9; g.add(rim);
  g.position.copy(pos);
  scene.add(g);
}


// a dice with pips; faces are placed so the result number ends on top
const FACE = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] };
export function buildDice() {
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
export const diceQ = (n, yaw) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE[n])));


export function labelSprite(text, color) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  g.font = "800 34px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center"; g.lineJoin = "round";
  g.lineWidth = 7; g.strokeStyle = "rgba(0,0,0,0.65)"; g.strokeText(text, 128, 44); g.fillStyle = color; g.fillText(text, 128, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  sp.scale.set(84, 21, 1); sp.position.y = 74; sp.renderOrder = 5;
  return sp;
}

// dice throw: arcs onto the tray, bounces, and settles showing `n` on top
export function diceThrow(n, trayPos) {
  return {
    q: diceQ(n, Math.random() * Math.PI * 2),
    axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
    turns: 14 + Math.random() * 6,
    from: trayPos.clone().add(new THREE.Vector3(-150, 170, -40)),
    to: trayPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 50, 24, (Math.random() - 0.5) * 50)),
  };
}
// place the dice `t` ms into a throw that lasts `ms`; returns true once it has landed
export function diceAt(dice, th, t, ms) {
  const u = clamp01(t / (ms * 0.75));
  const p = th.from.clone().lerp(th.to, ease(u));
  p.y = th.to.y + Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - u) * 150;
  dice.position.copy(p);
  dice.quaternion.copy(th.q).premultiply(new THREE.Quaternion().setFromAxisAngle(th.axis, (1 - ease(u)) * th.turns));
  return u >= 1;
}
