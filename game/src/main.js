// main.js — the game loop, the screen state machine, and the screenshot hook.
// Live: title -> play -> pause -> game over -> restart, all instant.
// Staged: ?shot=start|play|surge|end&seed=1 draws one deterministic frame.
import { CFG } from './config.js';
import { createWorld, resetWorld, stepWorld, EVENT_OVER, EVENT_WAVE, EVENT_HIT, EVENT_PICKUP, EVENT_GOLDEN, EVENT_GRAZE, EVENT_SURGE, EVENT_DASH } from './world.js';
import { drawWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_OVER } from './render.js';
import { attachInput, moveVector, dashPressed, pausePressed, mutePressed, restartPressed, startPressed, endFrame } from './input.js';
import { stageShot, autopilotStep } from './shots.js';
import { sfxPickup, sfxGolden, sfxGraze, sfxDash, sfxHit, sfxWave, sfxSurge, sfxOver, setMuted, isMuted, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.W;
canvas.height = CFG.H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 1) || 1;

let best = 0;
try {
  best = Number(window.localStorage.getItem('stardust-best') || 0) || 0;
} catch {
  best = 0;
}

const world = createWorld(shotSeed);
world.best = best;

let screen = SCREEN_TITLE;
let thrusting = false;
let pendingDash = null; // {x, y} in canvas pixels: a click dashes toward it
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function saveBest() {
  if (world.score > best) {
    best = world.score;
    world.best = best;
    try {
      window.localStorage.setItem('stardust-best', String(best));
    } catch {
      // Best score is a nicety, never a failure.
    }
  }
}

function playEvents(events) {
  if ((events & EVENT_PICKUP) !== 0) sfxPickup(world.combo);
  if ((events & EVENT_GOLDEN) !== 0) sfxGolden();
  if ((events & EVENT_GRAZE) !== 0) sfxGraze();
  if ((events & EVENT_DASH) !== 0) sfxDash();
  if ((events & EVENT_HIT) !== 0) sfxHit();
  if ((events & EVENT_WAVE) !== 0) sfxWave();
  if ((events & EVENT_SURGE) !== 0) sfxSurge();
  if ((events & EVENT_OVER) !== 0) {
    sfxOver();
    saveBest();
    screen = SCREEN_OVER;
  }
}

function startGame() {
  resetWorld(world, (Date.now() % 2147483647) || 1);
  world.best = best;
  screen = SCREEN_PLAY;
  unlockAudio();
}

function stepPlay(dt) {
  const mv = moveVector();
  let input = { mx: mv.mx, my: mv.my, dashPressed: dashPressed() };
  if (pendingDash) {
    const dx = pendingDash.x - world.drone.x;
    const dy = pendingDash.y - world.drone.y;
    const len = Math.hypot(dx, dy) || 1;
    input = { mx: dx / len, my: dy / len, dashPressed: true };
    pendingDash = null;
  }
  thrusting = Math.hypot(input.mx, input.my) > 0.01;
  const events = stepWorld(world, input, dt);
  playEvents(events);
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (mutePressed()) setMuted(!isMuted());
  if (screen === SCREEN_TITLE) {
    // Attract mode: the drone harvests behind the title, on autopilot.
    acc += elapsed;
    while (acc >= STEP) {
      acc -= STEP;
      autopilotStep(world);
      if (world.over) {
        resetWorld(world, (Date.now() % 2147483647) || 1);
        world.best = best;
      }
    }
    if (startPressed()) startGame();
  } else if (screen === SCREEN_PLAY) {
    if (pausePressed()) {
      screen = SCREEN_PAUSE;
    } else if (restartPressed()) {
      startGame();
    } else {
      acc += elapsed;
      let n = 0;
      while (acc >= STEP && n < 5) {
        acc -= STEP;
        n += 1;
        stepPlay(STEP);
        if (screen !== SCREEN_PLAY) break;
      }
      if (n === 5) acc = 0;
    }
  } else if (screen === SCREEN_PAUSE) {
    if (pausePressed()) screen = SCREEN_PLAY;
    if (restartPressed()) startGame();
  } else if (screen === SCREEN_OVER) {
    if (restartPressed()) startGame();
  }
  drawWorld(ctx, world, screen, thrusting && screen === SCREEN_PLAY);
  endFrame();
  requestAnimationFrame(frame);
}

attachInput();
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * CFG.W;
  const y = ((e.clientY - rect.top) / rect.height) * CFG.H;
  unlockAudio();
  if (screen === SCREEN_TITLE) {
    startGame();
  } else if (screen === SCREEN_PLAY) {
    pendingDash = { x, y };
  } else if (screen === SCREEN_OVER) {
    startGame();
  }
});

if (shotName) {
  // One deterministic frame: stage it, draw it, stop. No loop, no audio.
  const staged = stageShot(shotName, world);
  world.best = staged.best;
  drawWorld(ctx, world, staged.screen, false);
  window.__shotDone = true;
  window.__world = world;
  window.__screen = staged.screen;
} else {
  window.__world = world;
  requestAnimationFrame(frame);
}
