/* Festival costumes worn by the real people of human3d.js: pulikali (tiger mask, belly, tail),
   theyyam (tall crown, breast pieces, ring skirt) and kathakali (kireedam, white chutti, wide skirt).
   Pieces are built in metres around a standing body and hang on its bones. */
import * as THREE from "three";
const mats = new Map(), mat = (c, metal) => { const k = c + (metal ? "m" : ""); if (!mats.has(k)) { const m = metal ? new THREE.MeshStandardMaterial({ color: c, metalness: 0.75, roughness: 0.35, envMapIntensity: 1.5, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); m.userData.shared = true; mats.set(k, m); } return mats.get(k); };
const GOLD = () => mat("#d9a127", true), RED = () => mat("#b81d17"), tex = new Map();
function painted(id, w, h, draw) { if (tex.has(id)) return tex.get(id); const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, alphaTest: 0.4 }); m.userData.shared = true; tex.set(id, m); return m; }
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const lathe = (p, n = 22) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
// a round crown plate: rings of gold, mirror, red and green, like the real carved and gilded ones
const plate = () => painted("plate", 256, 256, (g) => { g.clearRect(0, 0, 256, 256); const R = [[126, "#d9a127"], [116, "#8f1210"], [104, "#e9bd4a"], [96, "#123f2c"], [84, "#e9bd4a"], [76, "#a81a16"], [50, "#e9bd4a"], [42, "#7a0f12"]]; for (const [r, c] of R) { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); } for (const [r, n, s, c] of [[121, 44, 3.4, "#fff3b0"], [110, 34, 4, "#fdfdf4"], [90, 26, 4.4, "#fdfdf4"], [63, 14, 7, "#f2cf5a"]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.fillStyle = c; g.beginPath(); g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, s, 0, 7); g.fill(); } });
const disc = (r, x, y) => { const o = mesh(new THREE.CircleGeometry(r, 40), plate(), x, y, 0); o.rotation.y = Math.PI / 2; return o; };
const frill = (id, cols) => painted(id, 256, 64, (g) => { for (let x = 0; x < 256; x += 4) { g.fillStyle = cols[(x / 4) % cols.length]; g.fillRect(x, 0, 4, 64); } });

