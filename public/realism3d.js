/* The look of the world: a real sky with sun and clouds, ground that has grain up close,
   water that moves and sparkles, and grass around your feet. Shared by every 3D mode. */
import * as THREE from "three";
import { surface, photoGround } from "./surface3d.js";

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ---------- small value-noise helper for the canvases ----------
function noiseField(n, octaves, s0) {
  const out = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    const g = Math.max(2, (s0 << o)), cells = new Float32Array((g + 1) * (g + 1));
    for (let i = 0; i < cells.length; i++) cells[i] = rnd();
    // wrap so the texture tiles without seams
    for (let i = 0; i <= g; i++) { cells[i * (g + 1) + g] = cells[i * (g + 1)]; cells[g * (g + 1) + i] = cells[i]; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = (x / n) * g, fy = (y / n) * g, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = cells[iy * (g + 1) + ix], b = cells[iy * (g + 1) + ix + 1], c = cells[(iy + 1) * (g + 1) + ix], d = cells[(iy + 1) * (g + 1) + ix + 1];
      out[y * n + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

// ---------- renderer ----------
export function setupRenderer(renderer, isTouch) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  if (!isTouch) renderer.shadowMap.type = THREE.PCFShadowMap;
}

// ---------- ground grain ----------
// A tiling grey texture multiplied over the big painted map: blades and soil up close,
// soft patches of lighter and darker green far away, so fields stop looking like flat paint.
let detailTex = null;
function getDetailTex(renderer) {
  if (detailTex) return detailTex;
  const n = 256, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d"), img = g.createImageData(n, n);
  seed = 11;
  const fine = noiseField(n, 5, 8), macro = noiseField(n, 3, 2);
  for (let i = 0; i < n * n; i++) {
    const v = 0.78 + fine[i] * 0.42 + (rnd() - 0.5) * 0.12;   // red: fine grain around ~1.0 after x1.0
    const m = macro[i];                                          // green: big soft patches
    img.data[i * 4] = Math.max(0, Math.min(255, v * 200));
    img.data[i * 4 + 1] = m * 255; img.data[i * 4 + 2] = fine[i] * 255; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // grass blade strokes in the red channel
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 900; i++) {
    const x = rnd() * n, y = rnd() * n, l = 3 + rnd() * 6, a = -Math.PI / 2 + (rnd() - 0.5) * 1.2;
    g.strokeStyle = `rgba(${rnd() < 0.5 ? 30 : 0},0,0,1)`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  detailTex = new THREE.CanvasTexture(c);
  detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  detailTex.generateMipmaps = true;
  return detailTex;
}

export function addGroundDetail(material) { return photoGround(material); }
function oldGroundDetail(material, renderer, cheap) {
  const tex = getDetailTex(renderer);
  material.onBeforeCompile = (sh) => {
    if (material.userData.lite) return;   // Lite graphics: the plain painted ground
    if (cheap) sh.fragmentShader = "#define CHEAP_GROUND 1\n" + sh.fragmentShader;
    sh.uniforms.detailMap = { value: tex };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDetW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvDetW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D detailMap;\nvarying vec3 vDetW;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        {
          float dist = length(vDetW - cameraPosition);
          float near = 1.0 - smoothstep(350.0, 2200.0, dist);
          float g1 = texture2D(detailMap, vDetW.xz / 70.0).r;
          #ifdef CHEAP_GROUND
          float g2 = g1, macro2 = 0.5;
          #else
          float g2 = texture2D(detailMap, vDetW.xz / 19.0).r;
          float macro2 = texture2D(detailMap, vDetW.xz / 610.0).g;
          #endif
          float grain = mix(1.0, (g1 * 0.55 + g2 * 0.45) * 1.27, 0.75 * near + 0.18);
          float macro = texture2D(detailMap, vDetW.xz / 2600.0).g;
          vec3 tint = mix(vec3(0.86, 0.9, 0.8), vec3(1.1, 1.08, 0.95), macro * 0.65 + macro2 * 0.35);
          diffuseColor.rgb *= grain * tint;
        }`);
  };
  material.customProgramCacheKey = () => (material.userData.lite ? "ground-lite" : "ground-detail" + (cheap ? "c" : ""));
  material.needsUpdate = true;
  return material;
}

// ---------- water ----------
let waterNormal = null;
const waterMats = new Set();
function getWaterNormal() {
  if (waterNormal) return waterNormal;
  const n = 256; seed = 23;
  const h = noiseField(n, 4, 6);
  const c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d"), img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const hx = h[y * n + ((x + 1) % n)] - h[y * n + ((x - 1 + n) % n)];
    const hy = h[((y + 1) % n) * n + x] - h[((y - 1 + n) % n) * n + x];
    const nx = -hx * 6, ny = -hy * 6, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * n + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  waterNormal = new THREE.CanvasTexture(c);
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  return waterNormal;
}

// size: world units the mesh spans (so the ripples stay ~80 units wide whatever the water's size)
export function waterMaterial(color, opts = {}) {
  const nm = getWaterNormal().clone();
  nm.needsUpdate = true;
  nm.repeat.set(opts.rx || 10, opts.ry || 10);
  const m = new THREE.MeshPhongMaterial({
    color, specular: "#ffffff", shininess: 140, normalMap: nm, normalScale: new THREE.Vector2(0.55, 0.55),
    transparent: opts.opacity != null, opacity: opts.opacity ?? 1, reflectivity: 0.5,
  });
  m.userData.flow = opts.flow || [0.012, 0.008];
  waterMats.add(m);
  return m;
}
const swayT = { value: 0 }, swayK = { value: 0.6 };
// the breeze: how fast leaves move and how far. Changes slowly with the weather, with soft gusts
const WIND = { clear: [0.42, 0.6], mist: [0.28, 0.35], rain: [0.8, 1.05] }, wind = { v: 0.42, k: 0.6, t: 0, to: WIND.clear };
export const setWind = (w) => { wind.to = WIND[w] || WIND.clear; };
// cut-out leaves: soft light on both sides, and a breeze
export function leafMat(name, o = {}) {
  const t = new THREE.TextureLoader().load(`/tex/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshLambertMaterial({ map: t, color: o.color || "#ffffff", alphaTest: o.cut || 0.35, side: THREE.DoubleSide, emissive: new THREE.Color("#ffffff"), emissiveMap: t, emissiveIntensity: 0.05 });
  m.userData.shared = true; const amp = { value: o.sway ?? 1.5 }, tip = o.tip ? "smoothstep(0.1, 1.0, uv.x)" : o.all ? "1.0" : "uv.y";
  m.onBeforeCompile = (s) => {
    s.uniforms.swT = swayT; s.uniforms.swA = amp; s.uniforms.swK = swayK;
    s.vertexShader = "uniform float swT, swA, swK;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  { vec3 w0 = (modelMatrix * vec4(position, 1.0)).xyz;
    #ifdef USE_INSTANCING
    w0 += instanceMatrix[3].xyz;
    #endif
    float s0 = sin(swT * 1.7 + w0.x * 0.013 + w0.z * 0.017) + 0.3 * sin(swT * 4.1 + w0.x * 0.05 + w0.y * 0.04); transformed.xz += s0 * swA * swK * ${tip} * vec2(1.0, 0.6); }`);
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = dot(vNormal, vNormal) > 1e-8 ? normalize(vNormal) : vec3(0.0, 0.0, 1.0);");
  };
  m.customProgramCacheKey = () => "leaf" + tip;
  return m;
}
export function tickWater(dt) {
  const e = Math.min(1, dt * 0.3); wind.v += (wind.to[0] - wind.v) * e; wind.k += (wind.to[1] - wind.k) * e; wind.t += dt;
  swayT.value += dt * wind.v; swayK.value = wind.k * (1 + 0.25 * Math.sin(wind.t * 0.23) * Math.sin(wind.t * 0.11 + 1));
  for (const m of waterMats) {
    if (!m.normalMap) { waterMats.delete(m); continue; }
    m.normalMap.offset.x += m.userData.flow[0] * dt;
    m.normalMap.offset.y += m.userData.flow[1] * dt;
  }
}
export function forgetWater() { waterMats.clear(); }

let cloudT = null;
function cloudTex() {
  if (cloudT) return cloudT;
  const n = 256; seed = 61;
  const f = noiseField(n, 6, 4);
  const c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d"), img = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = f[i] * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  cloudT = new THREE.CanvasTexture(c); cloudT.wrapS = cloudT.wrapT = THREE.RepeatWrapping;
  return cloudT;
}

// ---------- sky dome: gradient, sun, moving clouds ----------
export function createSky(scene, isTouch) {
  const uni = {
    top: { value: new THREE.Color("#4f97d6") }, horizon: { value: new THREE.Color("#cfe9f3") },
    sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2).normalize() }, sunCol: { value: new THREE.Color("#fff3d6") },
    sunVis: { value: 1 }, cloud: { value: 0.45 }, cloudCol: { value: new THREE.Color("#ffffff") }, time: { value: 0 },
    cloudMap: { value: cloudTex() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    defines: isTouch ? { CHEAP: 1 } : {},
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      uniform vec3 top, horizon, sunDir, sunCol, cloudCol; uniform float sunVis, cloud, time; uniform sampler2D cloudMap; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(h, 0.55));
        if (d.y < 0.0) col = horizon * (1.0 + d.y * 0.15);
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunCol * (pow(sd, 6.0) * 0.18 + pow(sd, 60.0) * 0.35) * sunVis;
        // clouds on a flat layer above
        if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.08) * 0.35;
          float n = texture2D(cloudMap, uv + vec2(time * 0.0016, time * 0.0005)).r;
          #ifndef CHEAP
          n = n * 0.7 + texture2D(cloudMap, uv * 2.7 + vec2(time * 0.003, -time * 0.001)).r * 0.3;
          #endif
          float c = smoothstep(1.0 - cloud * 0.95, 1.12 - cloud * 0.55, n + 0.12);
          float edge = smoothstep(0.02, 0.22, d.y);
          float lit = 0.75 + 0.25 * pow(sd, 3.0);
          col = mix(col, cloudCol * lit, c * edge * 0.92);
        }
        col += sunCol * pow(sd, 1500.0) * 3.0 * sunVis;   // the sun's disc
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  dome.frustumCulled = false; dome.renderOrder = -10;
  dome.onBeforeRender = (r, s, cam) => { dome.position.copy(cam.position); dome.scale.setScalar(cam.far * 0.9); dome.updateMatrixWorld(); };
  scene.add(dome);
  return { dome, uni };
}

// ---------- grass around the player ----------
// A patch of a few thousand instanced tufts that follows the camera in steps, so the ground near
// you is never bare. Tufts skip water, roads and buildings via the caller's `allowed(x, z)` test.
export function createGrass(scene, isTouch) {
  const N = isTouch ? 1200 : 3600, R = isTouch ? 430 : 680;
  const blade = new THREE.BufferGeometry();
  // three crossed blades, tapering to a point, slightly bent
  const v = [], col = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, cx = Math.cos(a), cz = Math.sin(a), w = 1.9, hgt = 9;
    const quad = [[-w, 0], [w, 0], [w * 0.35, hgt * 0.6], [-w * 0.35, hgt * 0.6], [0, hgt]];
    const P = quad.map(([s, y]) => [cx * s + (y / hgt) * (y / hgt) * 2.2, y, cz * s]);
    const tri = [[0, 1, 2], [0, 2, 3], [3, 2, 4]];
    for (const t of tri) for (const i of t) { v.push(...P[i]); const s = P[i][1] / hgt; col.push(0.62 + s * 0.38, 0.72 + s * 0.28, 0.55 + s * 0.3); }
  }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  blade.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  blade.computeVertexNormals();
  // tufts of real-looking grass: two crossed pictures each, lit from above like the ground
  const card = new THREE.BufferGeometry(); { const cp = [], cu = [], cn = [], ci = []; for (let k = 0; k < 2; k++) { const a = k * 1.45 + 0.2, x = Math.cos(a) * 15, z = Math.sin(a) * 15, o = k * 4; cp.push(-x, -0.6, -z, x, -0.6, z, x, 13, z, -x, 13, -z); cu.push(0, 0.01, 1, 0.01, 1, 0.98, 0, 0.98); for (let j = 0; j < 4; j++) cn.push(0, 1, 0); ci.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    card.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3)); card.setAttribute("uv", new THREE.Float32BufferAttribute(cu, 2)); card.setAttribute("normal", new THREE.Float32BufferAttribute(cn, 3)); card.setIndex(ci); }
  const mat = leafMat("tuft", { sway: 1.6, color: "#d6dcc4" });
  const mesh = new THREE.InstancedMesh(card, mat, N); mesh.receiveShadow = !isTouch;
  mesh.frustumCulled = false; mesh.count = 0;
  scene.add(mesh);
  const spots = [];
  seed = 31;
  for (let i = 0; i < N; i++) { const r = Math.sqrt(rnd()) * R, a = rnd() * Math.PI * 2; spots.push([Math.cos(a) * r, Math.sin(a) * r, (0.55 + rnd() * 0.75) * (1 - (r / R) * 0.35), rnd() * 6.28]); }
  let cx = Infinity, cz = Infinity;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  return {
    mesh,
    update(x, z, heightAt, allowed, enabled) {
      mesh.visible = enabled;
      if (!enabled) return;
      const step = 120, gx = Math.round(x / step) * step, gz = Math.round(z / step) * step;
      if (gx === cx && gz === cz) return;
      cx = gx; cz = gz;
      let n = 0;
      for (const [ox, oz, s, rot] of spots) {
        // fixed world grid so tufts don't slide as you walk
        const wx = Math.round((gx + ox) / 7) * 7, wz = Math.round((gz + oz) / 7) * 7;
        if (!allowed(wx, wz)) continue;
        e.set(0, rot, 0); q.setFromEuler(e); sc.set(s, s * (0.8 + ((wx * 7 + wz * 13) % 5) * 0.1), s);
        p.set(wx, heightAt(wx, wz), wz); m4.compose(p, q, sc); mesh.setMatrixAt(n++, m4);
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- asphalt roads ----------
// Each highway/road path becomes a ribbon of real road (lane lines, worn edges) lying on the
// ground, cut into pieces ~1500 units long so far pieces can be culled.
const roadMats = {};
// a wide highway: lanes each way with dashed lines, solid edges, and a planted median between kerbs
function wideRoad(kind, renderer) {
  const W = 1024, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), n = kind === "six" ? 3 : 2, un = kind === "six" ? 440 : kind === "four" ? 290 : 268, k = W / un, med = kind === "deck" ? 0 : kind === "six" ? 28 : 24, sh = 8, lane = (un / 2 - med / 2 - sh) / n; seed = 47;
  g.fillStyle = "#4a4b4e"; g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.12 * rnd()})` : `rgba(255,255,255,${0.08 * rnd()})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2); }
  // tyre-darkened wheel tracks
  for (const s of [-1, 1]) for (let q = 0; q < n; q++) for (const w of [-0.24, 0.24]) { const x = W / 2 + s * (med / 2 + lane * (q + 0.5 + w)) * k; const gr = g.createLinearGradient(x - 26, 0, x + 26, 0); gr.addColorStop(0, "rgba(20,20,22,0)"); gr.addColorStop(0.5, "rgba(20,20,22,0.28)"); gr.addColorStop(1, "rgba(20,20,22,0)"); g.fillStyle = gr; g.fillRect(x - 26, 0, 52, H); }
  g.fillStyle = "rgba(245,245,240,0.88)"; for (const s of [-1, 1]) { g.fillRect(W / 2 + s * (un / 2 - sh) * k - 5, 0, 10, H); for (let q = 1; q < n; q++) g.fillRect(W / 2 + s * (med / 2 + lane * q) * k - 5, 0, 10, H * 0.42); }
  if (med) { g.fillStyle = "#6d7a45"; g.fillRect(W / 2 - med / 2 * k, 0, med * k, H); for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(40,70,25,0.45)" : "rgba(150,120,70,0.4)"; g.fillRect(W / 2 + (rnd() - 0.5) * med * k, rnd() * H, 3, 3); } for (const s of [-1, 1]) for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? "#1d1d1f" : "#e9b51e"; g.fillRect(W / 2 + s * med / 2 * k - 6, q * H / 8, 12, H / 8); } }
  else { g.fillStyle = "rgba(250,210,60,0.95)"; g.fillRect(W / 2 - 13, 0, 8, H); g.fillRect(W / 2 + 5, 0, 8, H); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const m = new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.userData.shared = true; surface(m, "asphalt", { size: 105, k: 0.85, n: 0.7 }); return (roadMats[kind] = m);
}
function roadMat(kind, renderer) {
  if (roadMats[kind]) return roadMats[kind];
  if (kind === "six" || kind === "four" || kind === "deck") return wideRoad(kind, renderer);
  const c = document.createElement("canvas"); c.width = 128; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = kind === "hw" ? "#4b4c4f" : "#56575a"; g.fillRect(0, 0, 128, 256);
  seed = kind === "hw" ? 41 : 43;
  for (let i = 0; i < 2600; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.12 * rnd()})` : `rgba(255,255,255,${0.08 * rnd()})`; g.fillRect(rnd() * 128, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
  // worn, dusty edges
  const e = g.createLinearGradient(0, 0, 128, 0);
  e.addColorStop(0, "rgba(150,120,80,0.55)"); e.addColorStop(0.07, "rgba(150,120,80,0)"); e.addColorStop(0.93, "rgba(150,120,80,0)"); e.addColorStop(1, "rgba(150,120,80,0.55)");
  g.fillStyle = e; g.fillRect(0, 0, 128, 256);
  if (kind === "hw") {
    g.fillStyle = "rgba(245,245,240,0.85)"; g.fillRect(9, 0, 3, 256); g.fillRect(116, 0, 3, 256);
    g.fillStyle = "rgba(250,210,60,0.9)"; g.fillRect(62, 0, 4, 120);
  } else {
    g.fillStyle = "rgba(245,245,240,0.6)"; g.fillRect(62, 0, 3, 90);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const m = new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.userData.shared = true;
  surface(m, "asphalt", { size: 105, k: 0.85, n: 0.7 });
  return (roadMats[kind] = m);
}
export function buildRoadRibbons(paths, groundY, renderer) {
  const out = [];
  paths.forEach((pth, pi) => {
    // densify so the ribbon follows the ground
    const P = [];
    for (let i = 0; i < pth.pts.length - 1; i++) {
      const [x1, y1] = pth.pts[i], [x2, y2] = pth.pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 90));
      for (let k = 0; k < n; k++) P.push([x1 + (x2 - x1) * (k / n), y1 + (y2 - y1) * (k / n)]);
    }
    P.push(pth.pts[pth.pts.length - 1]);
    const hw = pth.w / 2, mat = roadMat(pth.kind || (pth.w >= 400 ? "six" : pth.w >= 250 ? "four" : pi === 0 || pth.w >= 130 ? "hw" : "lane"), renderer);
    let dist = 0;
    const PIECE = 16;
    for (let s0 = 0; s0 < P.length - 1; s0 += PIECE) {
      const s1 = Math.min(P.length - 1, s0 + PIECE);
      const cx = (P[s0][0] + P[s1][0]) / 2, cz = (P[s0][1] + P[s1][1]) / 2;
      const pos = [], uv = [], idx = [];
      for (let i = s0; i <= s1; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const nx = -dz, nz = dx, [x, z] = P[i];
        if (i > s0) dist += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        for (const side of [-1, 1]) {
          const px = x + nx * hw * side, pz = z + nz * hw * side;
          pos.push(px - cx, groundY(px, pz) + 1.4, pz - cz);
          uv.push(side < 0 ? 0 : 1, dist / 170);
        }
        if (i < s1) { const k = (i - s0) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geom.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geom.setIndex(idx); geom.computeVertexNormals();
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(cx, 0, cz); mesh.receiveShadow = true;
      mesh.userData.road = true;
      out.push(mesh);
      dist -= 0; // continue distance into the next piece
    }
  });
  return out;
}
