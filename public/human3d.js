/* Realistic people: scanned-quality bodies (Microsoft Rocketbox, MIT) dressed for Kerala in
   Blender, moved by motion capture. Each is one skinned mesh with 22 bones and one texture.
   Shirt, mundu and skin colours are changed in the shader, so a few bodies make a whole crowd.
   The rest of the game keeps using buildPerson/animatePerson; person3d.js hands over to this. */
import { wear } from "./costume3d.js";
import * as THREE from "three";

export const M = 51.5;                 // game units in a metre
const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const cache = new Map();
let anims = null, animP = null;
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

async function bin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true);
  return { b, o: 4 + n, h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) };
}
function loadAnims() {
  return animP || (animP = bin("/people/anims.bin").then(({ b, o, h }) => {
    anims = {}; const nb = h.bones.length;
    for (const c of h.clips) (anims[c.g] = anims[c.g] || {})[c.name] = { ...c, q: new Int16Array(b, o + c.off, c.n * nb * 4), p: new Int16Array(b, o + c.off + c.n * nb * 8, c.n * 3) };
    return anims;
  }));
}
const texLoader = new THREE.TextureLoader();
function tex(url, srgb) {
  return new Promise((res) => texLoader.load(url, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; res(t); }, undefined, () => res(null)));
}
const texCache = new Map();
const getTex = (u, s) => { if (!texCache.has(u)) texCache.set(u, tex(u, s)); return texCache.get(u); };
export function loadModel(name, hi) {
  const key = name + (hi ? ".hi" : ".lo");
  let e = cache.get(key);
  if (e) return e.p;
  e = { m: null }; cache.set(key, e);
  e.p = Promise.all([bin(`/people/${key}.bin`), getTex(`/people/${name}${isTouch ? ".s" : ""}.webp`, true), isTouch ? null : getTex(`/people/${name}.n.webp`, false), loadAnims()]).then(([{ b, o, h }, map, nmap]) => {
    const g = new THREE.BufferGeometry(), nv = h.nv; let at = o;
    const take = (T, n) => { const a = new T(b, at, n); at += n * T.BYTES_PER_ELEMENT; return a; };
    const q = take(Uint16Array, nv * 4), pos = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = h.lo[k] + (q[i * 4 + k] / 65535) * (h.hi[k] - h.lo[k]);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, nv * 4), 4, true));
    g.setAttribute("uv", new THREE.BufferAttribute(take(Uint16Array, nv * 2), 2, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true));
    g.setAttribute("aPart", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(at, at + h.ni * 2)), 1));
    g.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.5); g.userData.shared = true;
    // where the shirt ends and the mundu begins, so the colours meet in a straight hem
    let hem = 0; if (name.startsWith("m_mundu")) { const ix = g.index.array, ap = g.attributes.aPart.array; let n = 0; for (let i = 0; i < ix.length; i += 3) { let a = 0, b = 0; for (let k = 0; k < 3; k++) { if (ap[ix[i + k] * 4 + 1] > 127) a++; if (ap[ix[i + k] * 4 + 2] > 127) b++; } if (a && b) { for (let k = 0; k < 3; k++) hem += pos[ix[i + k] * 3 + 1]; n += 3; } } hem = n ? hem / n : 0; }
    const rest = h.rest.map((m) => new THREE.Matrix4().fromArray(m));
    e.m = { name, hem, g, map, nmap, h, rest, inv: rest.map((m) => m.clone().invert()), female: name[0] === "f" };
    return e.m;
  });
  e.p.catch((err) => { cache.delete(key); console.warn("person not loaded:", err.message); });
  return e.p;
}
export const ready = (name, hi) => { const e = cache.get(name + (hi ? ".hi" : ".lo")); return !!(e && e.m && anims); };

