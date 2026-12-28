/* Kochi Metro: the viaduct over the highway, ten elevated stations with stairs on one side and
   running escalators on the other, platforms with a curved roof, screens and waiting people.
   Local frame of a station: x along the line, z across (z = -v of shared/map.js). 32 units = 1 m. */
import * as THREE from "three";
import { kit } from "./train3d.js";
import { crowd } from "./crowd3d.js";
import { lam, tex, canvas } from "./station3d.js";

const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const ML = "'Baloo Chettan 2','Noto Sans Malayalam',sans-serif", EN = "Inter,'Baloo Chettan 2',sans-serif", TEAL = "#0f9c92";
export function buildMetro(map, ctx) {
  const { add, dyn, SK } = ctx, M = map.metro, H = M.H, conc = tex("#c9c6bd", "concrete", 110), parap = tex("#dcd9d0", "plaster", 120, { stain: 1 });
  const ground = (x, y) => SK.heightAt(map, x, y);
  // ---- the deck, in pieces that can be culled
  const strip = (list, i0, i1, m, cast) => { const pos = [], idx = [], W = list.length; for (let i = i0; i <= i1; i++) { const p = M.pts[i], a = M.pts[Math.max(0, i - 1)], b = M.pts[Math.min(M.pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; for (const [v, y] of list) pos.push(p[0] + nx * v, y, p[1] + ny * v); }
    for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < W - 1; k++) { const a = i * W + k, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const n = g.toNonIndexed(); n.computeVertexNormals(); n.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); const q = new THREE.Mesh(n, m); q.castShadow = !!cast && !isTouch; q.receiveShadow = true; q.userData.keep = true; dyn(q); };
  const top = H - 44, N = M.pts.length - 1;
  for (let i = 0; i < N; i += 28) { const j = Math.min(N, i + 28); strip([[104, H - 12], [97, H - 12], [97, top], [-97, top], [-97, H - 12], [-104, H - 12], [-104, top - 10], [-52, top - 24], [-36, top - 66], [36, top - 66], [52, top - 24], [104, top - 10], [104, H - 12]], i, j, parap, true);
    for (const t of [-45, 45]) for (const o of [-23, 23]) strip([[t + o + 2, top], [t + o + 2, top + 6], [t + o - 2, top + 6], [t + o - 2, top]], i, j, lam("#9aa3a8")); for (const t of [-45, 45]) strip([[t + 34, top], [t + 34, top + 3], [t - 34, top + 3], [t - 34, top]], i, j, conc); }
  const put = (m, x, y, z, r = 0) => { m.position.set(x, y, z); m.rotation.y = r; m.castShadow = !isTouch; m.receiveShadow = true; add(m); return m; };
  for (const r of map.rects) if (r.pillar === 1) { const x = r.x + 10, z = r.y + 10, g = ground(x, z); let h = 0; { let bd = 1e9; M.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; const q = M.pts[Math.min(N, i + 1)], o = M.pts[Math.max(0, i - 1)]; h = Math.atan2(q[1] - o[1], q[0] - o[0]); } }); } put(new THREE.Mesh(new THREE.CylinderGeometry(13, 14, top - 92 - g, 16), conc), x, g + (top - 92 - g) / 2, z); const cap = new THREE.CylinderGeometry(44, 13, 30, 4, 1); cap.rotateY(Math.PI / 4); cap.scale(0.5, 1, 1.15); put(new THREE.Mesh(cap, conc), x, top - 80, z, -h); put(new THREE.Mesh(new THREE.CylinderGeometry(14.5, 14.5, 36, 16), lam("#e8c21c")), x, g + 18, z); }
  // ---- stations
  const live = [];
  for (const S of M.stations) {
    const g0 = ground(S.x, S.y), G = new THREE.Group(), D = new THREE.Group(); for (const q of [G, D]) { q.position.set(S.x, g0, S.y); q.rotation.y = -S.h; }
    const B = (w, h, d, m, x, y, z, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === "string" ? lam(m) : m); q.position.set(x, y, z); q.rotation.z = rz; q.castShadow = !isTouch; q.receiveShadow = true; G.add(q); return q; };
    const k = kit(), white = tex("#eef0ee", "plaster", 120), floor = tex("#c4c0b6", "stone", 100), teal = lam(TEAL), st = lam("#9fabb1"), T = SK.RAMP;
    const plate = (t, w, h, x, y, z, ry, two) => { const m = new THREE.MeshLambertMaterial({ map: t }); m.userData.surf = 1; for (const e of two ? [0, Math.PI] : [0]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x + Math.sin(ry + e) * 0.9, y, z + Math.cos(ry + e) * 0.9); q.rotation.y = ry + e; D.add(q); } };
    const nm = canvas(1024, 192, (g) => { g.fillStyle = TEAL; g.fillRect(0, 0, 1024, 192); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `800 84px ${ML}`; g.fillText(S.ml, 512, 88, 980); g.font = `800 62px ${EN}`; g.fillText(S.name.toUpperCase(), 512, 164, 980); });
    for (const s of [-1, 1]) {
      B(740, 12, 76, floor, 0, H - 6, s * 127); B(740, 30, 6, conc, 0, H - 24, s * 90); B(740, 0.8, 7, "#f0c62a", 0, H + 0.4, s * 104);
      // back wall with an opening for the stairs
      for (const e of [-1, 1]) { B(292, 46, 5, white, e * 224, H + 23, s * 163.5); B(292, 5, 7, teal, e * 224, H + 48, s * 163.5); for (let q = 0; q < 5; q++) plateRect(k, e * 224 - 116 + q * 58, H + 24, s * 160.4); }
      for (const x of [-366, 366]) { B(4, 62, 76, st, x, H + 31, s * 127); }
      // curved roof on ribs, one over each platform
      for (let x = -350; x <= 350; x += 100) { B(7, 128, 7, "#e9ecec", x, H + 64, s * 158); for (let q = 0; q < 4; q++) { const a = q / 4, b = (q + 1) / 4, zf = (t) => s * (172 - 150 * t), yf = (t) => H + 126 + 40 * Math.sin(t * Math.PI * 0.62), dz = Math.abs(zf(b) - zf(a)), dy = yf(b) - yf(a), L = Math.hypot(dz, dy); const r = B(5, 5, L, "#e9ecec", x, (yf(a) + yf(b)) / 2, (zf(a) + zf(b)) / 2); r.rotation.x = s * Math.atan2(dy, dz); } }
      for (let q = 0; q < 6; q++) { const a = q / 6, b = (q + 1) / 6, zf = (t) => s * (186 - 166 * t), yf = (t) => H + 130 + 40 * Math.sin(t * Math.PI * 0.62), dz = Math.abs(zf(b) - zf(a)), dy = yf(b) - yf(a); const r = B(748, 2.6, Math.hypot(dz, dy) + 1.5, q % 6 === 5 ? teal : white, 0, (yf(a) + yf(b)) / 2, (zf(a) + zf(b)) / 2); r.rotation.x = s * Math.atan2(dy, dz); }
      // landing, stairs (−x side) and escalators (+x side)
      B(150, 10, 150, floor, 0, H - 5, s * 235); B(150, 40, 4, white, 0, H + 20, s * 313); for (const x of [-74, 74]) { B(9, H, 9, conc, x, H / 2, s * 310); B(4, 40, 100, white, x, H + 20, s * 212); } B(158, 4, 164, white, 0, H + 116, s * 236); for (const x of [-72, 72]) for (const q of [186, 311]) B(5, 116, 5, "#e9ecec", x, H + 58, s * q);
      const run = T.bot - T.top, an = Math.atan2(H, run), Ln = Math.hypot(H, run), mid = (T.bot + T.top) / 2, z = s * 286, NS = 34;
      for (let i = 0; i < NS; i++) B(run / NS + 0.8, H / NS + 1.5, 48, floor, -(T.top + run * (i + 0.5) / NS), H - H * (i + 0.5) / NS - 4, z);
      for (const e of [-1, 1]) { B(Ln, 26, 4, white, e * -1 > 0 ? 0 : 0, -500, 0); G.children.pop(); const sg = e; const q = B(Ln, 9, 50, conc, sg * mid, H / 2 - 13, z); q.rotation.z = -sg * an; for (const o of [-26, 26]) { const w = B(Ln, 30, 2.4, sg < 0 ? "#d9dedd" : "#7f8c92", sg * mid, H / 2 + 16, z + o); w.rotation.z = -sg * an; const hr = B(Ln, 3.4, 4.6, sg < 0 ? "#9fabb1" : "#15191b", sg * mid, H / 2 + 33, z + o); hr.rotation.z = -sg * an; }
        const rf = B(Ln + 24, 3, 66, sg < 0 ? white : teal, sg * mid, H / 2 + 112, z); rf.rotation.z = -sg * an; for (const t of [0.12, 0.45, 0.78]) for (const o of [-29, 29]) { const x = sg * (T.top + run * t), y = H * (1 - t); B(5, y + 108, 5, "#dfe3e3", x, (y + 108) / 2, z + o); } }
      // foot of the stairs: paving, gates, ticket kiosk with machines, a totem
      for (const e of [-1, 1]) { B(170, 9, 118, floor, e * 615, 0, s * 304); for (const o of [-26, -9, 9, 26]) { k.box(26, 30, 5, e * 596, 15, z + o, "#d7dcdd"); k.box(27, 3, 6, e * 596, 31, z + o, TEAL); } for (const o of [-17, 0, 17]) k.box(1.6, 18, 11, e * 596, 18, z + o, "#c23b2e"); B(54, 84, 54, white, e * 650, 42, s * 352); B(64, 6, 66, teal, e * 650, 87, s * 352); k.box(40, 30, 2, e * 650, 52, s * 324.4, "#20343a"); k.box(46, 4, 12, e * 650, 34, s * 322, "#cfd5d5"); k.box(16, 52, 10, e * 612, 26, s * 346, TEAL); k.box(12, 12, 1, e * 612, 40, s * 340.6, "#bfe9f2"); plate(canvas(384, 96, (g) => { g.fillStyle = TEAL; g.fillRect(0, 0, 384, 96); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `800 42px ${ML}`; g.fillText("ടിക്കറ്റ്", 192, 44); g.font = `800 34px ${EN}`; g.fillText("TICKETS", 192, 82); }), 52, 13, e * 650, 78, s * 324.4, s > 0 ? Math.PI : 0); k.box(8, 150, 30, e * 690, 75, s * 308, TEAL); plate(canvas(128, 320, (g) => { g.fillStyle = TEAL; g.fillRect(0, 0, 128, 320); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `800 110px ${EN}`; g.fillText("M", 64, 118); g.font = `700 26px ${ML}`; g.fillText("കൊച്ചി", 64, 180); g.fillText("മെട്രോ", 64, 214); }), 28, 70, e * 690 + 4.6, 112, s * 308, Math.PI / 2, 0); }
      for (const [x, ry] of [[-250, 0], [250, 0]]) plate(nm, 150, 28, x, H + 82, s * 157, s > 0 ? Math.PI : 0); plate(nm, 300, 56, -60, 168, s * 172, s > 0 ? 0 : Math.PI);
      for (const x of [-300, -190, 190, 300]) { k.box(56, 2.4, 13, x, H + 14, s * 152, "#cfd6d7"); k.box(56, 13, 2, x, H + 23, s * 158, "#cfd6d7"); for (const o of [-22, 22]) k.box(3, 13, 10, x + o, H + 7, s * 152, "#5b686d"); } for (let x = -330; x <= 330; x += 110) k.box(40, 2, 5, x, H + 150, s * 120, "#ffffff");
      // the concourse box under the tracks
      B(420, 6, 40, white, 0, 134, s * 150); B(420, 70, 4, tex("#3b5a62", "plaster", 200), 0, 172, s * 168); B(420, 12, 7, teal, 0, 212, s * 168); for (let x = -210; x <= 210; x += 42) B(3, 76, 6, "#e9ecec", x, 172, s * 169);
      for (const x of [-300, 0, 300]) { B(26, H - 40, 26, conc, x, (H - 40) / 2, s * 238); }
    }
    B(420, 6, 340, white, 0, 134, 0); for (const x of [-300, 0, 300]) B(30, 34, 502, conc, x, H - 62, 0); for (const x of [-210, 210]) B(4, 74, 338, tex("#3b5a62", "plaster", 200), x, 172, 0);
    G.add(k.mesh(false)); add(G);
    // moving steps of the escalators
    const NE = 44, geo = new THREE.BoxGeometry((T.bot - T.top) / NE + 0.4, 7, 46), im = new THREE.InstancedMesh(geo, lam("#4a5459"), NE * 2); im.frustumCulled = false; D.add(im);
    // screens with the next trains
    const scr = [1, -1].map((dir) => { const c = document.createElement("canvas"); c.width = 512; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); for (const x of [-120, 120]) { for (const e of [0, Math.PI]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(72, 18), m); q.position.set(x + (e ? -2 : 2), H + 108, -dir * 124); q.rotation.y = e ? -Math.PI / 2 : Math.PI / 2; D.add(q); } const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, 22, 76), lam("#15191c")); b.position.set(x, H + 108, -dir * 124); D.add(b); } return { dir, c, t }; });
    D.traverse((o) => { o.userData.keep = true; }); dyn(D);
    const rnd = (() => { let s = 13 + S.k * 91; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), P = []; for (const s of [-1, 1]) { for (const x of [-300, -190, 190, 300]) for (const o of [-16, 6, 18]) if (rnd() < (isTouch ? 0.2 : 0.42)) P.push({ x: x + o, y: H + 15.4, z: s * 151, a: s > 0 ? -Math.PI / 2 : Math.PI / 2, pose: "sit", seed: Math.floor(rnd() * 999) }); for (let i = 0; i < (isTouch ? 3 : 7); i++) P.push({ x: (rnd() < 0.5 ? -1 : 1) * (90 + rnd() * 250), y: H, z: s * (116 + rnd() * 22), a: (s > 0 ? -1 : 1) * Math.PI / 2 + (rnd() - 0.5), pose: ["idle", "phone", "talk"][Math.floor(rnd() * 3)], seed: Math.floor(rnd() * 999) }); }
    const pm = crowd(P, { shadow: true }); pm.position.copy(G.position); pm.rotation.copy(G.rotation); dyn(pm); live.push({ S, D, pm, im, NE, scr, at: 0 });
  }
  return live;
}
const plateRect = (k, x, y, z) => { k.box(34, 22, 1, x, y, z, ["#17a398", "#e0b52c", "#d1573a", "#4b7fb0", "#7ba23f"][Math.abs(Math.round(x / 58)) % 5]); };
const mx = new THREE.Matrix4();
export function tickMetro(list, map, SK, sec, me) {
  const M = map.metro, T = SK.RAMP;
  for (const L of list || []) {
    const d = Math.hypot(L.S.x - me.x, L.S.y - me.y); L.D.visible = d < (isTouch ? 2200 : 4500); if (L.pm.geometry.index) L.pm.visible = d < (isTouch ? 1200 : 2600); if (d > 1400) continue;
    const run = T.bot - T.top, f = (sec * 0.115 * 70 / run * 8.7) % (1 / L.NE) * L.NE; let i = 0; for (const s of [-1, 1]) for (let q = 0; q < L.NE; q++) { const t = (q + 1 - f) / L.NE; mx.makeTranslation(T.top + run * t, M.H * (1 - t) - 1.5, s * 286); L.im.setMatrixAt(i++, mx); } L.im.instanceMatrix.needsUpdate = true;
    if (sec - L.at < 1 && sec >= L.at) continue; L.at = sec; const last = M.stations.length - 1;
    for (const q of L.scr) { const g = q.c.getContext("2d"), end = L.S.k === (q.dir > 0 ? last : 0), to = M.stations[q.dir > 0 ? last : 0], e = SK.metroEta(M, L.S.k, q.dir, sec); g.fillStyle = "#07191a"; g.fillRect(0, 0, 512, 128); g.fillStyle = "#8fe5dc"; g.font = `700 26px ${EN}`; g.fillText("KOCHI METRO", 16, 34); g.fillStyle = "#fff"; g.font = `800 46px ${ML}`; g.fillText(end ? "അവസാന സ്റ്റേഷൻ" : to.ml, 16, 94, 330); g.textAlign = "right"; g.fillStyle = "#ffd34d"; g.font = `800 48px ${EN}`; if (!end) g.fillText(e <= 0 ? "NOW" : `${Math.floor(e / 60)}:${String(Math.floor(e % 60)).padStart(2, "0")}`, 496, 94); g.textAlign = "left"; q.t.needsUpdate = true; }
  }
}
