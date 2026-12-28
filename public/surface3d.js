/* Photo surfaces: plaster, laterite, clay tiles, asphalt, wood, rock, grass and soil laid over
   the game's own colours. The picture is placed by where a wall or roof stands in the world, so
   nothing needs unwrapping and neighbouring walls match. Also the sky's light for shiny things. */
import * as THREE from "three";

const isTouch = matchMedia("(pointer: coarse)").matches;
export const lite = { on: false };
const AVG = { hedge: [0.0501, 0.145, 0.012], tea: [0.0681, 0.1758, 0.0117], thatch: [0.2796, 0.17, 0.0577], asphalt: [0.0712, 0.0704, 0.0744], bark: [0.1262, 0.1039, 0.0608], concrete: [0.411, 0.376, 0.3347], grass: [0.0664, 0.0927, 0.0183], laterite: [0.155, 0.032, 0.0143], plaster: [0.2765, 0.2509, 0.1995], rock: [0.2283, 0.1536, 0.0941], rooftile: [0.2989, 0.0853, 0.0333], soil: [0.35, 0.2262, 0.1355], stone: [0.449, 0.3468, 0.1964], wood: [0.2243, 0.1713, 0.1407] };
const px = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const blankN = px(128, 128, 255), pics = new Map(), loader = new THREE.TextureLoader();
export function pic(name) {
  if (pics.has(name)) return pics.get(name);
  const a = AVG[name], s = (v) => Math.round(255 * Math.pow(v, 1 / 2.2)), blank = px(s(a[0]), s(a[1]), s(a[2])); blank.colorSpace = THREE.SRGBColorSpace;
  const e = { map: { value: blank }, nor: { value: blankN }, avg: { value: new THREE.Vector3(...a) } }; pics.set(name, e);
  const set = (u, url, srgb) => loader.load(url, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = isTouch ? 2 : 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.userData = { shared: true }; u.value = t; });
  set(e.map, `/tex/${name}${isTouch ? ".s" : ""}.webp`, true); if (!isTouch) set(e.nor, `/tex/${name}_n.webp`, false);
  return e;
}
const VERT = `
  vSP = transformed; vSN = objectNormal;
  #ifdef USE_INSTANCING
    vSP = (instanceMatrix * vec4(vSP, 1.0)).xyz; vSN = mat3(instanceMatrix) * vSN;
  #endif
  vSP = (modelMatrix * vec4(vSP, 1.0)).xyz; vSN = mat3(modelMatrix) * vSN;`;
const UV = `
  #ifdef FLAT_SHADED
  vec3 sN = cross(dFdx(vSP), dFdy(vSP)); sN = floor(sN / max(length(sN), 1e-9) * 24.0 + 0.5); sN = dot(sN, sN) > 0.5 ? normalize(sN) : vec3(0.0, 1.0, 0.0);
  #else
  vec3 sN = dot(vSN, vSN) > 1e-8 ? normalize(vSN) : vec3(0.0, 1.0, 0.0);
  #endif
  vec3 sT = abs(sN.y) > 0.985 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(sN.z, 0.0, -sN.x)); vec3 sB = cross(sN, sT);
  if (abs(sN.y) > 0.985) sB = vec3(0.0, 0.0, -1.0);
  vec3 sP = vSP - floor(vSP / (sSize * 8.0)) * sSize * 8.0;   // measured from near by: far from the origin a float is too coarse
  vec2 sUV = vec2(dot(sP, sT), dot(sP, sB)) / sSize;`;