// one shader for everybody; colours are per person
const HEAD = "\nuniform vec3 uSkin, uTop, uBot, uAmt; uniform float uHem; uniform vec4 uFace;\nvarying vec3 vPart; varying float vBy;\nfloat tiger(float y, float k, float q) { float w = k > 1.5 ? sin(q * 90.0) * 0.16 + sin(q * 37.0) * 0.12 : 0.0; return smoothstep(k > 1.5 ? 0.52 : 0.42, k > 1.5 ? 0.62 : 0.5, abs(fract(y * (k > 1.5 ? 13.0 : 12.0) + w) - 0.5) * 2.0); }\nfloat shade(float v) { return 0.45 + 0.55 * min(1.45, v); }\n";
const PAINT = `#include <map_fragment>
  { float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); vec3 pt = vPart; if (uHem > 0.0) { float s = pt.y + pt.z, f = smoothstep(uHem - 0.004, uHem + 0.004, vBy); pt.y = s * f; pt.z = s * (1.0 - f); }
    vec3 c = diffuseColor.rgb;
    c = mix(c, c * mix(uSkin, uFace.rgb, uFace.a * step(1.5, vBy)), pt.x);
    c = mix(c, mix(uTop, vec3(0.012), min(1.0, uAmt.z) * tiger(vBy, uAmt.z, vMapUv.x)) * shade(l * uAmt.x), pt.y * step(0.001, uAmt.x));
    c = mix(c, mix(uBot, vec3(0.012), step(1.5, uAmt.z) * tiger(vBy, uAmt.z, vMapUv.x)) * shade(l * uAmt.y), pt.z * step(0.001, uAmt.y));
    diffuseColor.rgb = c; }`;
function makeMat(m, look) {
  const P = { map: m.map, side: THREE.DoubleSide, alphaTest: 0.45 };
  const mt = isTouch ? new THREE.MeshLambertMaterial(P) : new THREE.MeshStandardMaterial({ ...P, normalMap: m.nmap, roughness: 0.78, metalness: 0, envMapIntensity: 0.8 });
  const u = { uSkin: { value: new THREE.Color(1, 1, 1) }, uTop: { value: new THREE.Color(1, 1, 1) }, uBot: { value: new THREE.Color(1, 1, 1) }, uAmt: { value: new V3() }, uHem: { value: m.hem || 0 }, uFace: { value: new THREE.Vector4(0, 0, 0, 0) } };
  mt.userData.u = u; mt.userData.human = true;
  mt.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = "attribute vec4 aPart;\nvarying vec3 vPart; varying float vBy;\n" + s.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nvPart = aPart.xyz; vBy = position.y;");
    s.fragmentShader = HEAD + s.fragmentShader.replace("#include <map_fragment>", PAINT);
  };
  mt.customProgramCacheKey = () => "human";
  paint(mt, m, look);
  return mt;
}
const SKINS = ["#8f5d3c", "#7a4d31", "#855635", "#653f27", "#70482d", "#9d6b48"];
const lin = (hex) => new THREE.Color(hex);
function paint(mt, m, look) {
  const u = mt.userData.u, sk = m.h.skin || [0.6, 0.45, 0.36], av = new THREE.Color().setRGB(sk[0], sk[1], sk[2], THREE.SRGBColorSpace);
  const want = lin(look.skin || SKINS[(look.seed || 0) % SKINS.length]);
  u.uSkin.value.setRGB(Math.min(1.5, want.r / av.r), Math.min(1.5, want.g / av.g), Math.min(1.5, want.b / av.b));
  const amt = (l) => 0.92 / Math.max(0.02, Math.pow(l, 2.2));
  u.uAmt.value.set(look.top ? amt(m.h.lum[0]) : 0, look.bottom ? amt(m.h.lum[1]) : 0, look.stripes || 0);
  if (look.face) { const f = lin(look.face); u.uFace.value.set(Math.min(1.8, f.r / av.r), Math.min(1.8, f.g / av.g), Math.min(1.8, f.b / av.b), 1); }
  if (look.top) u.uTop.value.copy(lin(look.top));
  if (look.bottom) u.uBot.value.copy(lin(look.bottom));
}

