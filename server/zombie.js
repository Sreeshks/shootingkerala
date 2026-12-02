"use strict";
/* Zombie Kerala: co-op survival at night. Everyone (with ally bots) fights waves of zombies.
   Walkers are slow, runners are quick and weak, and the big "Thadiyan" hits hard and soaks bullets.
   Players never hurt each other. A fallen player gets back up after 12 s; if everyone is down at
   once, the night is over and the waves survived decide the score. */
const SK = require("../shared/map.js");
const { Room } = require("./room.js");
const { C, WEAPONS } = SK;

const Z = {
  BREAK_MS: 9000,
  FIRST_BREAK_MS: 6000,
  RESPAWN_MS: 12000,
  R: 17,
  KINDS: {
    walker: { hp: 60, speed: 0.5, dmg: 7, cd: 1000, coins: 2, points: 50 },
    runner: { hp: 34, speed: 0.95, dmg: 6, cd: 650, coins: 3, points: 70 },
    big: { hp: 340, speed: 0.42, dmg: 22, cd: 1200, coins: 12, points: 250, r: 26 },
  },
  WAVE_BONUS: 10,
  VIEW: 2000,
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class ZombieRoom extends Room {
  constructor(code, opts) {
    super(code, { ...opts, teams: false });
    this.mode = "zombie";
    this.botTarget = 3;
  }

  startMatch() {
    super.startMatch();
    this.mode = "zombie";
    this.phaseEndsAt = Infinity;
    this.zombies = [];
    this.wave = 0;
    this.waveState = "break";
    this.breakEndsAt = Date.now() + Z.FIRST_BREAK_MS;
    this.toSpawn = 0;
    this.nextSpawnAt = 0;
    this.best = this.best || 0;
  }

  // players stay together: spawn next to living teammates
  spawn(p, initial) {
    super.spawn(p, initial);
    const mates = [...this.players.values()].filter((o) => o !== p && o.alive);
    let cx = this.map.world.w / 2, cy = this.map.world.h / 2;
    if (mates.length) { cx = mates.reduce((a, o) => a + o.x, 0) / mates.length; cy = mates.reduce((a, o) => a + o.y, 0) / mates.length; }
    let best = null, bd = Infinity;
    for (const [sx, sy] of this.map.spawns) {
      const d = Math.hypot(sx - cx, sy - cy) + rand(0, 120);
      const danger = (this.zombies || []).some((z) => Math.hypot(z.x - sx, z.y - sy) < 260);
      if (!danger && d < bd) { bd = d; best = [sx, sy]; }
    }
    if (best) Object.assign(p, SK.resolveCircle(this.map, best[0] + rand(-40, 40), best[1] + rand(-40, 40), C.PLAYER_R));
    p.shieldUntil = Date.now() + 2500;
  }

  // ---------- waves ----------
  startWave(now) {
    this.wave++;
    this.waveState = "fight";
    const n = [...this.players.values()].length;
    this.toSpawn = Math.round((6 + 4 * this.wave) * (0.7 + 0.3 * Math.min(4, n)));
    this.bigLeft = this.wave >= 4 ? 1 + Math.floor(this.wave / 4) : 0;
    this.nextSpawnAt = now;
    this.emit({ type: "wave_start", wave: this.wave, count: this.toSpawn });
  }

  endWave(now) {
    this.waveState = "break";
    this.breakEndsAt = now + Z.BREAK_MS;
    const bonus = Z.WAVE_BONUS * this.wave;
    for (const p of this.players.values()) {
      if (p.alive) { p.coins += bonus; p.points += 100 * this.wave; }
      else this.spawn(p); // everyone gets back up between waves
    }
    this.best = Math.max(this.best, this.wave);
    this.emit({ type: "wave_clear", wave: this.wave, bonus });
  }

  spawnZombie(now) {
    const alive = [...this.players.values()].filter((p) => p.alive);
    // a spot away from everyone, preferably out of sight
    let spot = null;
    for (let tries = 0; tries < 20 && !spot; tries++) {
      const [sx, sy] = pick(this.map.spawns);
      const x = sx + rand(-80, 80), y = sy + rand(-80, 80);
      const near = alive.some((p) => Math.hypot(p.x - x, p.y - y) < (tries < 14 ? 650 : 420));
      const seen = tries < 8 && alive.some((p) => Math.hypot(p.x - x, p.y - y) < 1100 && SK.lineClear(this.map, p.x, p.y, x, y));
      if (!near && !seen && !SK.inWater(this.map, x, y)) spot = SK.resolveCircle(this.map, x, y, Z.R);
    }
    if (!spot) return false;
    const runnerChance = Math.min(0.38, 0.09 * (this.wave - 1));
    let kind = Math.random() < runnerChance ? "runner" : "walker";
    if (this.bigLeft > 0 && Math.random() < 0.15) { kind = "big"; this.bigLeft--; }
    const K = Z.KINDS[kind];
    const hp = Math.round(K.hp * (1 + 0.07 * (this.wave - 1)));
    this.zombies.push({ id: "z" + this.nextId++, kind, x: spot.x, y: spot.y, a: 0, hp, max: hp, lastHit: 0, target: null, retarget: 0, stuck: 0, side: Math.random() < 0.5 ? 1 : -1, groan: now + rand(1000, 6000) });
    return true;
  }

  // ---------- pathfinding: distance to the nearest player over a 40-unit grid ----------
  buildGrid() {
    const G = 40, W = Math.ceil(this.map.world.w / G), H = Math.ceil(this.map.world.h / G);
    const open = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = x * G + G / 2, cy = y * G + G / 2, p = SK.resolveCircle(this.map, cx, cy, C.PLAYER_R + 2);
      open[y * W + x] = Math.hypot(p.x - cx, p.y - cy) < 1 ? 1 : 0;
    }
    this.grid = { G, W, H, open, dist: new Int32Array(W * H), at: 0 };
  }
  flow(now, players) {
    if (!this.grid) this.buildGrid();
    const g = this.grid;
    if (now < g.at) return;
    g.at = now + 400;
    const { W, H, open, dist } = g;
    dist.fill(-1);
    const q = new Int32Array(W * H);
    let head = 0, tail = 0;
    for (const p of players) {
      const i = Math.floor(p.y / g.G) * W + Math.floor(p.x / g.G);
      if (i >= 0 && i < W * H && dist[i] < 0) { dist[i] = 0; q[tail++] = i; }
    }
    while (head < tail) {
      const i = q[head++], x = i % W, y = (i / W) | 0, d = dist[i] + 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (dist[j] >= 0 || !open[j]) continue;
        dist[j] = d; q[tail++] = j;
      }
    }
  }
  // direction to walk: straight at the player when the way is clear, otherwise down the flow field
  zombieDir(z, t) {
    const g = this.grid, dx = t.x - z.x, dy = t.y - z.y, d = Math.hypot(dx, dy) || 1;
    if (d < 260 || (d < 700 && SK.lineClear(this.map, z.x, z.y, t.x, t.y))) return [dx / d, dy / d];
    const x = Math.floor(z.x / g.G), y = Math.floor(z.y / g.G);
    let best = null, bd = Infinity;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + ox, ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= g.W || ny >= g.H) continue;
      if (ox && oy && (!g.open[y * g.W + nx] || !g.open[ny * g.W + x])) continue; // no corner cutting
      const v = g.dist[ny * g.W + nx];
      if (v >= 0 && v + (ox && oy ? 0.4 : 0) < bd) { bd = v + (ox && oy ? 0.4 : 0); best = [nx, ny]; }
    }
    if (!best) return [dx / d, dy / d];
    const tx = best[0] * g.G + g.G / 2 - z.x, ty = best[1] * g.G + g.G / 2 - z.y, l = Math.hypot(tx, ty) || 1;
    return [tx / l, ty / l];
  }

  // ---------- zombies ----------
  updateZombies(dt, now) {
    const players = [...this.players.values()].filter((p) => p.alive);
    this.flow(now, players);
    for (const z of this.zombies) {
      const K = Z.KINDS[z.kind];
      if (now >= z.retarget || !z.target || !z.target.alive) {
        z.retarget = now + 500;
        let best = null, bd = Infinity;
        for (const p of players) { const d = Math.hypot(p.x - z.x, p.y - z.y); if (d < bd) { bd = d; best = p; } }
        z.target = best;
      }
      const t = z.target;
      if (!t) continue;
      let dx = t.x - z.x, dy = t.y - z.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      const reach = C.PLAYER_R + (K.r || Z.R) + 6;
      if (d > reach - 4) {
        let [mx, my] = this.zombieDir(z, t);
        // still pressing into something: sidestep for a moment
        if (z.stuck > 0.5) { const ax = mx; mx = mx * 0.3 - my * z.side; my = my * 0.3 + ax * z.side; }
        const pos = SK.step(this.map, z.x, z.y, mx, my, dt, K.speed);
        const moved = Math.hypot(pos.x - z.x, pos.y - z.y);
        z.stuck = moved < C.SPEED * K.speed * dt * 0.3 ? z.stuck + dt : Math.max(0, z.stuck - dt * 0.5);
        if (z.stuck > 1.6) { z.stuck = 0; z.side = -z.side; }
        z.x = pos.x; z.y = pos.y;
      }
      z.a = Math.atan2(dy, dx);
      if (d <= reach && now - z.lastHit >= K.cd) {
        z.lastHit = now;
        this.zombieBite(z, t, K, now);
      }
      if (now > z.groan) { z.groan = now + rand(4000, 9000); this.emit({ type: "groan", x: Math.round(z.x), y: Math.round(z.y), k: z.kind }); }
    }
    // keep them from stacking on one spot
    const zs = this.zombies;
    for (let i = 0; i < zs.length; i++) for (let j = i + 1; j < zs.length; j++) {
      const a = zs[i], b = zs[j], dx = b.x - a.x, dy = b.y - a.y, min = (Z.KINDS[a.kind].r || Z.R) + (Z.KINDS[b.kind].r || Z.R);
      if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < min) { const push = (min - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
    }
  }

  zombieBite(z, p, K, now) {
    if (now < p.shieldUntil) return;
    p.hp -= K.dmg;
    this.emit({ type: "hit", id: p.id, by: z.id, x: Math.round(p.x), y: Math.round(p.y), dmg: K.dmg, z: 1 });
    if (p.hp <= 0) {
      p.hp = 0; p.alive = false; p.deaths++; p.streak = 0;
      p.respawnAt = now + Z.RESPAWN_MS;
      this.emit({ type: "zdown", id: p.id, name: p.name, district: p.district, respawnAt: p.respawnAt });
    }
  }

  hurtZombie(z, dmg, ownerId, now) {
    if (z.hp <= 0) return;
    z.hp -= dmg;
    this.emit({ type: "hit", id: z.id, by: ownerId, x: Math.round(z.x), y: Math.round(z.y), dmg });
    if (z.hp > 0) return;
    const K = Z.KINDS[z.kind];
    const p = this.players.get(ownerId);
    if (p) { p.kills++; p.coins += K.coins; p.points += K.points; p.streak++; }
    this.emit({ type: "zdie", id: z.id, by: ownerId, x: Math.round(z.x), y: Math.round(z.y), k: z.kind, coins: K.coins });
    this.updateLeader();
  }

  // bullets only hit zombies here
  updateBullets(dt, now) {
    const keep = [];
    for (const b of this.bullets) {
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
      let dead = false, hit = null, hitD = Infinity;
      for (const z of this.zombies) {
        if (z.hp <= 0) continue;
        const r = (Z.KINDS[z.kind].r || Z.R) + 3;
        if (Math.abs(z.x - nx) > 200 + r || Math.abs(z.y - ny) > 200 + r) continue;
        if (SK.segDist(z.x, z.y, b.x, b.y, nx, ny) < r) { const d = Math.hypot(z.x - b.x, z.y - b.y); if (d < hitD) { hitD = d; hit = z; } }
      }
      const segLen = Math.hypot(nx - b.x, ny - b.y), n = Math.max(1, Math.ceil(segLen / 8));
      let wallD = Infinity;
      for (let i = 1; i <= n; i++) { const t = i / n; if (SK.blocksBullet(this.map, b.x + (nx - b.x) * t, b.y + (ny - b.y) * t)) { wallD = segLen * t; break; } }
      if (wallD < Infinity && wallD < hitD) {
        const hx = b.x + (nx - b.x) * (wallD / segLen) - Math.sign(b.vx) * 4, hy = b.y + (ny - b.y) * (wallD / segLen) - Math.sign(b.vy) * 4;
        if (b.boom) this.explode(b, hx, hy, now); else this.emit({ type: "spark", x: Math.round(hx), y: Math.round(hy) });
        dead = true;
      } else if (hit) {
        dead = true;
        if (b.boom) this.explode(b, hit.x, hit.y, now); else this.hurtZombie(hit, b.dmg, b.owner, now);
      }
      b.x = nx; b.y = ny; b.left -= segLen;
      if (b.left <= 0 && !dead) { dead = true; if (b.boom) this.explode(b, b.x, b.y, now); }
      if (!dead) keep.push(b);
    }
    this.bullets = keep;
    this.zombies = this.zombies.filter((z) => z.hp > 0);
  }

  explode(b, x, y, now) {
    this.emit({ type: "boom", x: Math.round(x), y: Math.round(y), r: b.boom });
    for (const z of this.zombies) {
      const d = Math.hypot(z.x - x, z.y - y);
      if (d > b.boom + Z.R || !SK.lineClear(this.map, x, y, z.x, z.y)) continue;
      this.hurtZombie(z, Math.round(b.dmg * 1.4 * (1 - 0.5 * Math.min(1, d / b.boom))), b.owner, now);
    }
  }

  ranking() { return [...this.players.values()].sort((a, b) => b.kills - a.kills || b.points - a.points || a.joinedAt - b.joinedAt); }

  tick(dt) {
    const now = Date.now();
    if (this.phase === "results") { if (now >= this.phaseEndsAt) this.startMatch(); return; }
    if (this.bots) this.balanceBots();
    if (this.phase !== "playing") return;
    const list = [...this.players.values()];
    for (const p of list) {
      if (!p.alive) { if (now >= p.respawnAt) this.spawn(p); continue; }
      this.updatePlayer(p, dt, now);
    }
    // waves
    if (this.waveState === "break" && now >= this.breakEndsAt) this.startWave(now);
    if (this.waveState === "fight") {
      const cap = 26 + 6 * Math.min(4, list.length);
      while (this.toSpawn > 0 && now >= this.nextSpawnAt && this.zombies.length < cap) {
        if (!this.spawnZombie(now)) break;
        this.toSpawn--;
        this.nextSpawnAt = now + Math.max(220, 800 - this.wave * 40);
      }
      if (this.toSpawn <= 0 && this.zombies.length === 0) this.endWave(now);
    }
    this.updateZombies(dt, now);
    this.updateBullets(dt, now);
    this.updatePickups(now);
    // night over when everyone is down at the same time
    if (list.length && list.every((p) => !p.alive)) this.endNight();
  }

  endNight() {
    this.best = Math.max(this.best, this.wave - 1);
    // survived waves pay out
    for (const p of this.players.values()) { p.coins += 5 * Math.max(0, this.wave - 1); }
    this.endMatch();
    this.results.mode = "zombie";
    this.results.wave = this.wave;
    this.results.best = this.best;
    this.zombies = [];
    this.emit({ type: "night_over", wave: this.wave });
  }

  // ally bots: keep their distance and shoot the nearest zombie they can see
  think(p, dt, now) {
    const ai = p.ai;
    let target = null, td = 700;
    for (const z of this.zombies) {
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      if (d < td && SK.lineClear(this.map, p.x, p.y, z.x, z.y)) { td = d; target = z; }
    }
    let mx = 0, my = 0;
    if (target) {
      const a = Math.atan2(target.y - p.y, target.x - p.x);
      p.input.a = a + rand(-0.08, 0.08);
      p.input.fire = td < WEAPONS[p.weapon].range * 0.9;
      if (td < 200) { mx = -Math.cos(a); my = -Math.sin(a); }
      else if (td > 420) { mx = Math.cos(a) * 0.6; my = Math.sin(a) * 0.6; }
      else { mx = -Math.sin(a) * ai.strafe * 0.6; my = Math.cos(a) * ai.strafe * 0.6; }
    } else {
      p.input.fire = false;
      // stay near a human teammate
      const friend = [...this.players.values()].find((o) => !o.bot && o.alive);
      const g = friend ? [friend.x, friend.y] : ai.wp || [this.map.world.w / 2, this.map.world.h / 2];
      const d = Math.hypot(g[0] - p.x, g[1] - p.y);
      if (d > 160) { mx = (g[0] - p.x) / d; my = (g[1] - p.y) / d; p.input.a = Math.atan2(my, mx); }
    }
    if (Math.hypot(p.x - ai.lastX, p.y - ai.lastY) < 0.5 && (mx || my)) { ai.stuck += dt; if (ai.stuck > 0.6) { ai.strafe = -ai.strafe; ai.stuck = 0; } } else ai.stuck = 0;
    ai.lastX = p.x; ai.lastY = p.y;
    if (p.ammo <= 0 && !p.reloadUntil) p.input.reload = true;
    p.input.mx = mx; p.input.my = my;
  }

  snapshot() {
    const now = Date.now();
    const snap = super.snapshot();
    snap.mode = "zombie";
    snap.wave = this.wave;
    snap.ws = this.waveState;
    snap.breakLeft = this.waveState === "break" ? Math.max(0, this.breakEndsAt - now) : 0;
    snap.left = this.toSpawn + (this.zombies ? this.zombies.length : 0);
    snap.best = this.best;
    snap.zs = (this.zombies || []).map((z) => [z.id, Math.round(z.x), Math.round(z.y), +z.a.toFixed(2), Math.round((z.hp / z.max) * 100), z.kind]);
    return snap;
  }

  // only zombies near each player are sent
  filterFor(snap, viewerId) {
    const v = this.players.get(viewerId);
    if (!v) return snap;
    return { ...snap, zs: snap.zs.filter((z) => Math.abs(z[1] - v.x) < Z.VIEW && Math.abs(z[2] - v.y) < Z.VIEW) };
  }
}

module.exports = { ZombieRoom, Z };
