/* The camera's finishing touches on a computer: soft shade in corners and under things (ambient
   occlusion), a little glow round bright light, film-like contrast. Phones draw directly. */
import * as THREE from "three";
let comp = null, parts = null, loading = false, ok = true, W = 0, H = 0, PR = 0;
export const post = { on: true };
async function load(renderer, scene, camera) {
  loading = true;
  try {
    const [{ EffectComposer }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { N8AOPass }] = await Promise.all([
      import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js"), import("three/addons/postprocessing/ShaderPass.js"), import("n8ao")]);
    const s = renderer.getSize(new THREE.Vector2());
    const c = new EffectComposer(renderer), ao = new N8AOPass(scene, camera, s.x, s.y);
    Object.assign(ao.configuration, { aoRadius: 42, distanceFalloff: 1.0, intensity: 2.6, halfRes: true, gammaCorrection: false, screenSpaceRadius: false });
    ao.configuration.color = new THREE.Color("#0a0f18"); ao.setQualityMode("Performance"); if (ao.beautyRenderTarget) ao.beautyRenderTarget.samples = 4;
    const bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.16, 0.55, 0.95);
    const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.94); c = mix(c, c * c * (3.0 - 2.0 * c), 0.28); c += mix(vec3(-0.004, 0.0, 0.010), vec3(0.014, 0.006, -0.012), l);
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.34; gl_FragColor = vec4(c, 1.0); }` });
    // one broken pixel must never spread through the glow and black out the picture
    const clean = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: grade.material.vertexShader, fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bvec4 b = isnan(c); if (b.x || b.y || b.z || isinf(c.x) || isinf(c.y) || isinf(c.z)) c = vec4(0.2, 0.2, 0.2, 1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 40.0), 1.0); }" });
    c.addPass(ao); c.addPass(clean); c.addPass(bloom); c.addPass(new OutputPass()); c.addPass(grade);
    parts = { ao, bloom }; comp = c; W = 0;
  } catch (e) { ok = false; console.warn("finishing effects off:", e.message); }
  loading = false;
}
export function draw(renderer, scene, camera, want) {
  if (!want || !ok || !post.on) { renderer.render(scene, camera); return; }
  if (!comp) { if (!loading) load(renderer, scene, camera); renderer.render(scene, camera); return; }
  const s = renderer.getSize(_v), pr = renderer.getPixelRatio();
  if (s.x !== W || s.y !== H || pr !== PR) { W = s.x; H = s.y; PR = pr; comp.setPixelRatio(pr); comp.setSize(W, H); parts.bloom.setSize(W * pr / 2, H * pr / 2); if (parts.ao.beautyRenderTarget) parts.ao.beautyRenderTarget.samples = 4; }
  parts.ao.camera = camera; comp.render();
}
const _v = new THREE.Vector2();