const NB = 22, B = { Pelvis: 0, Spine: 1, Spine1: 2, Spine2: 3, Neck: 4, Head: 5, "L Clavicle": 6, "L UpperArm": 7, "L Forearm": 8, "L Hand": 9, "L Thigh": 10, "L Calf": 11, "R Clavicle": 14, "R UpperArm": 15, "R Forearm": 16, "R Hand": 17, "R Thigh": 18, "R Calf": 19 };
export class Human {
  constructor(m, look = {}) {
    this.m = m; this.look = look; this.w = { idle: 1 }; this.t = (look.seed || 0) * 0.77 % 5; this.cyc = ((look.seed || 0) % 10) / 10; this.speed = 0; this.last = null; this.skip = 0;
    this.bones = m.rest.map((_, i) => { const b = new THREE.Bone(); b.name = m.h.bones[i]; return b; });
    this.root = new THREE.Group(); this.root.scale.setScalar(M);
    const loc = new THREE.Matrix4(), s = new V3();
    this.off = [];
    m.rest.forEach((r, i) => {
      const p = m.h.par[i]; if (p >= 0) { this.bones[p].add(this.bones[i]); loc.multiplyMatrices(m.inv[p], r); } else { this.root.add(this.bones[i]); loc.copy(r); }
      loc.decompose(this.bones[i].position, this.bones[i].quaternion, s); this.off.push(this.bones[i].position.clone());
    });
    this.mesh = new THREE.SkinnedMesh(m.g, makeMat(m, look));
    this.mesh.castShadow = !isTouch; this.mesh.receiveShadow = !isTouch; this.mesh.userData.keep = true;
    this.mesh.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.6);
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones, m.inv), new THREE.Matrix4());
    this.root.traverse((o) => { o.userData.keep = true; });
    this.gq = Array.from({ length: NB }, () => new Q4()); this.gp = Array.from({ length: NB }, () => new V3());
    this.update(0, 0, {});
  }
  paint(look) { Object.assign(this.look, look); paint(this.mesh.material, this.m, this.look); }
  clip(n) { const a = anims[this.m.female ? "f" : "m"]; return a[n] || a.idle; }
  // blend the clips that are playing into the bones
  sample() {
    const bones = this.bones; let tot = 0, first = true, py = 0, px = 0, pz = 0;
    for (const k in this.w) tot += this.w[k];
    for (const k in this.w) {
      const w = this.w[k] / tot; if (w < 0.004) continue;
      const c = this.clip(k), loop = k === "walk" || k === "run";
      const ft = ((loop ? this.cyc : this.t / c.dur) % 1 + 1) % 1 * c.n, i0 = Math.floor(ft) % c.n, i1 = (i0 + 1) % c.n, f = ft - Math.floor(ft);
      for (let b = 0; b < NB; b++) {
        const a = (i0 * NB + b) * 4, d = (i1 * NB + b) * 4, q = c.q, o = bones[b].quaternion;
        let sg = q[a] * q[d] + q[a + 1] * q[d + 1] + q[a + 2] * q[d + 2] + q[a + 3] * q[d + 3] < 0 ? -1 : 1;
        let x = q[a] * (1 - f) + q[d] * f * sg, y = q[a + 1] * (1 - f) + q[d + 1] * f * sg, z = q[a + 2] * (1 - f) + q[d + 2] * f * sg, v = q[a + 3] * (1 - f) + q[d + 3] * f * sg;
        const e = w / 32767;
        if (first) o._x = x * e, o._y = y * e, o._z = z * e, o._w = v * e;
        else { sg = o._x * x + o._y * y + o._z * z + o._w * v < 0 ? -e : e; o._x += x * sg; o._y += y * sg; o._z += z * sg; o._w += v * sg; }
      }
      px += w * (c.p[i0 * 3] * (1 - f) + c.p[i1 * 3] * f) / 10000; py += w * (c.p[i0 * 3 + 1] * (1 - f) + c.p[i1 * 3 + 1] * f) / 10000; pz += w * (c.p[i0 * 3 + 2] * (1 - f) + c.p[i1 * 3 + 2] * f) / 10000;
      first = false;
    }
    for (let b = 0; b < NB; b++) bones[b].quaternion.normalize();
    bones[0].position.set(px, py, pz);
  }
  fk(upto) {      // model-space transforms of a chain, for reaching with the arms
    const { gq, gp, bones, off } = this, par = this.m.h.par;
    for (let i = 0; i <= upto; i++) {
      const p = par[i];
      if (p < 0) { gq[i].copy(bones[i].quaternion); gp[i].copy(bones[i].position); }
      else { gq[i].multiplyQuaternions(gq[p], bones[i].quaternion); gp[i].copy(off[i]).applyQuaternion(gq[p]).add(gp[p]); }
    }
  }
  // put a hand at (x,y,z) in metres in front of the body; elbows fall down and out
  reach(side, x, y, z, hand, k = 1) {
    const c = side === "L" ? 6 : 14, u = c + 1, f = c + 2, h = c + 3, { gq, gp, bones, off } = this;
    const S = gp[u], a = off[f].length(), b = off[h].length();
    const T = T1.set(x, y, z).sub(S); let d = T.length(); const mx = (a + b) * 0.995; if (d > mx) { T.multiplyScalar(mx / d); d = mx; }
    const dir = T2.copy(T).normalize(), ca = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const pole = T3.set(-0.25, -1, side === "L" ? -0.55 : 0.55); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = T4.copy(dir).multiplyScalar(a * ca).addScaledVector(pole, a * Math.sqrt(1 - ca * ca));   // elbow, from the shoulder
    const turn = (bi, pi, childOff, want) => {
      const cur = T5.copy(childOff).applyQuaternion(gq[bi]).normalize(); Q1.setFromUnitVectors(cur, T6.copy(want).normalize());
      Q2.multiplyQuaternions(Q1, gq[bi]); if (k < 1) Q2.slerpQuaternions(gq[bi], Q2, k);
      gq[bi].copy(Q2); bones[bi].quaternion.multiplyQuaternions(Q1.copy(gq[pi]).invert(), Q2);
    };
    turn(u, c, off[f], E);
    gp[f].copy(off[f]).applyQuaternion(gq[u]).add(S); gq[f].multiplyQuaternions(gq[u], bones[f].quaternion);
    turn(f, u, off[h], T7.copy(S).add(T).sub(gp[f]));
    if (hand) { gq[h].multiplyQuaternions(gq[f], bones[h].quaternion); turn(h, f, off[h], T7.set(hand[0], hand[1], hand[2])); }
  }
  bend(b, ang) { const p = this.m.h.par[b]; Q1.setFromAxisAngle(AX, ang); Q2.multiplyQuaternions(Q1, this.gq[b]); this.gq[b].copy(Q2); this.bones[b].quaternion.multiplyQuaternions(Q1.copy(this.gq[p]).invert(), Q2); }
  // turn a bone about an axis of the body (after fk); children follow
  rot(b, ax, ang) { const p = this.m.h.par[b]; Q1.setFromAxisAngle(ax, ang); Q2.multiplyQuaternions(Q1, this.gq[b]); this.gq[b].copy(Q2); this.bones[b].quaternion.multiplyQuaternions(Q1.copy(this.gq[p]).invert(), Q2); }
  // thigh forward, knee back, for dancing
  leg(side, th, kn) { const a = side === "L" ? 10 : 18; this.fk(21); this.rot(a, AX, th); this.fk(21); this.rot(a + 1, AX, -kn); this.fk(21); this.rot(a + 2, AX, kn - th); this.fk(21); }
  twist(a, b) { this.fk(21); if (a) { this.rot(1, AY, a); this.fk(21); } if (b) { this.rot(1, AX, b); this.fk(21); } }
  // fighting: S = { k, t } seconds since the blow began. Arms are placed by reach(), body and legs by turning bones
  fight(dt) {
    const S = this.hitS, D = S ? FIGHT[S.k] : null; let u = 2; if (S && D) { S.t += dt; u = S.t / D.d; if (u >= 1) { if (S.k !== "off" && S.k !== "ouch") this.guard = 2.2; this.hitS = null; } } this.guard = Math.max(0, (this.guard || 0) - dt);
    const g = Math.min(1, this.guard * 1.6) * Math.max(0, 1 - this.speed / M / 1.6), on = this.hitS && D; if (!on && g < 0.02) return;
    this.fk(21); const w = on ? Math.min(1, u * 7, (1 - u) * 5) : 0, key = (K, i) => { let a = K[0], b = K[K.length - 1]; for (let q = 0; q < K.length - 1; q++) if (u >= K[q][0] && u <= K[q + 1][0]) { a = K[q]; b = K[q + 1]; break; } const t = b[0] === a[0] ? 0 : Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))), s = t * t * (3 - 2 * t); return a[i] + (b[i] - a[i]) * s; };
    if (on) { if (D.tw) { const tw = key(D.tw, 1) * w; this.rot(1, AY, tw * 0.45); this.fk(21); this.rot(2, AY, tw * 0.55); this.fk(21); } if (D.bend) { this.rot(1, AX, -key(D.bend, 1) * w); this.fk(21); } if (D.leg) { this.rot(18, AX, key(D.leg, 1) * w); this.fk(21); this.rot(19, AX, -key(D.leg, 2) * w); this.fk(21); } }
    const fem = this.m.female ? 0.94 : 1, G = Math.max(g, on && !D.free ? w : 0);
    for (const side of ["L", "R"]) { const K = on && D[side], z = side === "L" ? -1 : 1;
      if (K === "foot") { const f = this.gp[19]; this.reach(side, f.x + 0.02, f.y - 0.36, f.z, null, w); } else if (K) this.reach(side, key(K, 1), key(K, 2) * fem, key(K, 3), D.open ? [0.9, 0.2, -0.35 * z] : [1, 0.1, 0], Math.max(w, g)); else if (G > 0.02) this.reach(side, side === "L" ? 0.36 : 0.29, (side === "L" ? 1.38 : 1.33) * fem, z * 0.13, [0.35, 0.95, -0.2 * z], G); }
  }
  // speed in game units a second; o: { armed, act: "sit"|"talk"|"angry"|"phone"|"wave", pray, wheel }
  update(dt, speed, o) {
    this.speed += (speed - this.speed) * Math.min(1, dt * 9);
    const v = this.speed / M, F = this.w, tgt = {};
    const wc = this.clip("walk"), rc = this.clip("run");
    if (o.act) tgt[o.act] = 1;
    else { const mv = Math.min(1, v / 0.7), rn = Math.max(0, Math.min(1, (v - 2.75) / 0.9)); tgt.idle = 1 - mv; tgt.walk = mv * (1 - rn); tgt.run = mv * rn; 
      const st = wc.speed * wc.dur * (1 - rn) * Math.min(1.25, Math.max(0.75, v / wc.speed)) + rc.speed * rc.dur * rn * Math.min(1.5, Math.max(1, v / rc.speed)); this.cyc = (this.cyc + (v * dt) / st) % 1; }
    this.t += dt;
    const k = dt ? Math.min(1, dt * 7) : 1;
    for (const n in tgt) if (!(n in F)) F[n] = 0;
    for (const n in F) { F[n] += ((tgt[n] || 0) - F[n]) * k; if (F[n] < 0.003 && !tgt[n]) delete F[n]; }
    this.sample();
    if (this.hitS || this.guard > 0) this.fight(dt); if (this.extra) this.extra(this, dt);
    if (o.armed || o.pray || o.wheel || o.up) {
      this.fk(17);
      if (o.pray) { this.reach("L", 0.23, 1.17, -0.05, [0.35, 1, 0.12]); this.reach("R", 0.23, 1.17, 0.05, [0.35, 1, -0.12]); this.bend(5, -0.3); }
      else if (o.wheel) { this.reach("L", o.wheel[0], o.wheel[1], -o.wheel[2]); this.reach("R", o.wheel[0], o.wheel[1], o.wheel[2]); }
      else if (o.up) { this.reach("L", 0.12, 1.75, -0.2); this.reach("R", 0.12, 1.75, 0.2); }
      else { this.reach("R", 0.44, 1.19, 0.03); this.reach("L", 0.58, 1.2, -0.05); }
    }
  }
  // the chappal in the right hand
  chap(on) { if (!on === !this.chapM) return; if (!on) { this.chapM.parent.remove(this.chapM); this.chapM = null; return; } const g = new THREE.Group(), m = (c) => new THREE.MeshLambertMaterial({ color: c }), sh = new THREE.Shape(); sh.absellipse(0, 0, 0.135, 0.05, 0, Math.PI * 2); const sole = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: false, curveSegments: 14 }), m("#2f62c4")), top = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false, curveSegments: 14 }), m("#f1efe6")); top.position.z = 0.018; g.add(sole, top); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.11, 6), m("#2f62c4")); b.position.set(0.035, s * 0.024, 0.04); b.rotation.set(0.35 * s, 0, 1.2 * s); g.add(b); } g.position.set(0.17, 0.0, 0.0); g.traverse((o) => { o.userData.keep = true; if (o.isMesh) o.castShadow = !isTouch; }); this.bones[17].add(g); this.chapM = g; }
  dispose() { this.mesh.material.dispose(); this.mesh.skeleton.dispose(); }
}
const T1 = new V3(), T2 = new V3(), T3 = new V3(), T4 = new V3(), T5 = new V3(), T6 = new V3(), T7 = new V3(), Q1 = new Q4(), Q2 = new Q4(), AX = new V3(0, 0, 1), AY = new V3(0, 1, 0);
// blows: d seconds; R/L hand paths [part of the blow, forward, up, right] in metres; tw twist, leg [_, thigh, knee], bend forward
const FIGHT = {
  punchR: { d: 0.42, R: [[0, 0.24, 1.3, 0.16], [0.14, 0.1, 1.28, 0.24], [0.36, 0.68, 1.42, 0.0], [0.5, 0.66, 1.42, 0], [1, 0.29, 1.33, 0.13]], tw: [[0, 0], [0.14, -0.35], [0.36, 0.55], [1, 0]] },
  punchL: { d: 0.42, L: [[0, 0.3, 1.34, -0.14], [0.14, 0.14, 1.3, -0.24], [0.36, 0.7, 1.43, 0.0], [0.5, 0.68, 1.43, 0], [1, 0.36, 1.38, -0.13]], tw: [[0, 0], [0.14, 0.35], [0.36, -0.55], [1, 0]] },
  slap: { d: 0.55, open: 1, R: [[0, 0.2, 1.3, 0.3], [0.24, -0.02, 1.52, 0.56], [0.42, 0.5, 1.5, 0.12], [0.58, 0.42, 1.44, -0.28], [1, 0.29, 1.3, 0.13]], tw: [[0, 0], [0.24, -0.6], [0.5, 0.65], [1, 0]] },
  kick: { d: 0.72, leg: [[0, 0, 0], [0.24, 0.9, 1.5], [0.4, 1.35, 0.12], [0.52, 1.3, 0.15], [0.72, 0.7, 1.1], [1, 0, 0]], bend: [[0, 0], [0.4, -0.28], [1, 0]] },
  chap: { d: 0.56, open: 1, R: [[0, 0.2, 1.3, 0.25], [0.26, -0.16, 1.86, 0.36], [0.44, 0.52, 1.42, 0.06], [0.58, 0.5, 1.1, -0.1], [1, 0.29, 1.3, 0.13]], tw: [[0, 0], [0.26, -0.45], [0.5, 0.5], [1, 0]], bend: [[0, 0], [0.26, -0.14], [0.52, 0.3], [1, 0]] },
  throw: { d: 0.7, R: [[0, 0.2, 1.3, 0.25], [0.3, -0.36, 1.68, 0.34], [0.42, 0.45, 1.72, 0.1], [0.6, 0.5, 1.2, -0.05], [1, 0.29, 1.3, 0.13]], tw: [[0, 0], [0.3, -0.7], [0.45, 0.5], [1, 0]], bend: [[0, 0], [0.3, -0.15], [0.55, 0.32], [1, 0]] },
  off: { d: 0.85, free: 1, R: "foot", leg: [[0, 0, 0], [0.3, 1.25, 1.7], [0.6, 1.25, 1.7], [1, 0, 0]], bend: [[0, 0], [0.32, 0.72], [0.6, 0.72], [1, 0]] },
  ouch: { d: 0.4, free: 1, bend: [[0, 0], [0.2, -0.34], [1, 0]], tw: [[0, 0], [0.2, 0.5], [1, 0]] },
};

