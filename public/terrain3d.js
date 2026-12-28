/* The lie of the land close to you: the whole world is one coarse sheet, and round the player it is
   replaced by finely cut squares, so river beds, banks, hills and mountains have their real shape. */
import * as THREE from "three";
const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const SIZE = 1600, N = isTouch ? 24 : 32, RAD = isTouch ? 2 : 2;
// colour laid over the painted ground: greener and darker on slopes, bare rock where it is steep, high grass on top
export function landTint(h, slope, e, out, o) {
  let r = 1, g = 1, b = 1; const t = Math.min(1, Math.max(0, h - 20) / 700); r -= t * 0.42; g -= t * 0.2; b -= t * 0.4;
  if (h > 1500) { const k = Math.min(1, (h - 1500) / 900); r += k * 0.32; g += k * 0.16; b += k * 0.1; }
  const s = Math.min(1, Math.max(0, (slope - 0.85) / 0.7)); if (s) { r += (0.5 - r) * s; g += (0.62 - g) * s; b += (0.6 - b) * s; }
  if (e < 90 && h < 40 && slope < 1.6) { const k = Math.min(1, (90 - e) / 60), w = e < 0 ? 0.55 : 1; r += (1.0 * w - r) * k; g += (0.9 * w - g) * k; b += (0.95 * w - b) * k; }
  out[o] = r; out[o + 1] = g; out[o + 2] = b;
}
export function createTerrain(MAP, SK, parent, material, W, H) {
  const chunks = new Map(), hole = { value: new THREE.Vector4(1, 1, 0, 0) }, base = material, near = material.clone(); let job = null, solid = null;
  // the coarse sheet leaves out the part that has been cut finely
  const obc = base.onBeforeCompile; base.onBeforeCompile = (s, r) => { if (obc) obc(s, r); s.uniforms.hole = hole; s.vertexShader = "varying vec2 vHole;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvHole = transformed.xz;"); s.fragmentShader = "uniform vec4 hole; varying vec2 vHole;\n" + s.fragmentShader.replace("void main() {", "void main() {\n if (vHole.x > hole.x && vHole.x < hole.z && vHole.y > hole.y && vHole.y < hole.w) discard;"); };
  const pk = base.customProgramCacheKey; base.customProgramCacheKey = () => (pk ? pk.call(base) : "") + "hole"; near.onBeforeCompile = obc; near.customProgramCacheKey = pk; near.userData = { ...base.userData };
  const step = SIZE / N, V = N + 3;
  function* cut(cx, cz) {
    const x0 = cx * SIZE, z0 = cz * SIZE, Y = new Float32Array(V * V), hot = []; let t = performance.now();
    for (let j = 0; j < V; j++) { for (let i = 0; i < V; i++) Y[j * V + i] = SK.heightAt(MAP, Math.min(W, Math.max(0, x0 + (i - 1) * step)), Math.min(H, Math.max(0, z0 + (j - 1) * step)), true); if (performance.now() - t > (isTouch ? 2.2 : 3)) { yield; t = performance.now(); } }
    const M = N + 1, pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), uv = new Float32Array(M * M * 2), idx = []; void hot;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const q = j * M + i, k = (j + 1) * V + i + 1, x = Math.min(W, Math.max(0, x0 + i * step)), z = Math.min(H, Math.max(0, z0 + j * step)), dx = (Y[k + 1] - Y[k - 1]) / (2 * step), dz = (Y[k + V] - Y[k - V]) / (2 * step), l = Math.hypot(dx, 1, dz), rv = SK.riverAt(MAP, x, z); pos[q * 3] = x; pos[q * 3 + 1] = Y[k]; pos[q * 3 + 2] = z; nor[q * 3] = -dx / l; nor[q * 3 + 1] = 1 / l; nor[q * 3 + 2] = -dz / l; uv[q * 2] = x / W; uv[q * 2 + 1] = 1 - z / H; landTint(Y[k], Math.hypot(dx, dz), rv ? rv.e : 999, col, q * 3); if (rv && rv.e < 100 && SK.deckAt(MAP, x, z)) for (let c = 0; c < 3; c++) col[q * 3 + c] *= 0.42; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * M + i, b = a + 1, c = a + M, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, near); m.receiveShadow = !isTouch; m.matrixAutoUpdate = false; m.userData.noRay = true; return m;
  }
  const key = (a, b) => a * 10000 + b;
  return {
    mat: near, chunks, onChunk: null,
    tick(x, z, all) {
      const cx = Math.floor(x / SIZE), cz = Math.floor(z / SIZE);
      do {
        if (job && (Math.abs(job.x - cx) > RAD + 1 || Math.abs(job.z - cz) > RAD + 1)) job = null;
        if (!job) { let best = null; for (let a = -RAD; a <= RAD; a++) for (let b = -RAD; b <= RAD; b++) { const i = cx + a, j = cz + b; if (i < 0 || j < 0 || i * SIZE >= W || j * SIZE >= H || chunks.has(key(i, j))) continue; const d = a * a + b * b; if (!best || d < best.d) best = { d, x: i, z: j }; } if (best) job = { ...best, it: cut(best.x, best.z) }; else { this.full = true; break; } }
        this.full = false; const r = job.it.next(); if (r.done) { const m = r.value; m.visible = false; parent.add(m); chunks.set(key(job.x, job.z), { m, x: job.x, z: job.z }); job = null; }
      } while (all);
      // the largest finished square of squares round the player becomes the hole in the coarse sheet
      let rad = -1; for (let r = 0; r <= RAD; r++) { let ok = true; for (let a = -r; a <= r && ok; a++) for (let b = -r; b <= r; b++) { const i = cx + a, j = cz + b; if (i < 0 || j < 0 || i * SIZE >= W || j * SIZE >= H) continue; if (!chunks.has(key(i, j))) { ok = false; break; } } if (!ok) break; rad = r; }
      if (rad >= 0 && (!solid || solid.x !== cx || solid.z !== cz || solid.r !== rad)) { if (!solid || rad >= Math.min(solid.r, RAD) || Math.abs(solid.x - cx) >= solid.r || Math.abs(solid.z - cz) >= solid.r || solid.r < 0) { solid = { x: cx, z: cz, r: rad }; hole.value.set((cx - rad) * SIZE, (cz - rad) * SIZE, (cx + rad + 1) * SIZE, (cz + rad + 1) * SIZE); for (const c of chunks.values()) c.m.visible = Math.abs(c.x - cx) <= rad && Math.abs(c.z - cz) <= rad; } }
      for (const [k, c] of chunks) if (Math.abs(c.x - cx) > RAD + 2 || Math.abs(c.z - cz) > RAD + 2) { parent.remove(c.m); c.m.geometry.dispose(); chunks.delete(k); }
      return solid;
    },
  };
}
