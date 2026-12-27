/* Your character on the home screen: standing on a little stage, breathing and turning; drag
   to spin. Shows what you're wearing (with your own colours) and the gun in your hand. */
import * as THREE from "three";
import { buildPerson, buildGun, animatePerson } from "./person3d.js";

export function createLobbyChar(canvas, getLook) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  camera.position.set(0, 60, 175); camera.lookAt(0, 48, 0);
  scene.add(new THREE.HemisphereLight("#fff4dc", "#41613a", 1.25));
  const key = new THREE.DirectionalLight("#ffe7c2", 2.1); key.position.set(90, 170, 140); scene.add(key);
  const rim = new THREE.DirectionalLight("#9fd3ff", 1.1); rim.position.set(-120, 90, -120); scene.add(rim);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(52, 58, 8, 48), new THREE.MeshStandardMaterial({ color: "#b5653f", roughness: 0.85 }));
  base.position.y = -4; scene.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(55, 1.6, 8, 64), new THREE.MeshStandardMaterial({ color: "#e6bf5a", metalness: 0.7, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.4; scene.add(ring);
  let fig = null, person = null, key0 = "", yaw = 0.5, drag = null, t = 0, raf = 0, last = performance.now();
  canvas.addEventListener("pointerdown", (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.015; drag = e.clientX; } });
  canvas.addEventListener("pointerup", () => (drag = null));
  const rebuild = () => {
    const L = getLook(), k = JSON.stringify(L);
    if (k === key0) return; key0 = k;
    if (fig) scene.remove(fig);
    fig = new THREE.Group();
    person = buildPerson(L.outfit, "#e63946", L.extras || "", { noCompact: true });
    fig.add(person);
    if (L.weapon && L.weapon !== "kai") fig.add(buildGun(L.weapon));
    scene.add(fig);
  };
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!canvas.offsetParent) return;                 // hidden (in a game): don't draw
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    rebuild();
    if (fig) {
      if (drag == null) yaw += dt * 0.35;
      fig.rotation.y = yaw;
      fig.position.y = Math.sin(t * 1.6) * 0.6;
      if (person) animatePerson(person, t * 2, false, false, dt);
    }
    renderer.render(scene, camera);
  };
  loop();
  return { refresh: () => { key0 = ""; }, stop: () => cancelAnimationFrame(raf) };
}
