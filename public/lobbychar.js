/* Your character on the home screen: standing on a little stage, breathing and turning; drag
   to spin. Shows what you're wearing (with your own colours) and the gun in your hand. */
import * as THREE from "three";
import { buildPerson, animatePerson } from "./person3d.js";

// a Kerala evening behind the character: sunset sky, backwater, far palms and a houseboat
function backdrop(scene) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const g = c.getContext("2d"), H = 300;
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#27567a"); sky.addColorStop(0.55, "#e59a5c"); sky.addColorStop(1, "#ffd99a"); g.fillStyle = sky; g.fillRect(0, 0, 1024, H);
  g.fillStyle = "#fff2c4"; g.beginPath(); g.arc(660, 248, 34, 0, 7); g.fill();
  const wat = g.createLinearGradient(0, H, 0, 512); wat.addColorStop(0, "#e8b27a"); wat.addColorStop(0.4, "#3f7f8c"); wat.addColorStop(1, "#1d4a58"); g.fillStyle = wat; g.fillRect(0, H, 1024, 212);
  g.fillStyle = "rgba(255,240,196,0.5)"; for (let k = 0; k < 16; k++) g.fillRect(660 - 40 + (k * 37) % 50 - k * 2, H + 6 + k * 11, 40 + k * 3, 3);
  g.fillStyle = "#1c4030"; g.beginPath(); g.moveTo(0, H + 4); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, H - 14 - Math.abs(Math.sin(x / 70)) * 16); g.lineTo(1024, H + 4); g.fill();
  g.strokeStyle = "#173528"; g.lineCap = "round";
  const palm = (x, y, h, l) => { g.lineWidth = h / 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.2, y - h * 0.5, x + l, y - h); g.stroke(); g.lineWidth = h / 34; for (let k = 0; k < 9; k++) { const a = Math.PI + (k / 8) * Math.PI, r = h * 0.36; g.beginPath(); g.moveTo(x + l, y - h); g.quadraticCurveTo(x + l + Math.cos(a) * r * 0.6, y - h + Math.sin(a) * r * 0.75, x + l + Math.cos(a) * r, y - h + Math.sin(a) * r * 0.3 + r * 0.32); g.stroke(); } };
  for (const [x, h, l] of [[60, 180, 26], [150, 120, -14], [250, 150, 20], [350, 100, -10], [440, 170, -24], [560, 110, 14], [760, 160, 24], [850, 110, -12], [930, 190, -28]]) palm(x, H, h, l);
  g.fillStyle = "#5a3820"; g.beginPath(); g.moveTo(500, H + 34); g.quadraticCurveTo(570, H + 62, 650, H + 28); g.lineTo(630, H + 46); g.lineTo(520, H + 48); g.fill();
  g.fillStyle = "#b98a4a"; g.beginPath(); g.moveTo(522, H + 38); g.quadraticCurveTo(570, H - 8, 625, H + 36); g.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 750), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(0, 90, -800); scene.add(m);
}

export function createLobbyChar(canvas, getLook) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  // stand back far enough that the whole person fits, in a tall card or a wide one
  const frame = () => { const d = Math.max(118, 78 / Math.max(0.3, camera.aspect)) / 2 / Math.tan(Math.PI / 12); camera.position.set(0, 66, d); camera.lookAt(0, 47, 0); };
  frame();
  backdrop(scene);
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
    person = buildPerson(L.outfit, "#e63946", L.extras || "", { noCompact: true, hi: true });
    fig.add(person);
    scene.add(fig);
  };
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!canvas.offsetParent) return;                 // hidden (in a game): don't draw
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); frame(); }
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