const WEAR = {
  pulikali(P) {
    // the mask: a tiger face, ears, open mouth with fangs and a red tongue
    const face = painted("tigerface", 256, 256, (g) => { g.fillStyle = "#f0a020"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#fff6e0"; g.beginPath(); g.ellipse(128, 186, 62, 50, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 44, 96, 25, 20, 0, 0, 7); g.fill(); g.fillStyle = "#1b1410"; g.beginPath(); g.ellipse(128 + s * 42, 100, 13, 13, 0, 0, 7); g.fill(); g.fillStyle = "#ffe14a"; g.beginPath(); g.arc(128 + s * 42, 99, 7, 0, 7); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.arc(128 + s * 42, 99, 3.4, 0, 7); g.fill(); g.fillStyle = "#fff6e0"; } g.strokeStyle = "#1b1410"; g.lineCap = "round"; g.lineWidth = 9; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(128 + s * (118 - i * 3), 84 + i * 30); g.quadraticCurveTo(128 + s * 96, 88 + i * 30, 128 + s * (76 + i * 4), 100 + i * 28); g.stroke(); g.beginPath(); g.moveTo(128 + s * (10 + i * 10), 6 + i * 3); g.lineTo(128 + s * (7 + i * 7), 44 + i * 3); g.stroke(); } g.fillStyle = "#1b1410"; g.beginPath(); g.moveTo(108, 142); g.lineTo(148, 142); g.lineTo(128, 160); g.fill(); g.fillStyle = "#7a0f12"; g.beginPath(); g.ellipse(128, 198, 34, 25, 0, 0, 7); g.fill(); g.fillStyle = "#e23b3b"; g.beginPath(); g.ellipse(128, 211, 17, 15, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 28, 182); g.lineTo(128 + s * 14, 180); g.lineTo(128 + s * 21, 204); g.fill(); } });
    const hg = new THREE.SphereGeometry(0.175, 24, 18); { const p = hg.attributes.position, uv = hg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getZ(i) / 0.36, 0.5 + p.getY(i) / 0.36); }
    const front = mesh(hg, face, 0.035, 1.66, 0); front.scale.set(1, 1.05, 0.98); P(5, front); for (const z of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.05, 12, 8), mat("#f0a020"), 0.0, 1.825, z * 0.105); e.scale.set(0.5, 1, 1); P(5, e); const i = mesh(new THREE.SphereGeometry(0.03, 10, 6), mat("#fff6e0"), 0.02, 1.825, z * 0.105); i.scale.set(0.5, 1, 1); P(5, i); }
    // the famous belly with a face painted on it
    const bf = painted("belly", 256, 256, (g) => { g.fillStyle = "#ffd23c"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#1b1410"; g.lineWidth = 11; for (let r = 126; r > 74; r -= 24) { g.setLineDash([26, 14]); g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } g.setLineDash([]); g.fillStyle = "#d62e1f"; g.beginPath(); g.arc(128, 128, 58, 0, 7); g.fill(); g.fillStyle = "#fff"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 24, 112, 15, 12, 0, 0, 7); g.fill(); } g.fillStyle = "#111"; for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 24, 113, 6, 0, 7); g.fill(); } g.fillRect(96, 142, 64, 13); g.fillStyle = "#fff"; for (let i = 0; i < 6; i++) g.fillRect(99 + i * 10, 142, 7, 7); });
    const bg = new THREE.SphereGeometry(0.2, 22, 16); { const p = bg.attributes.position, uv = bg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getZ(i) / 0.42, 0.5 + p.getY(i) / 0.42); } const b = mesh(bg, bf, 0.085, 1.08, 0); b.scale.set(0.85, 0.95, 0.95); P(1, b);
    const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.1, 0.95, 0], [-0.28, 0.82, 0], [-0.42, 0.98, 0.03], [-0.44, 1.25, 0.05]].map((q) => new THREE.Vector3(...q))), 16, 0.026, 8); P(0, mesh(tail, mat("#f0a020"))); P(0, mesh(new THREE.SphereGeometry(0.042, 10, 8), mat("#1b1410"), -0.44, 1.28, 0.05));
    const bells = painted("bells", 128, 16, (g) => { g.fillStyle = "#7a4a12"; g.fillRect(0, 0, 128, 16); g.fillStyle = "#ffd75a"; for (let x = 4; x < 128; x += 8) { g.beginPath(); g.arc(x, 8, 3.4, 0, 7); g.fill(); } }); P(0, mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.06, 24, 1, true), bells, 0.01, 0.95, 0));
  },
  theyyam(P) {
    // the mudi: a tall leaf-shaped crown standing behind the head, red and silver, with a white fringe
    const mudi = painted("mudi", 256, 384, (g) => { g.clearRect(0, 0, 256, 384); const shape = (k) => { g.beginPath(); g.moveTo(128, 6 + (1 - k) * 170); g.bezierCurveTo(128 + 150 * k, 80 + (1 - k) * 100, 128 + 140 * k, 300, 128 + 50 * k, 376 - (1 - k) * 60); g.lineTo(128 - 50 * k, 376 - (1 - k) * 60); g.bezierCurveTo(128 - 140 * k, 300, 128 - 150 * k, 80 + (1 - k) * 100, 128, 6 + (1 - k) * 170); g.closePath(); g.fill(); }; for (const [k, c] of [[1, "#f6f0dc"], [0.94, "#c4161c"], [0.8, "#e9bd4a"], [0.76, "#8f0d14"], [0.56, "#f1e9d0"], [0.52, "#d62e1f"], [0.3, "#e9bd4a"], [0.24, "#111"]]) { g.fillStyle = c; shape(k); } g.fillStyle = "#fff3b0"; for (let i = 0; i < 22; i++) { const u = i / 21, y = 60 + u * 280, w = 104 * Math.sin(0.5 + u * 2.1); for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * w, y, 5, 0, 7); g.fill(); } } });
    const mg = new THREE.PlaneGeometry(0.72, 1.08, 6, 1); { const p = mg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.pow(p.getX(i) / 0.36, 2) * -0.05); } const m = mesh(mg, mudi, -0.12, 2.12, 0); m.rotation.y = Math.PI / 2; P(5, m);
    P(5, mesh(lathe([[0.125, 0], [0.15, 0.03], [0.13, 0.07], [0.14, 0.12], [0.1, 0.17]]), GOLD(), 0.0, 1.71, 0)); for (const z of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 18), GOLD(), 0.0, 1.62, z * 0.115); e.rotation.x = Math.PI / 2; P(5, e); }
    // silver under the eyes, breast plates and garland
    for (const z of [-1, 1]) { const c = mesh(new THREE.SphereGeometry(0.075, 14, 8, 0, 6.3, 0, 1.2), GOLD(), 0.115, 1.34, z * 0.085); c.rotation.z = -Math.PI / 2; P(3, c); }
    const gar = painted("garland", 128, 16, (g) => { for (let x = 0; x < 128; x += 8) { g.fillStyle = (x / 8) % 3 ? "#d62e1f" : "#fff6e0"; g.beginPath(); g.arc(x + 4, 8, 6, 0, 7); g.fill(); } }); const gm = mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 28), gar, 0.05, 1.33, 0); gm.rotation.y = Math.PI / 2; gm.rotation.x = 0.0; gm.scale.set(0.85, 1.15, 1); P(3, gm);
    // the ring skirt: a stiff wide drum of red cloth with silver bands over split coconut leaf
    const sk = painted("tskirt", 256, 128, (g) => { g.fillStyle = "#a8141a"; g.fillRect(0, 0, 256, 128); for (const [y, h, c] of [[0, 8, "#e9bd4a"], [26, 6, "#f6f0dc"], [36, 16, "#5a0a0e"], [58, 6, "#e9bd4a"], [92, 10, "#f6f0dc"], [108, 20, "#111"]]) { g.fillStyle = c; g.fillRect(0, y, 256, h); } g.fillStyle = "#e9bd4a"; for (let x = 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 92); g.lineTo(x + 8, 68); g.lineTo(x + 16, 92); g.fill(); } });
    sk.map.wrapS = THREE.RepeatWrapping; const sg = lathe([[0.17, 1.02], [0.36, 0.97], [0.43, 0.86], [0.42, 0.7]], 30); { const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3); } P(0, mesh(sg, sk));
    P(0, mesh(lathe([[0.2, 0.86], [0.36, 0.62], [0.4, 0.3]], 30), frill("leaf", ["#e8dca0", "#c9b765", "#efe6b8", "#a8964a"])));
    for (const [bn, z] of [[9, -1], [17, 1]]) P(bn, "wrist", z);
  },
  kathakali(P) {
    // kireedam: gilded cone with the great disc behind it
    P(5, disc(0.3, -0.09, 1.86)); P(5, mesh(lathe([[0.125, 0], [0.15, 0.025], [0.12, 0.06], [0.135, 0.1], [0.115, 0.14], [0.12, 0.19], [0.08, 0.24], [0.085, 0.28], [0.03, 0.34], [0.035, 0.37], [0, 0.41]]), GOLD(), 0.0, 1.7, 0)); P(5, mesh(new THREE.TorusGeometry(0.135, 0.012, 8, 26).rotateX(Math.PI / 2), RED(), 0, 1.745, 0));
    for (const z of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.035, 20), GOLD(), 0.0, 1.63, z * 0.13); e.rotation.x = Math.PI / 2; P(5, e); }
    // chutti: the white paper frame round the green face
    const cg = new THREE.RingGeometry(0.098, 0.15, 26, 1, Math.PI * 1.02, Math.PI * 0.96), ch = mesh(cg, mat("#fbf8ee"), 0.075, 1.625, 0); ch.rotation.y = Math.PI / 2; ch.scale.y = 1.05; P(5, ch);
    // long black hair, breast plates, white scarves with mirror ends
    const hair = mesh(new THREE.PlaneGeometry(0.34, 0.62), mat("#14100d"), -0.15, 1.38, 0); hair.rotation.y = Math.PI / 2; P(3, hair); P(3, disc(0.1, 0.16, 1.25)); for (const z of [-1, 1]) { const s = mesh(new THREE.BoxGeometry(0.02, 0.56, 0.05), mat("#f7f3e6"), 0.17, 1.13, z * 0.12); P(3, s); P(3, mesh(new THREE.SphereGeometry(0.038, 12, 8), RED(), 0.175, 0.85, z * 0.12)); }
    // the great bell-shaped skirt
    const sk = painted("kskirt", 256, 128, (g) => { g.fillStyle = "#f7f3e6"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#ddd5bf"; for (let x = 0; x < 256; x += 12) g.fillRect(x, 0, 2, 128); g.fillStyle = "#c21f1a"; g.fillRect(0, 84, 256, 9); g.fillRect(0, 112, 256, 16); g.fillStyle = "#e08a1e"; g.fillRect(0, 98, 256, 8); }); sk.map.wrapS = THREE.RepeatWrapping;
    const sg = lathe([[0.17, 1.03], [0.33, 0.99], [0.46, 0.88], [0.52, 0.72], [0.52, 0.56], [0.49, 0.46]], 32); { const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3); } P(0, mesh(sg, sk)); P(0, mesh(new THREE.CylinderGeometry(0.185, 0.19, 0.07, 24, 1, true), GOLD(), 0.01, 1.03, 0)); const ap = mesh(new THREE.PlaneGeometry(0.2, 0.46), painted("apron", 64, 128, (g) => { g.fillStyle = "#b81d17"; g.fillRect(0, 0, 64, 128); g.strokeStyle = "#e9bd4a"; g.lineWidth = 6; g.strokeRect(5, 5, 54, 118); g.fillStyle = "#e9bd4a"; for (let y = 22; y < 116; y += 20) { g.beginPath(); g.arc(32, y, 6, 0, 7); g.fill(); } }), 0.5, 0.78, 0); ap.rotation.y = Math.PI / 2; P(0, ap);
    for (const [bn, z] of [[9, -1], [17, 1]]) P(bn, "wrist", z);
  },
};
// put a costume on: H is a Human whose files have arrived
export function wear(H, id) {
  const make = WEAR[id]; if (!make) return; const m = H.m, by = new Map(), v = new THREE.Vector3();
  const put = (bone, o, z) => {
    let g = by.get(bone); if (!g) { g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(m.inv[bone]); H.bones[bone].add(g); by.set(bone, g); }
    if (o === "wrist") { v.setFromMatrixPosition(m.rest[bone]); const c = new THREE.Vector3().setFromMatrixPosition(m.rest[bone - 1]), w = mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.09, 16, 1, true), GOLD()); w.position.copy(v).lerp(c, 0.16); w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.sub(v).normalize()); o = w; void z; }
    g.add(o);
  };
  make(put); H.root.traverse((o) => { o.userData.keep = true; });
}
