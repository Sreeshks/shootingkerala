/* Monsoon storms: forked lightning bolts that flicker down from the clouds, and the sounds of
   the rain and the thunder. Sounds are made on the fly; if public/audio/rain.ogg (or .mp3) and
   thunder1/2/3.ogg are present they are used instead. */
import * as THREE from "three";

const coreMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 1, depthWrite: false, fog: false });
const glowMat = new THREE.MeshBasicMaterial({ color: "#9fc4ff", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

function seg(a, b, r) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, 4, 1, true);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}
function merge(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3); let o = 0; const idx = [];
  for (const g of geos) { const gi = g.index ? g.index.array : null, base = o / 3; pos.set(g.attributes.position.array, o); if (gi) for (const i of gi) idx.push(base + i); o += g.attributes.position.array.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.BufferAttribute(pos, 3)); m.setIndex(idx); return m;
}
// a jagged bolt with side branches, from the cloud base down to (x, ground, z)
export function makeBolt(x, gy, z, top = 2600) {
  const core = [], glow = [];
  const walk = (from, to, steps, jag, r, branchP) => {
    let p = from.clone();
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, q = new THREE.Vector3().lerpVectors(from, to, t);
      if (i < steps) { q.x += (Math.random() - 0.5) * jag; q.z += (Math.random() - 0.5) * jag; q.y += (Math.random() - 0.5) * jag * 0.3; }
      core.push(seg(p, q, r)); glow.push(seg(p, q, r * 7));
      if (Math.random() < branchP && i < steps - 2) {
        const end = q.clone().add(new THREE.Vector3((Math.random() - 0.5) * 900, -300 - Math.random() * 600, (Math.random() - 0.5) * 900));
        walk(q, end, 5, jag * 0.7, r * 0.55, 0);
      }
      p = q;
    }
  };
  walk(new THREE.Vector3(x + (Math.random() - 0.5) * 600, gy + top, z + (Math.random() - 0.5) * 600), new THREE.Vector3(x, gy, z), 16, 260, 5, 0.25);
  const g = new THREE.Group();
  const c = new THREE.Mesh(merge(core), coreMat.clone()), w = new THREE.Mesh(merge(glow), glowMat.clone());
  c.frustumCulled = w.frustumCulled = false; c.renderOrder = w.renderOrder = 15;
  g.add(w, c);
  return g;
}

// ---------- sound ----------
let rainNode = null, rainGain = null, rainFile = null, thunderFiles = null, triedFiles = false;
function noiseBuffer(ctx, secs, brown) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return b;
}
async function loadFiles(ctx) {
  triedFiles = true;
  const get = async (names) => { for (const n of names) { try { const r = await fetch(`/audio/${n}`); if (r.ok) return await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* not there */ } } return null; };
  rainFile = await get(["rain.ogg", "rain.mp3"]);
  thunderFiles = (await Promise.all(["thunder1", "thunder2", "thunder3"].map((n) => get([n + ".ogg", n + ".mp3"])))).filter(Boolean);
}
// keep the rain sound at level v (0..1)
export function setRainSound(ctx, v, out) {
  if (!ctx) return;
  if (!triedFiles) loadFiles(ctx);
  if (v < 0.01 && !rainNode) return;
  if (!rainNode) {
    rainGain = ctx.createGain(); rainGain.gain.value = 0; rainGain.connect(out || ctx.destination);
    const src = ctx.createBufferSource(); src.loop = true;
    if (rainFile) { src.buffer = rainFile; src.connect(rainGain); }
    else {
      // hiss of rain on leaves and tin roofs: white noise, band-limited, with a slow swell
      src.buffer = noiseBuffer(ctx, 4, false);
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 500;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 5200;
      const pk = ctx.createBiquadFilter(); pk.type = "peaking"; pk.frequency.value = 2400; pk.gain.value = 5; pk.Q.value = 0.7;
      src.connect(hp).connect(lp).connect(pk).connect(rainGain);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 0.25; lfo.connect(lg).connect(rainGain.gain); lfo.start();
    }
    src.start(); rainNode = src;
  }
  rainGain.gain.setTargetAtTime(v * (rainFile ? 0.7 : 0.16), ctx.currentTime, 0.8);
}
// a thunder clap: near ones crack, far ones rumble long and low
export function thunder(ctx, dist, out) {
  if (!ctx) return;
  const t0 = ctx.currentTime, near = Math.max(0, 1 - dist / 6000);
  const dest = out || ctx.destination;
  if (thunderFiles && thunderFiles.length) {
    const src = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    src.buffer = thunderFiles[Math.floor(Math.random() * thunderFiles.length)];
    lp.type = "lowpass"; lp.frequency.value = 600 + near * 6000; g.gain.value = 0.25 + near * 0.6;
    src.connect(lp).connect(g).connect(dest); src.start(); return;
  }
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 6, true);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
  lp.frequency.setValueAtTime(300 + near * 2200, t0); lp.frequency.exponentialRampToValueAtTime(90, t0 + 4.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.35 + near * 0.6, t0 + (near > 0.6 ? 0.03 : 0.4));
  g.gain.exponentialRampToValueAtTime(0.18 + near * 0.2, t0 + 1.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.5);
  src.connect(lp).connect(g).connect(dest); src.start(t0); src.stop(t0 + 6);
  if (near > 0.5) {
    // the crack
    const c = ctx.createBufferSource(); c.buffer = noiseBuffer(ctx, 0.4, false);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1500;
    const cg = ctx.createGain(); cg.gain.setValueAtTime(0.5 * near, t0); cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    c.connect(hp).connect(cg).connect(dest); c.start(t0);
  }
}
