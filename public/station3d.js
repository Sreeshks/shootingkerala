/* Railway stations at real size: a tall booking hall between two wings under tiled roofs, ticket
   windows, a gate with the ticket examiner, two long high-level platforms with steel roofs, a foot
   bridge you can climb, benches, tea stall, name boards, overhead wires and boards that show the
   next trains. The tracks run north–south through the middle; 32 units = 1 m. */
import * as THREE from "three";
import { surface } from "./surface3d.js";
import { kit } from "./train3d.js";
import { crowd } from "./crowd3d.js";
import { attachHuman, humanStep } from "./human3d.js";

const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const mats = new Map(), keep = (m) => { m.userData.shared = true; return m; };
export const lam = (c) => { if (!mats.has(c)) mats.set(c, keep(new THREE.MeshLambertMaterial({ color: c }))); return mats.get(c); };
export const tex = (c, name, size = 120, o = {}) => { const k = c + name + size; if (!mats.has(k)) mats.set(k, keep(surface(new THREE.MeshLambertMaterial({ color: c }), name, { size, k: 0.5, n: 0.5, ...o }))); return mats.get(k); };
export function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const ML = "'Baloo Chettan 2','Noto Sans Malayalam',sans-serif", EN = "Inter,'Baloo Chettan 2',sans-serif";
const HI = { Kasaragod: "कासरगोड", Kannur: "कण्णूर", Kozhikode: "कोष़िक्कोड", Shoranur: "षोरनूर", Thrissur: "तृश्शूर", Ernakulam: "एरणाकुलम", Kottayam: "कोट्टयम", Kollam: "कोल्लम", TVM: "तिरुवनन्तपुरम" };
const nameBoard = (st) => canvas(1024, 320, (g) => { g.fillStyle = "#f6c81f"; g.fillRect(0, 0, 1024, 320); g.strokeStyle = "#151515"; g.lineWidth = 10; g.strokeRect(12, 12, 1000, 296); g.fillStyle = "#151515"; g.textAlign = "center"; const w = 940; g.font = `800 104px ${ML}`; g.fillText(st.ml, 512, 112, w); g.font = `700 74px ${ML}`; g.fillText(HI[st.name.split(" ")[0]] || "", 512, 196, w); g.font = `800 78px ${EN}`; g.fillText(st.name.replace(/ Station$/, "").replace("TVM", "Thiruvananthapuram").toUpperCase(), 512, 284, w); });
const sign = (bg, fg, a, b) => canvas(768, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 768, 128); g.fillStyle = fg; g.textAlign = "center"; g.font = `800 50px ${ML}`; g.fillText(a, 384, 56, 740); g.font = `700 38px ${EN}`; g.fillText(b, 384, 108, 740); });

