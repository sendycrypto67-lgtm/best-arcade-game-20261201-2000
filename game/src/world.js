// world.js — the whole game state and one fixed step of it.
// Stardust Harvest: pilot the harvest drone, collect glowing motes, dodge
// the void orbs. Catching motes in a row builds a combo multiplier; a near
// miss on an orb (a graze) pays bonus points; Space dashes through danger.
import { CFG } from './config.js';
import { makeRng, range, pick } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE = 2;
export const EVENT_HIT = 4;
export const EVENT_PICKUP = 8;
export const EVENT_GOLDEN = 16;
export const EVENT_GRAZE = 32;
export const EVENT_SURGE = 64;
export const EVENT_DASH = 128;

const TAU = Math.PI * 2;

function waveQuota(wave) {
  return CFG.waveQuotaBase + (wave - 1) * CFG.waveQuotaPerWave;
}

function moteTarget(wave) {
  return Math.min(CFG.moteTargetBase + wave - 1, CFG.moteTargetMax);
}

function orbTarget(wave) {
  return Math.min(CFG.orbBase + (wave - 1) * CFG.orbPerWave, CFG.orbMax);
}

function orbChaseSpeed(wave) {
  return Math.min(CFG.orbChase + (wave - 1) * CFG.orbChasePerWave, CFG.orbChaseMax);
}

/** A fresh world. `seed` drives every random choice, so one seed replays one game. */
export function createWorld(seed) {
  const world = {
    rng: makeRng(seed),
    seed,
    time: 0,
    score: 0,
    best: 0,
    lives: CFG.livesMax,
    wave: 1,
    combo: 1,
    comboT: 0,
    collected: 0,
    quota: waveQuota(1),
    motes: [],
    orbs: [],
    pickups: [],
    particles: [],
    popups: [],
    surgeT: 0,
    spawnT: 0.4,
    drone: null,
    stars: [],
    nebulas: [],
    shake: 0,
    flashT: 0,
    banner: null, // {text, sub, t, total}
    over: false,
    overT: 0,
    stats: { caught: 0, golden: 0, grazes: 0, dashes: 0, hits: 0 },
  };
  resetWorld(world, seed);
  return world;
}

/** Restart the run from a seed. Live play passes a time-based seed. */
export function resetWorld(world, seed) {
  world.rng = makeRng(seed);
  world.seed = seed;
  world.time = 0;
  world.score = 0;
  world.lives = CFG.livesMax;
  world.wave = 1;
  world.combo = 1;
  world.comboT = 0;
  world.collected = 0;
  world.quota = waveQuota(1);
  world.motes = [];
  world.orbs = [];
  world.pickups = [];
  world.particles = [];
  world.popups = [];
  world.surgeT = 0;
  world.spawnT = 0.4;
  world.shake = 0;
  world.flashT = 0;
  world.banner = null;
  world.over = false;
  world.overT = 0;
  world.stats = { caught: 0, golden: 0, grazes: 0, dashes: 0, hits: 0 };
  const a = CFG.arena;
  world.drone = {
    x: a.x + a.w / 2, y: a.y + a.h * 0.72,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    dashT: 0, dashCd: 0, dashDirX: 0, dashDirY: -1,
    invulnT: 0, trail: [],
  };
  // The night sky: three parallax star layers and soft nebula blobs.
  world.stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [70, 46, 26][layer];
    for (let i = 0; i < count; i += 1) {
      world.stars.push({
        x: range(world.rng, 0, CFG.W), y: range(world.rng, 0, CFG.H),
        r: [1.1, 1.6, 2.3][layer], tw: range(world.rng, 0, TAU),
        layer,
      });
    }
  }
  world.nebulas = [
    { x: 210, y: 170, rx: 300, ry: 150, color: CFG.colors.nebulaA },
    { x: 1010, y: 560, rx: 340, ry: 170, color: CFG.colors.nebulaB },
    { x: 980, y: 130, rx: 220, ry: 110, color: CFG.colors.nebulaC },
    { x: 300, y: 620, rx: 260, ry: 120, color: CFG.colors.nebulaB },
  ];
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const ang = world.rng() * TAU;
    const sp = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      age: 0, life: range(world.rng, 0.35, 0.7),
      color, size: range(world.rng, 2, 4.5),
    });
  }
}

function popup(world, x, y, text, color, size) {
  world.popups.push({ x, y, text, color, size: size || 18, age: 0, life: 0.9 });
}

