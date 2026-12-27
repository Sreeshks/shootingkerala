/* Big Kerala railway stations: two long platforms either side of the track with tin shelters on
   pillars, a two-storey station building with a red tiled roof and arched windows, the yellow
   name boards in Malayalam, English and Hindi, benches, a foot over-bridge, a clock and lamps. */
import * as THREE from "three";

const mats = new Map();
const lam = (c) => { if (!mats.has(c)) { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.shared = true; mats.set(c, m); } return mats.get(c); };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const SH = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

function boardTex(name, ml) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#f2c12e"; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#1b1b1b"; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120);
  g.fillStyle = "#1b1b1b"; g.textAlign = "center";
  g.font = "bold 44px 'Noto Sans Malayalam', sans-serif"; g.fillText(ml, 256, 52);
  g.font = "bold 34px sans-serif"; g.fillText(name.toUpperCase().replace(/ (STATION|JN|CENTRAL)$/i, (m) => m), 256, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}

// st.x, st.y: the track through the station runs north–south at x = st.x
export function buildStation(st, ctx) {
  const g = new THREE.Group();
  const L = 900, P1 = 38, PW = 110;                 // platform length, gap from the track, width
  const cream = lam("#f1e4c4"), maroon = lam("#8b2f24"), grey = lam("#9a958b"), post = lam("#2f3b45"), tin = lam("#7f8b92"), wood = lam("#6b4a2a");
  // two platforms with yellow safety edges
  for (const side of [1, -1]) {
    const cx = side * (P1 + PW / 2);
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(PW, 7, L), lam("#c9bba0"))), cx, 3.5, 0));
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(6, 7.4, L), lam("#f2c12e")), side * (P1 + 3), 3.7, 0));
    // the shelter: pillars and a sloping tin roof along most of the platform
    for (let z = -330; z <= 330; z += 110) g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 92, 8), post), side * (P1 + PW * 0.6), 7 + 46, z));
    const roof = SH(new THREE.Mesh(new THREE.BoxGeometry(PW + 30, 4, 760), tin)); roof.position.set(cx + side * 6, 102, 0); roof.rotation.z = side * 0.08; g.add(roof);
    // benches and lamps
    for (let z = -280; z <= 280; z += 140) {
      const b = new THREE.Group();
      b.add(at(new THREE.Mesh(new THREE.BoxGeometry(14, 3, 46), wood), 0, 18, 0));
      b.add(at(new THREE.Mesh(new THREE.BoxGeometry(3, 12, 46), wood), side * 7, 26, 0));
      for (const zz of [-18, 18]) b.add(at(new THREE.Mesh(new THREE.BoxGeometry(10, 11, 3), post), 0, 12, zz));
      b.position.set(side * (P1 + PW * 0.82), 7, z + 50); g.add(b);
    }
    // name boards at both ends and the middle
    const bm = boardTex(st.name, st.ml);
    for (const z of [-400, 0, 400]) {
      const bd = new THREE.Group();
      for (const zz of [-36, 36]) bd.add(at(new THREE.Mesh(new THREE.BoxGeometry(3, 70, 3), post), 0, 35, zz));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(90, 24), bm); face.position.set(0, 66, 0); face.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; bd.add(face);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 24), bm); back.position.set(0, 66, 0); back.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; bd.add(back);
      bd.position.set(side * (P1 + PW * 0.35), 7, z); g.add(bd);
    }
  }
  // the station building behind platform 1
  const bx = P1 + PW + 110;
  const sb = new THREE.Group();
  sb.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(200, 72, 360), cream)), 0, 36, 0));
  sb.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(150, 56, 200), cream)), 0, 72 + 28, 0));
  sb.add(at(new THREE.Mesh(new THREE.BoxGeometry(204, 8, 364), maroon), 0, 70, 0));
  // tiled hip roofs
  const hip = (w, d, rise, y) => { const m = SH(new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 14, rise, 4, 1), ctx.tileMat)); m.rotation.y = Math.PI / 4; m.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414); m.position.y = y; return m; };
  sb.add(hip(170, 230, 54, 128 + 27));
  // arched doors and windows on the platform side and the road side
  for (const side of [-1, 1]) for (let z = -150; z <= 150; z += 50) {
    sb.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, z === 0 ? 50 : 34, 24), z === 0 ? wood : lam("#2b3a46")), side * 101, z === 0 ? 25 : 34, z));
    const arch = at(new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 2, 12, 1, false, 0, Math.PI), cream), side * 101.5, z === 0 ? 50 : 51, z); arch.rotation.set(Math.PI / 2, 0, Math.PI / 2); sb.add(arch);
  }
  // a clock on the front
  const clock = new THREE.Mesh(new THREE.CircleGeometry(14, 24), lam("#fbfaf4")); clock.position.set(-76, 112, 0); clock.rotation.y = -Math.PI / 2; sb.add(clock);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(1, 10, 1.5), lam("#1b1b1b")); hand.position.set(-77, 115, 0); sb.add(hand);
  const nb = boardTex(st.name, st.ml); const front = new THREE.Mesh(new THREE.PlaneGeometry(150, 36), nb); front.position.set(101.5 + 1, 92, 0); front.rotation.y = Math.PI / 2; sb.add(front);
  sb.scale.y = 1.55; sb.position.set(bx, 0, 0); g.add(sb);
  // foot over-bridge across the track at the north end
  const fz = -380;
  for (const side of [-1, 1]) {
    for (const zz of [-20, 20]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(6, 130, 6), grey), side * (P1 + 30), 65, fz + zz));
    const stair = new THREE.Mesh(new THREE.BoxGeometry(34, 4, 150), grey); stair.position.set(side * (P1 + 70), 66, fz + 80); stair.rotation.x = -0.8; g.add(stair);
  }
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry((P1 + 30) * 2 + 10, 6, 46), grey)), 0, 130, fz));
  for (const zz of [-23, 23]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry((P1 + 30) * 2 + 10, 18, 2), lam("#d8d3c8")), 0, 142, fz + zz));
  g.position.set(st.x, ctx.gy, st.y);
  return g;
}