export function buildStation(st, k, ctx) {
  const { add, dyn, SK } = ctx, R = SK.RAIL, gy = ctx.gy, G = new THREE.Group(), D = new THREE.Group(), PH = R.PH, big = st.big; G.position.set(st.x, gy, st.y); D.position.copy(G.position);
  const at = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); if (ry) m.rotation.y = ry; return m; };
  const B = (w, h, d, m, x, y, z, sh = true) => { const q = at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === "string" ? lam(m) : m), x, y, z); q.castShadow = sh && !isTouch; q.receiveShadow = true; G.add(q); return q; };
  const wall = tex(big ? "#efe3c8" : "#f3ead6", "plaster", 130, { stain: 1 }), trim = tex("#8c3626", "plaster", 90), pave = tex("#b9b1a2", "concrete", 90), tile = tex("#cfc7b6", "stone", 110), steel = lam("#5c6a74"), dark = lam("#23282c"), sheet = tex("#7f95a3", "concrete", 60, { k: 0.3 }), wood = tex("#6a4526", "wood", 60);
  const k2 = kit(), plate = (t, w, h, x, y, z, ry, two = 0) => { const m = new THREE.MeshLambertMaterial({ map: t }); m.userData.surf = 1; m.userData.shared = true; for (const e of two ? [0, Math.PI] : [0]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); at(q, x + Math.sin(ry + e) * 0.9, y, z + Math.cos(ry + e) * 0.9, ry + e); q.userData.keep = true; D.add(q); } };
  // ---- platforms
  const wedge = (x0, x1, z0, z1, m) => { const g = new THREE.BufferGeometry(), y = PH, p = [x0, y, z0, x1, y, z0, x0, 0.4, z1, x1, y, z0, x1, 0.4, z1, x0, 0.4, z1], q = [x0, 0, z0, x0, y, z0, x0, 0.4, z1, x1, 0, z0, x1, 0.4, z1, x1, y, z0]; const all = p.concat(q); g.setAttribute("position", new THREE.Float32BufferAttribute(z1 > z0 ? all : all.map((_, i) => all[Math.floor(i / 9) * 9 + (2 - Math.floor((i % 9) / 3)) * 3 + i % 3]), 3)); g.computeVertexNormals(); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(24), 2)); const w = new THREE.Mesh(g, m); w.receiveShadow = true; G.add(w); const w2 = w.clone(); void w2; };
  for (const s of [-1, 1]) {
    const a = Math.min(s * R.P1, s * R.P2), b = Math.max(s * R.P1, s * R.P2), cx = (a + b) / 2; B(170, PH, 1340, tile, cx, PH / 2, 0, false); B(12, PH + 0.5, 1340, "#e9e6dc", s * (R.P1 + 6), PH / 2, 0, false); B(9, PH + 0.7, 1340, "#f0b51f", s * (R.P1 + 26), PH / 2, 0, false);
    for (const e of [-1, 1]) wedge(a, b, e * 670, e * 760, tile);
    // roofs on steel frames
    for (const [z0, z1] of [[-80, 660], [-700, -500]]) { const L = z1 - z0, c = (z0 + z1) / 2, n = Math.round(L / 105); for (let i = 0; i <= n; i++) { const z = z0 + 12 + (L - 24) * i / n; if (s > 0 && Math.abs(z) < 150 && z > -152) { void 0; } B(7, 150, 7, steel, s * 168, PH + 75, z); for (const e of [-1, 1]) { const r = B(92, 5, 5, steel, s * 168 + e * 42, PH + 150 + 6, z); r.rotation.z = e * 0.13; } } for (const e of [-1, 1]) { const r = B(104, 3, L + 40, sheet, s * 168 + e * 50, PH + 162, c); r.rotation.z = e * 0.13; } B(12, 4, L + 40, steel, s * 168, PH + 153, c, false); }
    // name boards on two posts, facing along and across
    const nb = nameBoard(st); for (const z of [-610, 300]) { for (const e of [-34, 34]) B(5, 92, 5, dark, s * 236, PH + 46, z + e); plate(nb, 128, 40, s * 236, PH + 84, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1); B(3, 44, 132, "#151515", s * 236, PH + 84, z); }
    for (const z of [-715, 715]) { B(5, 80, 5, dark, s * 150, 60, z); B(5, 80, 5, dark, s * 230, 60, z); plate(nb, 150, 47, s * 190, 116, z, 0, 1); }
    // benches, bins, lamps, water
    for (let z = 40; z <= 640; z += 100) { if (s > 0 && z < 160) continue; k2.box(13, 2.4, 60, s * 222, PH + 14, z, "#7b8a92"); k2.box(2.4, 15, 60, s * 229, PH + 23, z, "#7b8a92", 0, s * -0.12); for (const e of [-24, 24]) k2.box(11, 13, 3, s * 223, PH + 7, z + e, "#3b4348"); }
    for (const z of [180, 420, 640, -540]) k2.cyl(6, 24, s * 150, PH + 12, z, ["#1f7a45", "#2a5f9a"][z % 40 ? 0 : 1], "y", 12);
    for (let z = -640; z <= 640; z += 160) k2.box(26, 3, 5, s * 142, PH + 150, z, "#fdfcf2");
  }
  // ---- foot bridge: stairs on both platforms, a roofed deck over the tracks
  { const N = 22, z0 = -140, z1 = -414, H = R.DECK - PH; for (const s of [-1, 1]) { for (let i = 0; i < N; i++) B(56, H / N + 1, (z0 - z1) / N + 0.6, tile, s * 230, PH + H * (i + 0.5) / N, z0 + (z1 - z0) * (i + 0.5) / N, false); const L = Math.hypot(H, z0 - z1), an = Math.atan2(H, z0 - z1); const un = B(56, 7, L, "#8d8a83", s * 230, PH + H / 2 - 9, (z0 + z1) / 2); un.rotation.x = an; for (const e of [-1, 1]) { for (const y of [14, 30]) { const r = B(2.6, 2.6, L, steel, s * 230 + e * 28, PH + H / 2 + y + 4, (z0 + z1) / 2, false); r.rotation.x = an; } for (let i = 0; i <= 6; i++) B(2.4, 32, 2.4, steel, s * 230 + e * 28, PH + H * i / 6 + 16, z0 + (z1 - z0) * i / 6, false); } for (const [x, z] of [[205, -424], [255, -424], [205, -474], [255, -474]]) B(9, R.DECK, 9, "#8d8a83", s * x, R.DECK / 2, z); }
    B(524, 8, 68, tile, 0, R.DECK - 4, -447); for (const z of [-480, -413.5]) { const w = z < -450 ? 524 : 404; for (const y of [12, 24, 36]) B(w, 2.4, 2.4, steel, 0, R.DECK + y, z, false); for (let x = -w / 2; x <= w / 2; x += w / 12) B(2.6, 38, 2.6, steel, x, R.DECK + 19, z, false); } for (const x of [-260, 260]) B(2.4, 36, 68, sheet, x, R.DECK + 18, -447); for (let x = -250; x <= 250; x += 100) for (const z of [-480, -414]) B(4, 78, 4, steel, x, R.DECK + 39, z, false); const r = B(560, 3, 90, trim, 0, R.DECK + 80, -447); r.castShadow = true; }
  // ---- the building
  const WH = big ? 330 : 280, HH = big ? 440 : 360, win = (x, y, z, ry, w = 22, h = 44) => { const c = Math.cos(ry), s = Math.sin(ry); k2.box(w + 8, h + 8, 3, x, y, z, "#f7f3e8", ry); k2.box(w, h, 4, x + s * 0.8, y, z + c * 0.8, "#24343d", ry); k2.box(1.6, h, 5, x + s, y, z + c, "#e9e4d6", ry); k2.box(w, 1.6, 5, x + s, y + h * 0.1, z + c, "#e9e4d6", ry); k2.box(w + 14, 4, 9, x + s * 3, y + h / 2 + 7, z + c * 3, "#8c3626", ry); };
  const hip = (w, d, h, x, y, z) => { const a = w / 2 + 16, b = d / 2 + 16, r = Math.max(0, b - a), P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [0, h, -r], [0, h, r]], F = [[0, 4, 1], [2, 5, 3], [1, 4, 5], [1, 5, 2], [3, 5, 4], [3, 4, 0]], pos = []; for (const f of F) for (const i of f) pos.push(...P[i]); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); const m = at(new THREE.Mesh(g, ctx.tileMat), x, y, z); m.castShadow = !isTouch; G.add(m); B(a * 2, 5, b * 2, trim, x, y - 1, z); };
  for (const s of [-1, 1]) {
    const z = s * 311; B(250, WH, 318, wall, 415, WH / 2, z); B(256, 22, 324, trim, 415, 11, z, false); B(256, 8, 324, trim, 415, WH * 0.5, z, false); hip(250, 318, 92, 415, WH, z);
    for (let q = -2; q <= 2; q++) for (const y of [WH * 0.27, WH * 0.76]) { win(541, y, z + q * 58, Math.PI / 2); win(289, y, z + q * 58, -Math.PI / 2); }
    for (let q = -1; q <= 1; q++) for (const y of [WH * 0.27, WH * 0.76]) win(415 + q * 70, y, s * 471, s > 0 ? 0 : Math.PI);
    // verandah on the road side
    for (let q = 0; q < 6; q++) { const pz = s * (170 + q * 58); B(12, 116, 12, wall, 586, 58 + 6, pz); B(16, 10, 16, trim, 586, 10, pz, false); } const v = B(74, 4, 330, ctx.tileMat, 572, 132, z); v.rotation.z = -0.32; B(60, 8, 320, pave, 568, 4, z, false);
    // towers beside the entrance
    if (big) { B(56, HH + 90, 56, wall, 566, (HH + 90) / 2, s * 178); B(62, 10, 62, trim, 566, HH, s * 178, false); hip(40, 40, 70, 566, HH + 90, s * 178); for (const y of [90, 170, 250, 330]) win(595, y, s * 178, Math.PI / 2, 14, 40); const ck = canvas(128, 128, (g) => { g.fillStyle = "#fbfaf4"; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.lineWidth = 6; g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(94, 76); g.stroke(); }); plate(ck, 40, 40, 595.5, HH + 48, s * 178, Math.PI / 2); }
    B(270, HH, 10, wall, 425, HH / 2, s * 153); B(270, 60, 1.4, tex("#7b9a8b", "stone", 60), 425, PH + 30, s * 147, false);
  }
  // hall: floor, steps, ceiling, arches at both ends
  B(284, PH, 304, tile, 418, PH / 2, 0, false); { const n = 5; for (let i = 0; i < n; i++) B(16, PH * (n - i) / n, 300, pave, 568 + i * 16, PH * (n - i) / n / 2, 0, false); }
  B(272, 6, 304, "#efe9da", 424, HH - 20, 0); hip(280, 320, 110, 424, HH, 0); for (const x of [294, 556]) { B(12, HH - 250, 300, wall, x, 250 + (HH - 250) / 2, 0); for (const z of [-50, 50]) { B(16, 260, 16, wall, x, 130, z); B(22, 12, 22, trim, x, PH + 6, z, false); B(24, 10, 24, trim, x, 246, z, false); } }
  for (let q = -1; q <= 1; q++) { k2.cyl(1, 90, 440, HH - 68, q * 84, "#33383c", "y", 5); for (const a of [0, 2.09, 4.19]) k2.box(44, 1, 9, 440 + Math.cos(a) * 24, HH - 114, q * 84 + Math.sin(a) * 24, "#5a4634", -a); k2.box(60, 2.4, 6, 380, HH - 40, q * 84, "#ffffff"); }
  plate(canvas(1600, 260, (g) => { g.fillStyle = "#1c3f73"; g.fillRect(0, 0, 1600, 260); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `800 112px ${ML}`; g.fillText(st.ml + (/Jn$/.test(st.name) ? " ജംഗ്ഷൻ" : " റെയിൽവേ സ്റ്റേഷൻ"), 800, 118, 1540); g.font = `800 82px ${EN}`; g.fillText(st.name.replace(/ Station$/, "").replace("TVM", "Thiruvananthapuram").replace(/ Jn$/, " Junction").toUpperCase() + (/Jn$|Central$/.test(st.name) ? "" : " RAILWAY STATION"), 800, 222, 1540); }), 286, 46, 563.5, 284, 0, Math.PI / 2); B(3, 52, 294, "#d8a52b", 561.5, 284, 0, false);
  // ticket windows along the south wall of the hall
  B(180, 42, 16, wood, 455, PH + 21, 140); B(186, 4, 24, "#dcd6c8", 455, PH + 43, 138, false); for (let q = -2; q <= 2; q++) { k2.box(2, 40, 14, 455 + q * 42 - 21, PH + 65, 141, "#c8ccca"); k2.box(28, 28, 1, 455 + q * 40, PH + 70, 136, "#7fa3ad"); } plate(sign("#1c3f73", "#fff", "ടിക്കറ്റ് കൗണ്ടർ", "TICKET COUNTER"), 180, 30, 455, PH + 104, 136, Math.PI);
  // the gate: way in on the north side, way out past the examiner on the south
  for (const [a, b] of [[-150, -84], [-16, 16], [84, 150]]) { const w = b - a; for (const y of [10, 24, 36]) k2.box(3, 3, w, 330, PH + y, (a + b) / 2, "#c9ced1"); for (const e of [a, b]) k2.box(5, 42, 5, 330, PH + 21, e, "#8c3626"); } for (const z of [-50, 50]) k2.box(18, 34, 9, 330, PH + 17, z + 34, "#2a3338"), k2.box(18, 34, 9, 330, PH + 17, z - 34, "#2a3338");
  B(10, 40, 300, "#23282c", 330, PH + 150, 0); for (const z of [-146, 146]) B(8, 132, 8, dark, 330, PH + 66, z); for (const [z, t] of [[-50, sign("#176b3a", "#fff", "പ്രവേശനം · ടിക്കറ്റ് വേണം", "ENTRY · TICKET HOLDERS ONLY")], [50, sign("#a3221c", "#fff", "പുറത്തേക്ക് · ടിക്കറ്റ് കാണിക്കുക", "EXIT · SHOW YOUR TICKET")]]) plate(t, 92, 16, 330, PH + 118, z, Math.PI / 2, 1);
  // boards with the next trains
  const bc = document.createElement("canvas"); bc.width = 1024; bc.height = 256; const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const bm = new THREE.MeshBasicMaterial({ map: bt, toneMapped: false }); const scr = (w, h, x, y, z, ry) => { const q = at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), bm), x, y, z, ry); q.userData.keep = true; D.add(q); }; scr(150, 37.5, 335.6, PH + 150, 0, Math.PI / 2); scr(150, 37.5, 324.4, PH + 150, 0, -Math.PI / 2);
  for (const s of [-1, 1]) for (const z of [-20, 480]) { k2.box(96, 28, 4, s * 180, PH + 128, z, "#15191c"); scr(92, 23, s * 180, PH + 128, z + 2.6, 0); scr(92, 23, s * 180, PH + 128, z - 2.6, Math.PI); }
  // tea stall and book stall on platform one, a railway clock
  for (const [x, z, c, a, b, col] of [[244, 520, 1, "ചായ · വട · പഴംപൊരി", "TEA STALL", "#b3361f"], [-244, 200, -1, "ചായ · കാപ്പി", "REFRESHMENTS", "#1f6b4f"], [-244, 520, -1, "പുസ്തകശാല", "BOOK STALL", "#274b86"]]) { B(46, 80, 92, wall, x, PH + 40, z); B(8, 34, 84, wood, x - c * 26, PH + 17, z); B(16, 3, 90, "#d9d5c8", x - c * 28, PH + 35, z, false); k2.box(2, 34, 80, x - c * 23.4, PH + 56, z, "#2b2420"); for (let q = 0; q < 14; q++) k2.box(4, 7 + q % 3 * 2, 4.4, x - c * 27, PH + 40, z - 38 + q * 5.8, ["#c9302c", "#e0a82e", "#2e7d4f", "#efe6d0", "#3a5fa0"][q % 5]); plate(sign(col, "#fff", a, b), 92, 16, x - c * 25, PH + 88, z, -c * Math.PI / 2); B(70, 4, 104, trim, x - c * 8, PH + 98, z); }
  // ---- walls round the yard, overhead masts and wires, forecourt
  const W0 = big ? 520 : 276, fence = tex("#cdbfa4", "plaster", 110, { stain: 1 }); B(14, 60, 1520, fence, -W0 - 7, 30, 0); for (const e of [-1, 1]) { B(14, 60, 300, fence, 287, 30, e * 610); B(W0 - 90, 60, 14, fence, -(W0 + 104) / 2, 30, e * 753); B(172, 60, 14, fence, 194, 30, e * 753); }
  for (let z = -740; z <= 740; z += 185) { if (Math.abs(z + 447) < 50) continue; k2.cyl(3.4, 214, 0, 107, z, "#8b959b", "y", 8); k2.box(150, 3.4, 3.4, 0, 206, z, "#8b959b"); for (const s of [-1, 1]) { k2.cyl(1.6, 14, s * R.TR, 199, z, "#7a3a24", "y", 6); } } for (const s of [-1, 1]) k2.box(1, 1, 1800, s * R.TR, 186, 0, "#2d2a28");
  B(230, 2, 940, pave, 680, 1, 0, false); for (let q = -3; q <= 3; q++) { if (!q) continue; k2.cyl(2.2, 150, 780, 75, q * 130, "#66717a", "y", 7); k2.box(26, 3, 7, 770, 150, q * 130, "#fdfcf2"); }
  if (ctx.vehicle) for (let q = 0; q < (isTouch ? 3 : 5); q++) { const v = ctx.vehicle(q === 4 ? "car" : "auto", q); at(v, 690, 1, -300 + q * 74, Math.PI); dyn(at(v, st.x + 690, gy + 2, st.y - 330 + q * 74, Math.PI)); }
  if (big) { for (const o of [-23, 23]) k2.box(4, 6, 1500, -390 + o, 6, 0, "#aeb6ba"); for (let z = -740; z <= 740; z += 30) k2.box(80, 3, 10, -390, 3, z, "#57503f"); if (ctx.rake) { const g = ctx.rake(k); g.userData.cars.forEach((c) => { c.position.set(-390, 9, c.userData.off); c.rotation.y = Math.PI / 2; }); D.add(g); } }
  G.add(k2.mesh(false)); add(G); D.traverse((o) => { o.userData.keep = true; }); dyn(D);
  // ---- people: on benches, along the platforms, in the queue, and the examiner
  const rnd = (() => { let s = 91 + k * 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), P = [], n = isTouch ? 0.45 : 1;
  for (const s of [-1, 1]) { for (let z = 40; z <= 640; z += 100) for (const e of [-18, 2, 20]) { if ((s > 0 && z < 160) || rnd() > 0.5 * n + 0.08) continue; P.push({ x: s * 220, y: PH + 15.6, z: z + e, a: s > 0 ? Math.PI : 0, pose: "sit", seed: Math.floor(rnd() * 999) }); } for (let i = 0; i < 12 * n; i++) { const z = -640 + rnd() * 1270; P.push({ x: s * (150 + rnd() * 40), y: PH, z: s > 0 && Math.abs(z) < 120 ? z + 240 : z, a: (s > 0 ? Math.PI : 0) + (rnd() - 0.5) * 2, pose: ["idle", "phone", "talk", "idle"][Math.floor(rnd() * 4)], seed: Math.floor(rnd() * 999) }); } }
  for (let q = 0; q < 3; q++) P.push({ x: 415 + q * 3, y: PH, z: 112 - q * 24, a: Math.PI / 2, pose: q === 1 ? "phone" : "idle", seed: 40 + q + k * 7 }); for (let q = -1; q <= 1; q++) P.push({ x: 455 + q * 40, y: PH, z: 156, a: -Math.PI / 2, pose: "idle", seed: 60 + q * 7 + k });
  const pm = crowd(P, { shadow: true }); pm.position.copy(G.position); dyn(pm);
  const tte = new THREE.Group(); tte.scale.setScalar(SK.PEOPLE); at(tte, st.x + 300, gy + PH, st.y + 60, 0); attachHuman(tte, { model: "m_shirt", top: "#1d2027", bottom: "#14161a", seed: 3 + k }, { hi: false }); tte.userData.keep = true; dyn(tte);
  return { k, st, D, pm, tte, bc, bt, at: 0 };
}
// near stations: people and signs are drawn, the examiner moves, the boards count down
export function tickStations(list, map, SK, sec, me, dt) {
  for (const L of list || []) {
    const d = Math.hypot(L.st.x - me.x, L.st.y - me.y); L.D.visible = d < (isTouch ? 2600 : 5200); if (L.pm.geometry.index) L.pm.visible = d < (isTouch ? 1300 : 2600); L.tte.visible = d < 1300; if (d > 1500) continue;
    if (L.tte.visible) humanStep(L.tte, 0, false, false, dt, d < 420 ? "talk" : undefined);
    if (sec - L.at < 1 && sec >= L.at) continue; L.at = sec;
    const g = L.bc.getContext("2d"); g.fillStyle = "#0b0d0e"; g.fillRect(0, 0, 1024, 256); g.font = `700 34px ${EN}`; g.fillStyle = "#9fb3bd"; g.fillText("KERALA EXPRESS", 20, 42); g.textAlign = "right"; g.fillText(L.st.name.toUpperCase(), 1004, 42, 520); g.textAlign = "left"; const last = map.stations.length - 1;
    [[1, 1, map.stations[last]], [-1, 2, map.stations[0]]].forEach(([dir, pf, to], i) => { const y = 122 + i * 84, end = L.k === (dir > 0 ? last : 0), e = SK.railEta(map, L.k, dir, sec); g.font = `800 52px ${ML}`; g.fillStyle = "#ffb52e"; g.fillText(`${pf}`, 24, y); g.fillText(to.ml, 90, y, 480); g.textAlign = "right"; g.fillStyle = e <= 0 ? "#57e08a" : "#ffb52e"; g.fillText(end ? "—" : e <= 0 ? "ON PLATFORM" : `${Math.floor(e / 60)}:${String(Math.floor(e % 60)).padStart(2, "0")}`, 1000, y, 400); g.textAlign = "left"; }); L.bt.needsUpdate = true;
  }
}
