// shots.js — the screenshot scenes behind ?shot=start|play|surge|end.
// Each one plays the real rules forward from a fresh world with a fixed
// seed, steered by a simple autopilot (chase the nearest mote, grab a
// golden one from far away with a dash, keep clear of the orbs), so every
// frame is what a real game looks like and the same seed always gives the
// same frame.
import { CFG } from './config.js';
import { stepWorld, resetWorld, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 60;

/** Steer toward the best target, away from the nearest threat. */
function autopilot(world) {
  const d = world.drone;
  let tx = null;
  let ty = null;
  let best = Infinity;
  // Golden motes first: they are worth the dash.
  for (const m of world.motes) {
    if (m.kind !== 'golden') continue;
    const dist = Math.hypot(m.x - d.x, m.y - d.y);
    if (dist < best) { best = dist; tx = m.x; ty = m.y; }
  }
  if (tx === null) {
    // A surge pickup nearby is worth a detour.
    for (const p of world.pickups) {
      const dist = Math.hypot(p.x - d.x, p.y - d.y);
      if (dist < 350 && dist < best) { best = dist; tx = p.x; ty = p.y; }
    }
  }
  if (tx === null) {
    for (const m of world.motes) {
      const dist = Math.hypot(m.x - d.x, m.y - d.y);
      if (dist < best) { best = dist; tx = m.x; ty = m.y; }
    }
  }
  let mx = 0;
  let my = 0;
  if (tx !== null) {
    const dist = Math.hypot(tx - d.x, ty - d.y) || 1;
    mx = (tx - d.x) / dist;
    my = (ty - d.y) / dist;
  }
  // Repulsion from every orb close enough to matter.
  let ax = 0;
  let ay = 0;
  let nearestOrb = Infinity;
  let nearestOx = 0;
  let nearestOy = 0;
  for (const o of world.orbs) {
    const dx = d.x - o.x;
    const dy = d.y - o.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < nearestOrb) { nearestOrb = dist; nearestOx = o.x; nearestOy = o.y; }
    if (dist < 150) {
      const w = (150 - dist) / 150;
      ax += (dx / dist) * w;
      ay += (dy / dist) * w;
    }
  }
  mx += ax * 1.7;
  my += ay * 1.7;
  const len = Math.hypot(mx, my);
  if (len > 0.01) { mx /= len; my /= len; }
  // Dash for a far golden mote, or out of an orb that is right on top of us.
  let dash = false;
  if (d.dashCd <= 0 && d.dashT <= 0) {
    const goldenFar = world.motes.some((m) => m.kind === 'golden' && Math.hypot(m.x - d.x, m.y - d.y) > 420);
    if (goldenFar && nearestOrb > 110) dash = true;
    if (nearestOrb < 78) {
      dash = true;
      const dx = d.x - nearestOx;
      const dy = d.y - nearestOy;
      const dl = Math.hypot(dx, dy) || 1;
      mx = dx / dl; my = dy / dl;
    }
  }
  return { mx, my, dashPressed: dash };
}

function pilotStep(world) {
  return stepWorld(world, autopilot(world), SAMPLE);
}

function runFor(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = pilotStep(world);
    if ((events & EVENT_OVER) !== 0) return true;
  }
  return world.over;
}

/** Drive the autopilot until the run ends or `maxSeconds` pass. Test hook
 * for the full-run checks; the browser never calls it. */
export function runAutopilot(world, maxSeconds = 180) {
  const steps = Math.floor(maxSeconds * 60);
  for (let i = 0; i < steps; i += 1) {
    const events = pilotStep(world);
    if ((events & EVENT_OVER) !== 0) break;
  }
  return {
    over: world.over, score: world.score, wave: world.wave,
    lives: world.lives, caught: world.stats.caught,
  };
}

export function autopilotStep(world) {
  return pilotStep(world);
}

/**
 * Set `world` to the named scene and return the screen to draw and the best
 * score to show. Names: start, play, surge, end (anything else is start).
 */
export function stageShot(name, world) {
  resetWorld(world, 1);
  if (name !== 'play' && name !== 'surge' && name !== 'end') {
    // Title: let the drone harvest a few seconds on autopilot behind the
    // title panel, so the scene is alive but nobody gets hurt.
    runFor(world, 4);
    if (world.over) resetWorld(world, 1);
    // Snap the clock to the exact step count, so the blinking
    // "PRESS ENTER TO FLY" prompt is on in the frame.
    world.time = Math.round(world.time * 60) / 60;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runFor(world, 25);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'surge') {
    // Hunt a frame with the surge magnet running and a golden mote in view:
    // the two mechanics that pay for risk, in one picture. The autopilot
    // chases surge pickups, so one turns up within a couple of minutes of
    // simulated play; fall back to the liveliest frame if it never does.
    const steps = Math.floor(150 * 60);
    for (let i = 0; i < steps; i += 1) {
      const events = pilotStep(world);
      if ((events & EVENT_OVER) !== 0) break;
      const golden = world.motes.some((m) => m.kind === 'golden');
      // The magnet running with a golden mote (or a full field) in view:
      // the two mechanics that pay for risk, in one picture.
      if (world.surgeT > 2 && (golden || world.motes.length >= 8)) break;
      if (world.time > 140) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  // end: a brave pilot who stops dodging, caught in wave 2 or 3.
  runFor(world, 45);
  const steps = Math.floor(600 * 60);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, { mx: 0, my: 0, dashPressed: false }, SAMPLE);
    if ((events & EVENT_OVER) !== 0) break;
  }
  // Let the death flash die down so the final frame is the clean panel.
  world.flashT = 0;
  world.shake = 0;
  return { screen: SCREEN_OVER, best: world.score };
}

export { CFG };