function showBanner(world, text, sub, total) {
  world.banner = { text, sub, t: total, total };
}

function spawnMote(world, golden) {
  const a = CFG.arena;
  const goldenKind = golden === true ? true : world.rng() < CFG.goldenChance;
  world.motes.push({
    // Inside the arena, never in the HUD bar above it.
    x: range(world.rng, a.x + 30, a.x + a.w - 30),
    y: a.y + 24 + world.rng() * 80,
    vx: 0, vy: goldenKind ? CFG.goldenSpeed : CFG.moteDrift + world.rng() * 20,
    r: goldenKind ? 13 : CFG.moteRadius,
    kind: goldenKind ? 'golden' : 'mote',
    age: 0, life: CFG.moteLife + world.rng() * 2,
    phase: world.rng() * TAU,
    wobble: goldenKind ? 90 : CFG.moteWobble,
  });
}

function spawnOrb(world) {
  const a = CFG.arena;
  const d = world.drone;
  // Spawn just inside an edge, never on top of the drone, never in the HUD.
  let x; let y;
  for (let tries = 0; tries < 8; tries += 1) {
    const edge = Math.floor(world.rng() * 4);
    if (edge === 0) { x = range(world.rng, a.x + 40, a.x + a.w - 40); y = a.y + 30; }
    else if (edge === 1) { x = range(world.rng, a.x + 40, a.x + a.w - 40); y = a.y + a.h - 30; }
    else if (edge === 2) { x = a.x + 30; y = range(world.rng, a.y + 40, a.y + a.h - 40); }
    else { x = a.x + a.w - 30; y = range(world.rng, a.y + 40, a.y + a.h - 40); }
    const dx = x - d.x; const dy = y - d.y;
    if (dx * dx + dy * dy > 220 * 220) break;
  }
  const ang = world.rng() * TAU;
  world.orbs.push({
    x, y,
    vx: Math.cos(ang) * CFG.orbDrift, vy: Math.sin(ang) * CFG.orbDrift,
    r: CFG.orbRadius, grazed: false, phase: world.rng() * TAU,
  });
}

function spawnSurge(world) {
  const a = CFG.arena;
  world.pickups.push({
    kind: 'surge',
    x: range(world.rng, a.x + 60, a.x + a.w - 60),
    y: range(world.rng, a.y + 60, a.y + a.h - 60),
    r: 15, age: 0, life: 8,
  });
}

function clearWave(world) {
  const cleared = world.wave;
  const bonus = CFG.waveBonus * cleared;
  world.score += bonus;
  world.wave += 1;
  world.collected = 0;
  world.quota = waveQuota(world.wave);
  showBanner(world, `WAVE ${world.wave}`, `Wave ${cleared} cleared  +${bonus}`, 2.2);
  burst(world, world.drone.x, world.drone.y, CFG.colors.golden, 26, 260);
  for (let i = 0; i < 3; i += 1) spawnMote(world, false);
  return EVENT_WAVE;
}

/**
 * One fixed step. `input` is {mx, my, dashPressed}: mx/my are the held
 * move direction (-1..1), dashPressed is an edge trigger for this step.
 * Returns a bitmask of EVENT_* for the sounds and the screens.
 */