// ---------- which outfits of the game are worn by which body ----------
const MAN = { mundu: ["m_mundu", 1], lungi: ["m_mundu2", 1], kasavu: ["m_mundu", 1], groom: ["m_mundu", 1], fisher: ["m_mundu2", 1], chumattu: ["m_mundu2", 1], gulf: ["m_shirt", 1], jersey: ["m_polo", 1], police: ["m_police", 1], chef: ["m_shirt", 1], kallan: ["m_polo", 1] };
export function lookFor(o, seed) {
  if (!o) return null;
  if (o.model) return { model: o.model, top: o.top, bottom: o.bottom, skin: o.skin, seed };
  const F = { pulikali: { model: "m_shirt", top: "#f0a020", bottom: "#f0a020", stripes: 2, skin: "#e8981c", dress: "pulikali" }, theyyam: { model: "m_mundu2", top: "#b3261a", bottom: "#b81d17", skin: "#c2502c", face: "#e0401c", dress: "theyyam" }, kathakali: { model: "m_kurta", top: "#a8201a", bottom: "#f3ead6", face: "#2a9a48", dress: "kathakali" }, yakshi: { model: "f_saree", top: "#ffffff", bottom: "#ffffff", skin: "#c9a58c" } }[o.id]; if (F) return { ...F, seed };
  const e = MAN[o.id]; if (!e) return null;
  if (o.id === "kallan") return { model: e[0], top: "#f1efe9", bottom: "#191a1d", stripes: 1, seed };
  return { model: e[0], top: o.top, bottom: o.bottom, seed };
}
// Fill `g` with a realistic person as soon as its files are here (at once if they already are).
export function attachHuman(g, look, opts = {}) {
  const hi = opts.hi || (!isTouch && !opts.seat), go = (m) => {
    if (g.userData.gone) return;
    const H = new Human(m, look), keepKids = g.userData.humanKeep || [];
    for (const c of [...g.children]) if (!keepKids.includes(c)) g.remove(c);
    if (look.dress) wear(H, look.dress);
    g.add(H.root); g.userData.human = H; g.userData.rig = null; H.state = g.userData.pose || {};
    if (g.userData.extras) {        // hats, glasses, garlands: made in the old head space, now follow the real head
      const e = g.userData.extras, hd = H.bones[5], w = new THREE.Group();
      w.matrixAutoUpdate = false; w.matrix.copy(m.inv[5]).multiply(new THREE.Matrix4().makeTranslation(0.022, m.female ? 1.62 : 1.685, m.female ? 0 : 0)).multiply(new THREE.Matrix4().makeScale(0.0108, 0.0108, 0.0108));
      w.add(e); hd.add(w);
      if (g.userData.torsoExtras) { const t = new THREE.Group(); t.matrixAutoUpdate = false; t.matrix.copy(m.inv[3]).multiply(new THREE.Matrix4().makeTranslation(0.0, 0.8, 0)).multiply(new THREE.Matrix4().makeScale(1 / M, 1 / M, 1 / M)); t.add(g.userData.torsoExtras); H.bones[3].add(t); }
    }
    settle(g);
  };
  const p = loadModel(look.model, hi);
  if (ready(look.model, hi)) go(cache.get(look.model + (hi ? ".hi" : ".lo")).m); else p.then(go, () => {});
}
function settle(g) {      // put a still figure (rider, somebody sitting) into its pose
  const H = g.userData.human, P = g.userData.pose || {};
  if (!H) return;
  H.root.position.y = P.seat ? 40 - H.clip("sit").p[1] / 10000 * M + (P.dy || 0) : 0;
  H.root.position.x = P.seat ? -2 : 0;
  H.w = { [P.seat ? "sit" : "idle"]: 1 };
  H.update(0, 0, { act: P.seat ? "sit" : undefined, wheel: P.wheel, up: P.up, pray: P.pray });
}
export function humanSeat(g, o = {}) { g.userData.pose = { seat: true, wheel: o.wheel === undefined ? [0.5, 0.92, 0.17] : o.wheel, up: o.up, dy: o.dy }; settle(g); return !!g.userData.human; }
// called every frame from animatePerson(); phase grows by 0.085 for each unit walked
export function humanStep(g, phase, moving, armed, dt, act) {
  const H = g.userData.human; if (!H) return false;
  if (g.userData.pose && g.userData.pose.seat) { if (!isTouch) H.update(dt, 0, { act: "sit", wheel: g.userData.pose.wheel }); return true; }
  if (g.userData.strike) { H.hitS = { k: g.userData.strike, t: 0 }; g.userData.strike = null; } if (g.userData.chapIn !== undefined) H.chap(g.userData.chapIn);
  const d = H.last == null ? 0 : phase - H.last; H.last = phase;
  let v = dt > 0 ? Math.min(420, Math.max(0, d / 0.085 / dt)) : 0; if (!moving) v = 0;
  H.vs = (H.vs || 0) + (v - (H.vs || 0)) * Math.min(1, dt * 6);
  H.update(dt, H.vs, { armed, act: v < 5 ? act : undefined, pray: g.userData.praying });
  g.userData.praying = false;
  return true;
}
export const preloadPeople = () => { for (const n of isTouch ? ["m_mundu", "m_shirt", "f_saree"] : ["m_mundu", "m_mundu2", "m_shirt", "f_saree", "f_kurti", "f_churidar", "m_kurta"]) loadModel(n, !isTouch); };
