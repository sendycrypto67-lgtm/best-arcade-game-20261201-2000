// input.js — keyboard state with edge-triggered presses.
// Held keys steer the drone; Space (dash), P, M, R and Enter fire once per
// press, never once per frame, so a held key cannot double-fire.
const held = new Set();
const pressed = new Set();

const DASH_KEYS = new Set([' ', 'Shift']);
const PAUSE_KEYS = new Set(['p', 'P']);
const MUTE_KEYS = new Set(['m', 'M']);
const RESTART_KEYS = new Set(['r', 'R']);
const START_KEYS = new Set(['Enter']);

function normKey(e) {
  if (e.key === ' ') return ' ';
  return e.key.length === 1 ? e.key : e.key;
}

export function attachInput() {
  window.addEventListener('keydown', (e) => {
    const k = normKey(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    if (!e.repeat) pressed.add(k);
    held.add(k);
  });
  window.addEventListener('keyup', (e) => {
    held.delete(normKey(e));
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });
}

/** The held move direction, -1..1 on each axis, from WASD or the arrows. */
export function moveVector() {
  let mx = 0;
  let my = 0;
  if (held.has('a') || held.has('A') || held.has('ArrowLeft')) mx -= 1;
  if (held.has('d') || held.has('D') || held.has('ArrowRight')) mx += 1;
  if (held.has('w') || held.has('W') || held.has('ArrowUp')) my -= 1;
  if (held.has('s') || held.has('S') || held.has('ArrowDown')) my += 1;
  return { mx, my };
}

/** True if any key in `keys` was pressed since the last call to endFrame. */
export function anyPressed(keys) {
  for (const k of keys) if (pressed.has(k)) return true;
  return false;
}

export function dashPressed() {
  return anyPressed(DASH_KEYS);
}

export function pausePressed() {
  return anyPressed(PAUSE_KEYS);
}

export function mutePressed() {
  return anyPressed(MUTE_KEYS);
}

export function restartPressed() {
  return anyPressed(RESTART_KEYS);
}

export function startPressed() {
  return anyPressed(START_KEYS) || anyPressed(DASH_KEYS);
}

/** Call once per frame, after the step, so presses fire exactly once. */
export function endFrame() {
  pressed.clear();
}