// mode "mul": the picture's light and dark over the surface's own colour; "rep": the picture itself
export function surface(m, name, o = {}) {
  if (m.userData.surf) return m;
  m.userData.surf = name;
  const e = pic(name), size = { value: o.size || 100 }, k = { value: o.k ?? 0.8 }, nk = { value: o.n ?? 0.9 }, rep = o.mode === "rep";
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, { sMap: e.map, sNor: e.nor, sAvg: e.avg, sSize: size, sK: k, sNk: nk });
    sh.vertexShader = "varying vec3 vSP, vSN;\n" + (sh.vertexShader.includes("#include <beginnormal_vertex>") ? sh.vertexShader : sh.vertexShader).replace("#include <project_vertex>", "#include <project_vertex>" + VERT);
    sh.fragmentShader = "varying vec3 vSP, vSN; uniform sampler2D sMap, sNor; uniform vec3 sAvg; uniform float sSize, sK, sNk;\n" + sh.fragmentShader
      .replace("#include <map_fragment>", (rep ? "" : "#include <map_fragment>") + UV + `
  { vec3 t = texture2D(sMap, sUV).rgb; ${rep ? "diffuseColor.rgb *= t;" : "diffuseColor.rgb *= mix(vec3(1.0), clamp(vec3(dot(t, vec3(0.333)) / dot(sAvg, vec3(0.333))), 0.0, 2.2), sK);"}
    ${o.stain && !isTouch ? "float st = texture2D(sMap, vec2(sUV.x * 0.9, sUV.y * 0.06)).g / sAvg.g; diffuseColor.rgb *= mix(1.0, clamp(st, 0.55, 1.15), 0.5 * (1.0 - abs(sN.y)));" : ""} }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>" + (isTouch ? "" : `
  { vec3 q = texture2D(sNor, sUV).xyz * 2.0 - 1.0; q.xy *= sNk; vec3 wn = normalize(sT * q.x + sB * q.y + sN * max(q.z, 0.2));
    normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz) ; if (dot(normal, normalize(vViewPosition)) < -0.35) normal = -normal; }`));
  };
  const pk = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => "";
  const base = prev && prev !== THREE.Material.prototype.onBeforeCompile ? pk() : "";
  m.customProgramCacheKey = () => `${base}|surf${rep ? 1 : 0}${o.stain ? 1 : 0}`;
  m.needsUpdate = true;
  return m;
}
// the painted ground map tells what is where; pictures of real grass and soil show it up close
export function photoGround(m) {
  const g = pic("grass"), d = pic("soil");
  m.onBeforeCompile = (sh) => {
    if (m.userData.lite) {      // Lite graphics: one picture of grass, natural greens, nothing else
      Object.assign(sh.uniforms, { gMap: g.map, gAvg: g.avg });
      sh.vertexShader = "varying vec3 vSP;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = "varying vec3 vSP; uniform sampler2D gMap; uniform vec3 gAvg;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
  { vec3 c = diffuseColor.rgb; float gg = smoothstep(0.02, 0.10, c.g - max(c.r, c.b)); vec3 t = texture2D(gMap, vSP.xz / 90.0).rgb;
    diffuseColor.rgb = mix(c * vec3(0.92, 0.88, 0.84), mix(gAvg * 1.05, t, 0.8) * mix(1.0, dot(c, vec3(0.33)) / 0.17, 0.45), gg); }`);
      return;
    }
    Object.assign(sh.uniforms, { gMap: g.map, gNor: g.nor, dMap: d.map, gAvg: g.avg, dAvg: d.avg });
    sh.vertexShader = "varying vec3 vSP;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = "varying vec3 vSP; uniform sampler2D gMap, gNor, dMap; uniform vec3 gAvg, dAvg; float gGreen, gNear;\n" + sh.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
  {
    vec3 c = diffuseColor.rgb; float dist = length(vSP - cameraPosition);
    gGreen = smoothstep(0.02, 0.10, c.g - max(c.r, c.b)); gNear = 1.0 - smoothstep(500.0, 2600.0, dist);
    vec2 p = vSP.xz;
    vec2 q = vec2(p.x * 0.819 - p.y * 0.574, p.x * 0.574 + p.y * 0.819);
    vec3 big = texture2D(dMap, q / 1900.0).rgb / dAvg, mid = texture2D(gMap, q / 430.0).rgb / gAvg;
    vec3 gr = texture2D(gMap, p / 74.0).rgb;
    ${isTouch ? "" : "gr = mix(gr, texture2D(gMap, q / 117.0).rgb, 0.45);"}
    vec3 so = texture2D(dMap, p / 150.0).rgb / dAvg;
    float patchy = clamp((big.r - 0.98) * 2.6 + (mid.g - 1.0) * 0.5, 0.0, 1.0);
    vec3 lawn = mix(gAvg * mix(0.95, 1.12, big.g * 0.5), gr * 1.05, 0.25 + 0.75 * gNear) * mix(1.0, dot(c, vec3(0.33)) / 0.17, 0.45);
    lawn = mix(lawn, lawn * vec3(1.55, 1.12, 0.9), patchy * 0.55);                       // sun-dried patches
    lawn = mix(lawn, vec3(0.19, 0.105, 0.05) * so, patchy * patchy * 0.55 * (0.35 + 0.65 * gNear));   // red earth showing through
    vec3 bare = c * mix(vec3(1.0), so, 0.9 * (0.3 + 0.7 * gNear)) * vec3(0.92, 0.88, 0.84);
    diffuseColor.rgb = mix(bare, lawn, gGreen);
  }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>" + (isTouch ? "" : `
  { vec3 n1 = texture2D(gNor, vSP.xz / 74.0).xyz * 2.0 - 1.0; float w = gNear * gGreen * 0.55;
    normal = normalize(normal + (viewMatrix * vec4(n1.x * w, 0.0, -n1.y * w, 0.0)).xyz); }`));
  };
  m.customProgramCacheKey = () => (m.userData.lite ? "ground-lite" : "ground-photo");
  m.needsUpdate = true;
  return m;
}

// ---------- light from the sky itself, for paint, glass, metal and skin ----------
let pm = null, envRT = null, envAt = -1e9, envKey = "";
export function skyLight(renderer, scene, sky, now) {
  const u = sky.uni, key = [u.top.value, u.horizon.value].map((c) => c.getHexString().replace(/(.)./g, "$1")).join() + (u.sunVis.value > 0.5 ? 1 : 0) + Math.round(u.sunDir.value.y * 5);
  if (key === envKey || now - envAt < (isTouch ? 20000 : 6000)) return;
  envKey = key; envAt = now;
  pm = pm || new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene(), dome = new THREE.Mesh(sky.dome.geometry, sky.dome.material); dome.scale.setScalar(50); dome.frustumCulled = false; s.add(dome);
  const g = new THREE.Mesh(new THREE.CircleGeometry(49, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color("#5b5a3c").multiplyScalar(0.25 + u.horizon.value.g) })); g.rotation.x = -Math.PI / 2; g.position.y = -2; s.add(g);
  const old = envRT, tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  envRT = pm.fromScene(s, 0.01, 0.5, 100); renderer.toneMapping = tm;
  scene.environment = envRT.texture; scene.environmentIntensity = 0.55;
  g.geometry.dispose(); g.material.dispose(); if (old) old.dispose();
}
// smooth car paint; one material per colour
const paints = new Map();
export function carPaint(color) {
  if (!paints.has(color)) { const m = isTouch ? new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.28, envMapIntensity: 1.5 }) : new THREE.MeshPhysicalMaterial({ color, metalness: 0.2, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5 }); m.userData.shared = true; paints.set(color, m); }
  return paints.get(color);
}
