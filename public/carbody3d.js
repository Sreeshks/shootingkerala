/* Curved vehicle bodies. A body is a skin stretched over rounded cross-sections placed along x,
   so panels bend and catch the light as pressed metal does. */
import * as THREE from "three";
const smooth = (a, b, t) => a + (b - a) * t;
// value of column c of the table at x (monotone cubic, so panels never wobble)
function sample(T, c, x) {
  const n = T.length; if (x <= T[0][0]) return T[0][c]; if (x >= T[n - 1][0]) return T[n - 1][c];
  let i = 0; while (T[i + 1][0] < x) i++;
  const h = T[i + 1][0] - T[i][0], d = (k) => k < 0 || k >= n - 1 ? 0 : (T[k + 1][c] - T[k][c]) / (T[k + 1][0] - T[k][0]);
  const m = (k) => { const a = d(k - 1), b = d(k); if (k === 0) return b; if (k === n - 1) return a; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const t = (x - T[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * T[i][c] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * T[i + 1][c] + (t3 - t2) * h * m(i + 1);
}
const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/* T: rows of [x, bottom, top, halfWidth, squareness]. o.part(x, a, y) names the material group a
   patch belongs to (a: 0 = right side, 90 = top, 180 = left side, 270 = floor); null leaves a hole.
   o.half: only the upper half (a cabin). o.lean: how much the sides lean in towards the top. */
export function loft(T, o = {}) {
  const x0 = T[0][0], x1 = T[T.length - 1][0], n = o.n || 26, m = o.m || 28, half = o.half, lean = o.lean || 0;
  const xs = []; for (let i = 0; i <= n; i++) xs.push(smooth(x0, x1, i / n)); for (const r of T) if (!xs.some((x) => Math.abs(x - r[0]) < 0.35)) xs.push(r[0]); for (const x of o.cuts || []) xs.push(x); xs.sort((a, b) => a - b);
  const pos = [], span = half ? Math.PI : Math.PI * 2, W = m + 1;
  for (const x of xs) {
    const b = sample(T, 1, x), t = sample(T, 2, x), w = sample(T, 3, x), e = 2 / sample(T, 4, x), cy = half ? b : (b + t) / 2, hy = half ? t - b : (t - b) / 2;
    for (let k = 0; k <= m; k++) { const a = (k / m) * span, yn = pw(Math.sin(a), e), up = half ? yn : (yn + 1) / 2; pos.push(x, cy + yn * hy, pw(Math.cos(a), e) * w * (1 - lean * up)); }
  }
  const groups = new Map(), add = (k, a, b, c) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a, b, c); };
  const all = [];
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < m; k++) {
    const a = i * W + k, b = a + 1, c = a + W, d = c + 1; all.push(a, c, b, b, c, d);
    const g = o.part ? o.part((xs[i] + xs[i + 1]) / 2, ((k + 0.5) / m) * (half ? 180 : 360), (pos[a * 3 + 1] + pos[d * 3 + 1]) / 2) : "paint";
    if (g) { add(g, a, c, b); add(g, b, c, d); }
  }
  // closed ends
  const ends = []; if (!half) for (const [i, s] of [[0, 1], [xs.length - 1, -1]]) { const c = pos.length / 3; let y = 0; const base = c + 1; for (let k = 0; k < m; k++) { y += pos[(i * W + k) * 3 + 1] / m; } pos.push(xs[i], y, 0); for (let k = 0; k <= m; k++) { const q = (i * W + k) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); } for (let k = 0; k < m; k++) s > 0 ? ends.push(c, base + k, base + k + 1) : ends.push(c, base + k + 1, base + k); }
  const P = new THREE.Float32BufferAttribute(pos, 3), g = new THREE.BufferGeometry(); g.setAttribute("position", P); g.setIndex(all.concat(ends)); g.computeVertexNormals();
  // the seam where the ring closes must shade as one
  if (!half) { const N = g.attributes.normal; for (let i = 0; i < xs.length; i++) { const a = i * W, b = a + m, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  if (ends.length) { if (!groups.has("paint")) groups.set("paint", []); groups.get("paint").push(...ends); }
  const out = {};
  for (const [k, idx] of groups) { const q = new THREE.BufferGeometry(); q.setAttribute("position", P); q.setAttribute("normal", g.attributes.normal); q.setIndex(idx); const f = q.toNonIndexed(); out[k] = f; }
  // half-width of the skin at (x, y), to lay trims and door lines on it
  out.side = (x, y) => { const b = sample(T, 1, x), t = sample(T, 2, x), w = sample(T, 3, x), sq = sample(T, 4, x), cy = half ? b : (b + t) / 2, hy = half ? t - b : (t - b) / 2, yn = Math.max(-1, Math.min(1, (y - cy) / hy)); return w * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(yn), sq)), 1 / sq) * (1 - lean * (half ? Math.max(0, yn) : (yn + 1) / 2)); };
  return out;
}
// thin line following the skin on both sides: door gaps, trims, the coloured stripe
export function trim(sk, pts, w, off = 0.12) {
  const P = [], I = [];
  for (const s of [-1, 1]) for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / L) * w / 2, ny = ((bx - ax) / L) * w / 2, N = Math.max(1, Math.ceil(L / 4));
    for (let k = 0; k <= N; k++) { const x = smooth(ax, bx, k / N), y = smooth(ay, by, k / N); for (const e of [-1, 1]) { const X = x + nx * e, Y = y + ny * e; P.push(X, Y, s * (sk.side(X, Y) + off)); } }
    const o = P.length / 3 - (N + 1) * 2;
    for (let k = 0; k < N; k++) { const a = o + k * 2; s > 0 ? I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
