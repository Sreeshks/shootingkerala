/* Runs the trains on the clock (shared/map.js knows where each one is at any second), slides the
   doors, and puts you on a seat inside: Kerala Express, Kochi Metro and the aeroplane cabin. */
import * as THREE from "three";
import { destBoards, buildRailTrain, buildMetroTrain, metroDoors, buildCabin, rideLoad, RAIL_SEAT, METRO_SEAT, CABIN_SEAT } from "./train3d.js";

const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
export function createTrains(MAP, SK, parent) {
  const pool = { rail: [], metro: [] }; let secBase = null, load = null, inside = null, cabin = null;
  const live = { ride: null, sec: 0, pose: null };
  // a clock that never jumps: it follows the server's time slowly
  live.clock = (serverMs) => { const p = performance.now(), want = serverMs - p; if (secBase == null || Math.abs(want - secBase) > 1500) secBase = want; else secBase += (want - secBase) * 0.01; return (live.sec = (secBase + p) / 1000); };
  const get = (kind, i) => pool[kind][i] || (pool[kind][i] = kind === "rail" ? buildRailTrain(i) : buildMetroTrain(i));
  const point = (kind, s, side) => { if (kind === "rail") return SK.railAt(MAP, s, side); const p = SK.metroAt(MAP.metro, s); return { x: p.x + Math.sin(p.h) * 45 * side, y: p.y - Math.cos(p.h) * 45 * side, h: p.h }; };
  function place(kind, g, q) {
    for (const c of g.userData.cars) { const o = q.s + c.userData.off * q.dir, b = c.userData.len * 0.31 * q.dir, f = point(kind, o + b, q.side), r = point(kind, o - b, q.side), yf = kind === "rail" ? SK.heightAt(MAP, f.x, f.y) + 11.5 : MAP.metro.H - 37, yr = kind === "rail" ? SK.heightAt(MAP, r.x, r.y) + 11.5 : yf; c.position.set((f.x + r.x) / 2, (yf + yr) / 2, (f.y + r.y) / 2); c.rotation.set(0, -Math.atan2(f.y - r.y, f.x - r.x), Math.atan2(yf - yr, Math.hypot(f.x - r.x, f.y - r.y))); c.rotation.order = "YZX"; }
  }
  // ride: null or { kind: "rail" | "metro", i }
  live.tick = (sec, me, ride, snd) => {
    let hum = 0;
    for (const kind of ["rail", "metro"]) { const N = kind === "rail" ? SK.RAIL.N : SK.METRO.N, far = isTouch ? 3200 : kind === "rail" ? 6500 : 5200;
      for (let i = 0; i < N; i++) {
        const q = kind === "rail" ? SK.railPose(MAP, i, sec) : SK.metroPose(MAP.metro, i, sec), p = point(kind, q.s, q.side), d = Math.hypot(p.x - me.x, p.y - me.y), mine = ride && ride.kind === kind && ride.i === i; let g = pool[kind][i];
        if (d > far && !mine) { if (g && g.parent) parent.remove(g); continue; }
        g = get(kind, i); if (!g.parent) parent.add(g); place(kind, g, q); if (kind === "rail" && g.userData.to !== q.dir) { g.userData.to = q.dir; destBoards(g, q.dir, MAP.stations[q.dir > 0 ? MAP.stations.length - 1 : 0]); }
        if (kind === "metro") { const o = q.at >= 0 ? Math.min(1, (SK.METRO.DWELL - q.left) / 1.4, q.left / 1.4) : 0; metroDoors(g, Math.max(0, o), q.side); }
        for (const c of g.userData.cars) { const near = Math.hypot(c.position.x - me.x, c.position.z - me.y) < (isTouch ? 900 : 1900); if (c.userData.px) c.userData.px.visible = near && c.userData.px.geometry.index != null && c !== inside; if (c.userData.inside) c.userData.inside.visible = near || d < 2600; }
        hum = Math.max(hum, (0.25 + q.v / 900) * Math.max(0, 1 - d / 1700) * (q.v > 5 ? 1 : 0.25)); if (mine) { live.pose = q; hum = 0.35 + q.v / 1600; }
        const st = kind === "rail" ? MAP.stations : MAP.metro.stations; if (d < 2200 && g.userData.was !== undefined && g.userData.was !== q.at) snd(q.at >= 0 ? "arrive" : "leave", kind, st[q.at >= 0 ? q.at : g.userData.was], mine, p); g.userData.was = q.at;
      } }
    if (snd) snd("hum", hum);
    // our own seat
    const car = ride ? pool[ride.kind][ride.i].userData.cars[ride.kind === "rail" ? 2 : 1] : null;
    if (car !== inside) { if (load && load.parent) load.parent.remove(load); inside = car; if (car) { load = rideLoad(ride.kind); car.add(load); car.userData.px.visible = false; } }
    live.ride = ride;
  };
  const v = new THREE.Vector3(), e = new THREE.Euler();
  live.seat = (out) => { const S = live.ride.kind === "rail" ? RAIL_SEAT : METRO_SEAT; inside.updateMatrixWorld(true); out.set(S.x, S.y + 25, S.z - 2).applyMatrix4(inside.matrixWorld); return -inside.rotation.y; };
  live.centre = (out) => out.copy(inside.position);
  // the aeroplane: a cabin that moves with it
  live.cabin = (q, out) => { if (!cabin) cabin = buildCabin(); if (!cabin.parent) parent.add(cabin); cabin.position.set(q.x, q.alt + 34, q.y); e.set(0, -q.h, q.pitch || 0, "YZX"); cabin.rotation.copy(e); cabin.updateMatrixWorld(true); if (out) out.copy(v.set(CABIN_SEAT.x, CABIN_SEAT.y + 25, CABIN_SEAT.z - 1).applyMatrix4(cabin.matrixWorld)); return q.h; };
  live.cabinOff = () => { if (cabin && cabin.parent) parent.remove(cabin); };
  return live;
}