export function stepWorld(world, input, dt) {
  if (world.over) return 0;
  let events = 0;
  world.time += dt;
  const d = world.drone;
  const a = CFG.arena;

  // --- the drone: thrust, drag, dash ---
  if (d.dashT > 0) {
    d.dashT -= dt;
    d.vx = d.dashDirX * CFG.dashSpeed;
    d.vy = d.dashDirY * CFG.dashSpeed;
  } else {
    const len = Math.hypot(input.mx, input.my);
    if (len > 0.01) {
      const nx = input.mx / Math.max(1, len);
      const ny = input.my / Math.max(1, len);
      d.vx += nx * CFG.thrust * dt;
      d.vy += ny * CFG.thrust * dt;
      d.angle = Math.atan2(ny, nx);
      d.dashDirX = nx; d.dashDirY = ny;
    }
    const damp = Math.pow(CFG.drag, dt * 60);
    d.vx *= damp; d.vy *= damp;
    const sp = Math.hypot(d.vx, d.vy);
    if (sp > CFG.maxSpeed) { d.vx = (d.vx / sp) * CFG.maxSpeed; d.vy = (d.vy / sp) * CFG.maxSpeed; }
  }
  if (input.dashPressed && d.dashCd <= 0 && d.dashT <= 0) {
    d.dashT = CFG.dashTime;
    d.dashCd = CFG.dashCooldown;
    d.invulnT = Math.max(d.invulnT, CFG.dashInvuln);
    world.stats.dashes += 1;
    events |= EVENT_DASH;
    burst(world, d.x, d.y, CFG.colors.drone, 10, 180);
  }
  d.dashCd = Math.max(0, d.dashCd - dt);
  d.invulnT = Math.max(0, d.invulnT - dt);
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  // Soft walls: the arena holds the drone, with a gentle bounce.
  if (d.x < a.x + d.r) { d.x = a.x + d.r; d.vx = Math.abs(d.vx) * 0.4; }
  if (d.x > a.x + a.w - d.r) { d.x = a.x + a.w - d.r; d.vx = -Math.abs(d.vx) * 0.4; }
  if (d.y < a.y + d.r) { d.y = a.y + d.r; d.vy = Math.abs(d.vy) * 0.4; }
  if (d.y > a.y + a.h - d.r) { d.y = a.y + a.h - d.r; d.vy = -Math.abs(d.vy) * 0.4; }
  d.r = CFG.droneRadius;
  // Engine trail, for the renderer's glow.
  d.trail.unshift({ x: d.x, y: d.y, age: 0 });
  if (d.trail.length > 14) d.trail.pop();
  for (const t of d.trail) t.age += dt;

  // --- spawning ---
  const interval = Math.max(CFG.spawnIntervalMin, CFG.spawnInterval - (world.wave - 1) * 0.06);
  world.spawnT -= dt;
  if (world.spawnT <= 0 && world.motes.length < moteTarget(world.wave)) {
    spawnMote(world);
    world.spawnT = interval;
    if (world.rng() < CFG.surgeChance && !world.pickups.some((p) => p.kind === 'surge')) spawnSurge(world);
  }
  while (world.orbs.length < orbTarget(world.wave)) spawnOrb(world);

  // --- combo clock ---
  if (world.combo > 1) {
    world.comboT -= dt;
    if (world.comboT <= 0) world.combo = 1;
  }

  // --- surge magnet ---
  if (world.surgeT > 0) world.surgeT -= dt;

  // --- motes: drift, wobble, fade, magnet, catch ---
  for (let i = world.motes.length - 1; i >= 0; i -= 1) {
    const m = world.motes[i];
    m.age += dt;
    m.x += Math.sin(m.age * 2.2 + m.phase) * m.wobble * dt;
    m.y += m.vy * dt;
    if (world.surgeT > 0) {
      const dx = d.x - m.x; const dy = d.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist < CFG.surgeRadius && dist > 1) {
        m.x += (dx / dist) * CFG.surgePull * dt;
        m.y += (dy / dist) * CFG.surgePull * dt;
      }
    }
    if (m.age >= m.life || m.y > a.y + a.h + 30) {
      // A mote that fades uncaught breaks a big combo: the cost of greed.
      if (world.combo >= 3) popup(world, m.x, m.y, 'COMBO LOST', CFG.colors.danger, 16);
      if (world.combo >= 3) world.combo = 1;
      world.motes.splice(i, 1);
      continue;
    }
    const dx = d.x - m.x; const dy = d.y - m.y;
    const rr = d.r + m.r;
    if (dx * dx + dy * dy < rr * rr) {
      const value = (m.kind === 'golden' ? CFG.goldenValue : CFG.moteValue) * world.combo;
      world.score += value;
      world.collected += 1;
      world.stats.caught += 1;
      if (m.kind === 'golden') { world.stats.golden += 1; events |= EVENT_GOLDEN; }
      else events |= EVENT_PICKUP;
      popup(world, m.x, m.y - 14, `+${value}`, m.kind === 'golden' ? CFG.colors.golden : CFG.colors.mote, m.kind === 'golden' ? 22 : 18);
      burst(world, m.x, m.y, m.kind === 'golden' ? CFG.colors.golden : CFG.colors.mote, m.kind === 'golden' ? 18 : 10, 200);
      world.combo = Math.min(world.combo + 1, CFG.comboMax);
      world.comboT = CFG.comboWindow;
      world.motes.splice(i, 1);
    }
  }

  // --- surge pickups ---
  for (let i = world.pickups.length - 1; i >= 0; i -= 1) {
    const p = world.pickups[i];
    p.age += dt;
    if (p.age >= p.life) { world.pickups.splice(i, 1); continue; }
    const dx = d.x - p.x; const dy = d.y - p.y;
    const rr = d.r + p.r + 4;
    if (dx * dx + dy * dy < rr * rr) {
      world.surgeT = CFG.surgeTime;
      events |= EVENT_SURGE;
      popup(world, p.x, p.y - 18, 'SURGE MAGNET!', CFG.colors.surge, 20);
      burst(world, p.x, p.y, CFG.colors.surge, 20, 240);
      world.pickups.splice(i, 1);
    }
  }

  // --- orbs: drift, chase, graze, hit ---
  const chase = orbChaseSpeed(world.wave);
  for (let i = world.orbs.length - 1; i >= 0; i -= 1) {
    const o = world.orbs[i];
    const dx = d.x - o.x; const dy = d.y - o.y;
    const dist = Math.hypot(dx, dy) || 1;
    o.vx += (dx / dist) * chase * dt;
    o.vy += (dy / dist) * chase * dt;
    // Cap the orb's speed so a chase never becomes unfair.
    const osp = Math.hypot(o.vx, o.vy);
    const omax = CFG.orbDrift + chase;
    if (osp > omax) { o.vx = (o.vx / osp) * omax; o.vy = (o.vy / osp) * omax; }
    o.x += o.vx * dt + Math.sin(world.time * 1.7 + o.phase) * 12 * dt;
    o.y += o.vy * dt;
    // Orbs bounce off the arena walls: the field never empties, and no orb
    // ever drifts up into the HUD bar.
    if (o.x < a.x + o.r) { o.x = a.x + o.r; o.vx = Math.abs(o.vx); }
    if (o.x > a.x + a.w - o.r) { o.x = a.x + a.w - o.r; o.vx = -Math.abs(o.vx); }
    if (o.y < a.y + o.r) { o.y = a.y + o.r; o.vy = Math.abs(o.vy); }
    if (o.y > a.y + a.h - o.r) { o.y = a.y + a.h - o.r; o.vy = -Math.abs(o.vy); }
    const rr = d.r + o.r;
    if (dist < rr) {
      if (d.invulnT <= 0) {
        // A hit costs a life and the combo: every death has a clear reason.
        world.lives -= 1;
        world.stats.hits += 1;
        world.combo = 1;
        world.shake = 14;
        world.flashT = 0.35;
        d.invulnT = CFG.hitInvuln;
        events |= EVENT_HIT;
        burst(world, d.x, d.y, CFG.colors.danger, 24, 300);
        popup(world, d.x, d.y - 30, 'HIT!', CFG.colors.danger, 24);
        world.orbs.splice(i, 1);
        if (world.lives <= 0) {
          world.over = true;
          world.overT = 0;
          world.popups = []; // a clean game-over screen: no stale popups
          events |= EVENT_OVER;
        }
      }
      continue;
    }
    // Graze: close enough to feel dangerous, far enough to live. It pays.
    if (!o.grazed && dist < rr + CFG.grazeRadius) {
      o.grazed = true;
      world.score += CFG.grazeValue;
      world.stats.grazes += 1;
      world.combo = Math.min(world.combo + 1, CFG.comboMax);
      world.comboT = CFG.comboWindow;
      events |= EVENT_GRAZE;
      popup(world, d.x, d.y - 26, `GRAZE +${CFG.grazeValue}`, CFG.colors.golden, 17);
    }
  }

  // --- wave clear ---
  if (!world.over && world.collected >= world.quota) events |= clearWave(world);

  // --- particles, popups, banner, shake ---
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.age += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96;
    if (p.age >= p.life) world.particles.splice(i, 1);
  }
  for (let i = world.popups.length - 1; i >= 0; i -= 1) {
    const p = world.popups[i];
    p.age += dt;
    p.y -= 34 * dt;
    if (p.age >= p.life) world.popups.splice(i, 1);
  }
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
  world.shake = Math.max(0, world.shake - 40 * dt);
  world.flashT = Math.max(0, world.flashT - dt);
  if (world.over) world.overT += dt;
  return events;
}

/** The wave quota the HUD shows: collected / quota. */
export function quotaOf(world) {
  return world.quota;
}

export { pick };
