/* Real animals (Microsoft Rocketbox, MIT): cows, dogs, goats, hens, ducks and deer. One mesh and
   one picture each; legs, neck and tail are swung by their bones as they walk, graze and look round. */
import * as THREE from "three";
const M = 51.5, cache = new Map(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const isTouch = matchMedia("(pointer: coarse)").matches;
export function loadBeast(name) {
  if (cache.has(name)) return cache.get(name).p;
  const e = { m: null }; cache.set(name, e);
  return (e.p = Promise.all([fetch(`/animals/${name}.bin`).then((r) => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(`/animals/${name}.webp`)]).then(([b, map]) => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), nv = h.nv; let at = 4 + n;
    const take = (T, c) => { const a = new T(b, at, c); at += c * T.BYTES_PER_ELEMENT; return a; };
    const q = take(Uint16Array, nv * 4), pos = new Float32Array(nv * 3), g = new THREE.BufferGeometry();
    for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = h.lo[k] + (q[i * 4 + k] / 65535) * (h.hi[k] - h.lo[k]);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, nv * 4), 4, true)); g.setAttribute("uv", new THREE.BufferAttribute(take(Uint16Array, nv * 2), 2, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(at, at + h.ni * 2)), 1));
    g.userData.shared = true; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); mat.userData.shared = true;
    const rest = h.rest.map((m) => new THREE.Matrix4().fromArray(m));
    return (e.m = { g, mat, h, rest, inv: rest.map((m) => m.clone().invert()), size: h.hi[1] });
  }));
}
export class Beast {
  constructor(m, scale = 1) {
    this.root = new THREE.Group(); this.root.scale.setScalar(M * scale); this.h = m.h; this.r = Math.random() * 10; this.graze = 0;
    const L = new THREE.Matrix4(), s = new THREE.Vector3();
    this.bones = m.rest.map((_, i) => { const b = new THREE.Bone(); b.name = m.h.bones[i]; return b; }); this.restQ = []; this.pq = [];
    m.rest.forEach((R, i) => {
      const p = m.h.par[i]; if (p >= 0) { this.bones[p].add(this.bones[i]); L.multiplyMatrices(m.inv[p], R); this.pq.push(new THREE.Quaternion().setFromRotationMatrix(m.rest[p])); } else { this.root.add(this.bones[i]); L.copy(R); this.pq.push(new THREE.Quaternion()); }
      L.decompose(this.bones[i].position, this.bones[i].quaternion, s); this.restQ.push(this.bones[i].quaternion.clone());
    });
    this.mesh = new THREE.SkinnedMesh(m.g, m.mat); this.mesh.castShadow = !isTouch; this.mesh.receiveShadow = true;
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, m.size / 2, 0), m.size * 1.6); this.root.add(this.mesh); this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones, m.inv), new THREE.Matrix4()); this.root.traverse((o) => { o.userData.keep = true; });
    this.ix = {}; m.h.bones.forEach((b, i) => (this.ix[b] = i));
  }
  turn(name, a, axis = Z) { const i = this.ix[name]; if (i === undefined) return; Q.setFromAxisAngle(axis, a); QP.copy(this.pq[i]).invert().multiply(Q).multiply(this.pq[i]).multiply(this.restQ[i]); this.bones[i].quaternion.copy(QP); }
  update(t, moving, amt = 1) {
    this.a = (this.a || 0) + ((moving ? amt : 0) - (this.a || 0)) * 0.12; const a = this.a, now = performance.now() / 1000 + this.r;
    const two = !this.ix["L Hand"] || this.h.hi[1] < 0.5 && this.h.bones.length < 24;
    const leg = (up, mid, low, ph, dir) => { const s = Math.sin(t + ph), c = Math.max(0, Math.cos(t + ph)); this.turn(up, s * 0.42 * a); this.turn(mid, -dir * c * 0.55 * a); this.turn(low, dir * c * 0.35 * a); };
    leg("L Thigh", "L Calf", "L Foot", 0, 1); leg("R Thigh", "R Calf", "R Foot", Math.PI, 1);
    if (!two) { leg("L UpperArm", "L Forearm", "L Hand", Math.PI * 0.5, 1); leg("R UpperArm", "R Forearm", "R Hand", Math.PI * 1.5, 1); }
    // when standing: put the head down to graze or peck now and then, or look about
    const want = a < 0.1 && Math.sin(now * 0.23) > 0.1 ? 1 : 0; this.graze += (want - this.graze) * 0.03;
    const g = -this.graze * 0.5 + Math.sin(now * (two ? 7 : 1.3)) * 0.05 * (0.4 + this.graze) + Math.sin(t * 2) * 0.05 * a;
    this.turn("Neck", g); this.turn("Neck1", g * 0.8); this.turn("Head", -g * 0.3 + Math.sin(now * 0.9) * 0.05);
    this.turn("Tail", Math.sin(now * 3.1) * 0.35, Y); this.turn("Tail1", Math.sin(now * 3.1 - 0.7) * 0.4, Y);
  }
}
// put a real animal in place of the hand-built one as soon as it's loaded
export function attachBeast(g, name, scale) {
  const go = (m) => { const b = new Beast(m, scale); for (const c of [...g.children]) g.remove(c); g.add(b.root); g.userData.beast = b; };
  const e = cache.get(name); if (e && e.m) go(e.m); else loadBeast(name).then(go, () => {});
  return g;
}
