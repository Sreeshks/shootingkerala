/* Crowds that cost almost nothing: the realistic people of human3d.js, frozen in a pose (sitting in
   a coach, waiting on a platform, on the phone) and joined into one mesh with colours per vertex.
   A coach full of passengers, or a whole platform of them, is a single draw call. */
import * as THREE from "three";
import { loadModel, Human } from "./human3d.js";

const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const U = 32;                                   // units in a metre of the open world
export const crowdMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); crowdMat.userData.shared = true;
const TOPS = ["#c9d7e6", "#2f5d8a", "#b03a3a", "#e8e2d2", "#3f7a55", "#d59a35", "#5a4a7a", "#cfd3cf", "#7a2f4a", "#1f7f86"], BOTS = ["#2c3340", "#3b3f46", "#57493a", "#22272e", "#4b5a6b"];
const WHO = isTouch ? ["m_shirt", "f_saree", "m_mundu"] : ["m_shirt", "f_saree", "m_mundu", "f_churidar", "m_polo", "f_kurti", "m_casual"];
const lookOf = (s) => { const model = WHO[s % WHO.length]; return { model, seed: s, top: model === "f_saree" ? (s % 2 ? "#8f1f3a" : "#1f6a5a") : TOPS[(s * 7) % TOPS.length], bottom: model === "m_mundu" ? "#ece8dc" : model === "f_saree" ? undefined : BOTS[(s * 3) % BOTS.length] }; };
const px = new Map();
function pixels(m) {
  if (px.has(m.name)) return px.get(m.name); let r = null; const im = m.map && m.map.image;
  if (im && im.width) { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256); try { r = g.getImageData(0, 0, 256, 256).data; } catch { r = null; } }
  px.set(m.name, r); return r;
}
// one body is worked out at a time, with a breath in between, so a big crowd never freezes the game
let line = Promise.resolve(); const turn = () => (line = line.then(() => new Promise((r) => setTimeout(r, 12))));
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
const shade = (v) => 0.45 + 0.55 * Math.min(1.45, v), baked = new Map();
// one frozen person: { pos, nor, col, idx } in world units, feet at 0 (sitting: the seat at 0), facing +x
async function bake(seed, pose, cell, own) {
  const key = seed + pose + cell + (own ? own.k : ""); if (baked.has(key)) return baked.get(key);
  const pr = (async () => {
    const look = own ? { ...own, seed } : lookOf(seed), m = await loadModel(look.model, false); await turn(); const H = new Human(m, look); H.t = (seed * 0.73) % 6; H.w = { [pose]: 1 };
    H.update(0, 0, { act: pose === "idle" ? undefined : pose }); H.root.scale.setScalar(1); H.root.updateMatrixWorld(true); H.mesh.skeleton.update();
    const g = m.g, n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new THREE.Vector3(), o = new THREE.Vector3(), uv = g.attributes.uv, ap = g.attributes.aPart, no = g.attributes.normal, u = H.mesh.material.userData.u, pic = pixels(m), C = new Float32Array(n * 3), by = g.attributes.position;
    const hip = pose === "sit" ? H.bones[0].position.y - 0.11 : 0;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(by, i); H.mesh.applyBoneTransform(i, v); o.set(by.getX(i) + no.getX(i) * 0.05, by.getY(i) + no.getY(i) * 0.05, by.getZ(i) + no.getZ(i) * 0.05); H.mesh.applyBoneTransform(i, o); o.sub(v).normalize();
      P[i * 3] = v.x * U; P[i * 3 + 1] = (v.y - hip) * U; P[i * 3 + 2] = v.z * U; N[i * 3] = o.x; N[i * 3 + 1] = o.y; N[i * 3 + 2] = o.z;
      let r = 0.4, gg = 0.3, b = 0.25; if (pic) { const a = Math.min(255, Math.max(0, Math.floor((uv.getX(i) % 1) * 256))), q = Math.min(255, Math.max(0, Math.floor((1 - uv.getY(i)) * 256))), k = (q * 256 + a) * 4; r = LIN[pic[k]]; gg = LIN[pic[k + 1]]; b = LIN[pic[k + 2]]; }
      const l = r * 0.299 + gg * 0.587 + b * 0.114; let a0 = ap.getX(i), a1 = ap.getY(i), a2 = ap.getZ(i); if (u.uHem.value > 0) { const s = a1 + a2; if (by.getY(i) > u.uHem.value) { a1 = s; a2 = 0; } else { a1 = 0; a2 = s; } }
      const c = [r, gg, b], sk = u.uSkin.value, tp = u.uTop.value, bt = u.uBot.value, am = u.uAmt.value; [["r", 0], ["g", 1], ["b", 2]].forEach(([q, j]) => { let x = c[j]; x += (x * sk[q] - x) * a0; if (am.x) x += (tp[q] * shade(l * am.x) - x) * a1; if (am.y) x += (bt[q] * shade(l * am.y) - x) * a2; C[i * 3 + j] = x; });
    }
    H.dispose();
    // join vertices that fall into the same small cell
    const map = new Map(), re = new Int32Array(n), keep = []; for (let i = 0; i < n; i++) { const s = N[i * 3] * v.x > 0 ? 1 : 0; void s; const k = Math.round(P[i * 3] / cell) * 73856093 ^ Math.round(P[i * 3 + 1] / cell) * 19349663 ^ Math.round(P[i * 3 + 2] / cell) * 83492791; let j = map.get(k); if (j === undefined) { j = keep.length; map.set(k, j); keep.push(i); } re[i] = j; }
    const ix = g.index.array, idx = []; for (let i = 0; i < ix.length; i += 3) { const a = re[ix[i]], b = re[ix[i + 1]], c = re[ix[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
    const pos = new Float32Array(keep.length * 3), nor = new Float32Array(keep.length * 3), col = new Float32Array(keep.length * 3); keep.forEach((i, j) => { for (let q = 0; q < 3; q++) { pos[j * 3 + q] = P[i * 3 + q]; nor[j * 3 + q] = N[i * 3 + q]; col[j * 3 + q] = C[i * 3 + q]; } });
    return { pos, nor, col, idx };
  })(); baked.set(key, pr); return pr;
}
// list: [{ x, y, z, a, pose, seed, s }]; gives a mesh at once and fills it when the people have arrived
export function crowd(list, o = {}) {
  const g = new THREE.BufferGeometry(), mesh = new THREE.Mesh(g, crowdMat); mesh.userData.keep = true; mesh.visible = false; mesh.castShadow = !isTouch && !!o.shadow;
  const cell = o.cell || (isTouch ? 1.7 : 0.9);
  mesh.userData.ready = Promise.all(list.map((q) => bake(q.seed % (isTouch ? 9 : 21), q.pose || "idle", cell, q.look))).then((B) => {
    let nv = 0, ni = 0; for (const b of B) { nv += b.pos.length / 3; ni += b.idx.length; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v0 = 0, i0 = 0;
    B.forEach((b, k) => { const q = list[k], c = Math.cos(q.a || 0), s = Math.sin(q.a || 0), sc = q.s || 1, n = b.pos.length / 3;
      for (let i = 0; i < n; i++) { const x = b.pos[i * 3], z = b.pos[i * 3 + 2], j = (v0 + i) * 3; pos[j] = q.x + (x * c - z * s) * sc; pos[j + 1] = q.y + b.pos[i * 3 + 1] * sc; pos[j + 2] = q.z + (x * s + z * c) * sc; const a = b.nor[i * 3], d = b.nor[i * 3 + 2]; nor[j] = a * c - d * s; nor[j + 1] = b.nor[i * 3 + 1]; nor[j + 2] = a * s + d * c; }
      col.set(b.col, v0 * 3); for (let i = 0; i < b.idx.length; i++) idx[i0 + i] = b.idx[i] + v0; v0 += n; i0 += b.idx.length; });
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); mesh.visible = true; return mesh;
  }).catch((e) => console.warn("crowd:", e.message));
  return mesh;
}
