/* Real animals: cows, bulls, dogs, goats, hens, ducks and deer (Microsoft Rocketbox, MIT); the
   tusker, tiger, lion, peacock, crow and egret are sculpted for this game. One mesh and one picture each; legs, neck and tail are swung by their bones as they walk, graze and look round. */
import * as THREE from "three";
const M = 51.5, cache = new Map(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const isTouch = matchMedia("(pointer: coarse)").matches;
const SCULPT = new Set(["elephant", "tiger", "lion", "peacock", "crow", "egret"]);
export function loadBeast(name) {
  if (cache.has(name)) return cache.get(name).p;
  const e = { m: null }; cache.set(name, e);
  return (e.p = Promise.all([fetch(`/animals/${name}${isTouch && SCULPT.has(name) ? ".lo" : ""}.bin`).then((r) => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(`/animals/${name}${isTouch ? ".s" : ""}.webp`), !isTouch && SCULPT.has(name) ? new THREE.TextureLoader().loadAsync(`/animals/${name}.n.webp`) : null]).then(([b, map, nor]) => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), nv = h.nv; let at = 4 + n;
    const take = (T, c) => { const a = new T(b, at, c); at += c * T.BYTES_PER_ELEMENT; return a; };
    const q = take(Uint16Array, nv * 4), pos = new Float32Array(nv * 3), g = new THREE.BufferGeometry();
    for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = h.lo[k] + (q[i * 4 + k] / 65535) * (h.hi[k] - h.lo[k]);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, nv * 4), 4, true)); g.setAttribute("uv", new THREE.BufferAttribute(take(Uint16Array, nv * 2), 2, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(at, at + h.ni * 2)), 1));
    g.userData.shared = true; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = isTouch ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshStandardMaterial(nor ? { map, normalMap: nor, roughness: name === "elephant" ? 0.82 : name === "peacock" ? 0.45 : 0.75, metalness: name === "peacock" ? 0.25 : 0 } : { map, bumpMap: map, bumpScale: 1.6, roughness: 0.8 }); mat.userData.shared = true;
    const rest = h.rest.map((m) => new THREE.Matrix4().fromArray(m));
    return (e.m = { name, g, mat, h, rest, inv: rest.map((m) => m.clone().invert()), size: h.hi[1] });
  }));
}
export class Beast {
  constructor(m, scale = 1) {
    this.root = new THREE.Group(); this.root.scale.setScalar(M * scale); this.h = m.h; this.name = m.name; this.scale = scale; this.big = m.name === "elephant"; this.r = Math.random() * 10; this.graze = 0;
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
    // how fast the legs must swing for the feet not to slide: from the length of the hind leg
    const hip = m.rest[this.ix["L Thigh"]]; this.A = this.big ? 0.27 : 0.42; this.rate = (2 * Math.PI) / (4 * Math.sin(this.A) * Math.max(0.05, hip ? hip.elements[13] : 0.5) * M * scale);
    this.pelvisY = this.bones[0].position.y; this.graze = 0; this.trot = m.name.startsWith("dog");
  }
  turn(name, a, axis = Z) { const i = this.ix[name]; if (i === undefined) return; Q.setFromAxisAngle(axis, a); QP.copy(this.pq[i]).invert().multiply(Q).multiply(this.pq[i]).multiply(this.restQ[i]); this.bones[i].quaternion.copy(QP); }
  // hang something on a bone, placed in the animal's own units (game units, before its scale)
  hang(bone, o, x, y, z) { const i = this.ix[bone], k = 1 / M, r = this.h.rest[i]; o.scale.multiplyScalar(k); o.position.set(x * k - r[12], y * k - r[13], z * k - r[14]); o.userData.keep = true; o.traverse((q) => { q.userData.keep = true; }); this.bones[i].add(o); return o; }
  update(t, moving, amt = 1) {
    this.a = (this.a || 0) + ((moving ? amt : 0) - (this.a || 0)) * 0.12; const a = this.a, now = performance.now() / 1000 + this.r, A = this.A;
    const two = this.ix["L UpperArm"] === undefined || this.h.hi[1] < 0.5 && this.h.bones.length < 24, P = Math.PI;
    // hind leg: thigh swings, shin folds back, foot opens. Fore leg: the elbow folds forward, the wrist back
    const hind = (s, ph) => { const w = Math.sin(t + ph), c = Math.max(0, Math.cos(t + ph)); this.turn(s + " Thigh", w * A * a); this.turn(s + " Calf", -c * (this.big ? 0.42 : 0.62) * a); this.turn(s + " Foot", c * (this.big ? 0.12 : 0.45) * a); };
    const fore = (s, ph) => { const w = Math.sin(t + ph), c = Math.max(0, Math.cos(t + ph)); this.turn(s + " UpperArm", w * A * 0.95 * a); this.turn(s + " Forearm", (this.big ? -c * 0.5 : c * 0.45) * a); this.turn(s + " Hand", (this.big ? -c * 0.15 : -c * 0.95) * a); };
    hind("L", 0); hind("R", P);
    if (!two) { const f = this.trot && amt > 0.9 ? [P, 0] : [P * 1.5, P * 0.5]; fore("L", f[0]); fore("R", f[1]); }
    this.bones[0].position.y = this.pelvisY + Math.sin(t * 2) * 0.012 * this.pelvisY * a;
    if (this.big) {
      // a tusker is never quite still: the trunk swings and curls, the ears fan, the weight shifts
      const s = Math.sin(now * 0.7), c = Math.sin(now * 0.43 + 1); this.turn("Neck", Math.sin(now * 0.5) * 0.02 + Math.sin(t * 2) * 0.03 * a); this.turn("Head", Math.sin(now * 0.5 + 1) * 0.025);
      this.turn("Trunk1", 0.05 * s + 0.10 * Math.max(0, c)); this.turn("Trunk2", 0.09 * Math.sin(now * 0.7 - 0.5) + 0.22 * Math.max(0, c)); this.turn("Trunk3", 0.12 * Math.sin(now * 0.7 - 1) + 0.35 * Math.max(0, c)); this.turn("Trunk4", 0.15 * Math.sin(now * 0.7 - 1.5) + 0.5 * Math.max(0, c));
      const e = Math.max(0, Math.sin(now * 1.9)) * (0.35 + 0.25 * Math.sin(now * 0.31)); this.turn("L Ear", e, Y); this.turn("R Ear", -e, Y); this.turn("Tail", Math.sin(now * 1.3) * 0.14, X); this.turn("Tail1", Math.sin(now * 1.3 - 0.8) * 0.22, X); this.turn("Tail2", Math.sin(now * 1.3 - 1.5) * 0.3, X); return;
    }
    const cat = this.name === "tiger" || this.name === "lion", want = !cat && a < 0.1 && Math.sin(now * 0.23) > 0.1 ? 1 : 0; this.graze += (want - this.graze) * 0.03;
    const g = -this.graze * 0.5 + Math.sin(now * (two ? 7 : 1.3)) * 0.05 * (0.4 + this.graze) + Math.sin(t * 2) * 0.05 * a, look = Math.sin(now * 0.37) * Math.max(0, Math.sin(now * 0.9)) * 0.45 * (1 - this.graze);
    this.turn("Neck", cat ? Math.sin(now * 0.6) * 0.05 + g * 0.3 : g); this.turn("Neck1", cat ? look : g * 0.8, cat ? Y : Z); if (cat) this.turn("Jaw", -Math.max(0, Math.sin(now * 1.7)) * 0.10); this.turn("Head", cat ? look * 0.6 : -g * 0.3 + look * 0.4, cat || !this.graze ? Y : Z);
    this.turn("Tail", Math.sin(now * (cat ? 1.1 : 3.1)) * 0.35, Y); this.turn("Tail1", Math.sin(now * (cat ? 1.1 : 3.1) - 0.7) * 0.4, Y); this.turn("Tail2", Math.sin(now * (cat ? 1.1 : 3.1) - 1.4) * 0.45, Y);
  }
}
// put a real animal in place of the hand-built one as soon as it's loaded
export function attachBeast(g, name, scale, then) {
  const go = (m) => { const b = new Beast(m, scale); for (const c of [...g.children]) if (!c.userData.dress) g.remove(c); if (then) then(b); b.update(0, false); g.add(b.root); g.userData.beast = b; };
  const e = cache.get(name); if (e && e.m) go(e.m); else loadBeast(name).then(go, () => {});
  return g;
}
// a still copy for small, far or many: one plain mesh, not posed by bones
export function stillBeast(name, scale = 1) {
  const g = new THREE.Group(); g.userData.keep = true;
  loadBeast(name).then((m) => { const q = new THREE.Mesh(m.g, m.mat); q.scale.setScalar(M * scale); q.castShadow = !isTouch; q.userData.keep = true; g.add(q); }, () => {});
  return g;
}
