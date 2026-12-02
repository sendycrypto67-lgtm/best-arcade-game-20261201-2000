// audio.js — every sound is synthesized with WebAudio: no audio files, no
// network, nothing to load. The music is a quiet two-oscillator pad with a
// slow arpeggio; the effects are short blips whose pitch follows the combo.
let ctx = null;
let muted = false;
let musicNodes = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (musicNodes) musicNodes.gain.gain.value = muted ? 0 : 0.05;
}

export function isMuted() {
  return muted;
}

function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac || ac.state !== 'running') return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Sound never blocks the game.
  }
}

/** A pickup blip that climbs with the combo: the streak you can hear. */
export function sfxPickup(combo) {
  const base = 520 + Math.min(combo, 8) * 55;
  blip(base, 0.09, 'sine', 0.14, base * 1.6);
}

export function sfxGolden() {
  blip(880, 0.12, 'triangle', 0.16, 1320);
  setTimeout(() => blip(1320, 0.16, 'triangle', 0.12, 1760), 70);
}

export function sfxGraze() {
  blip(300, 0.08, 'square', 0.05, 520);
}

export function sfxDash() {
  blip(220, 0.16, 'sawtooth', 0.07, 880);
}

export function sfxHit() {
  blip(160, 0.3, 'sawtooth', 0.2, 40);
}

export function sfxWave() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => setTimeout(() => blip(f, 0.14, 'triangle', 0.12), i * 80));
}

export function sfxSurge() {
  blip(392, 0.12, 'triangle', 0.12, 784);
  setTimeout(() => blip(784, 0.18, 'triangle', 0.1, 1176), 90);
}

export function sfxOver() {
  const notes = [392, 330, 262, 196];
  notes.forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.12), i * 160));
}

/** Start the quiet ambient pad. Called on the first user gesture. */
export function startMusic() {
  if (muted || musicNodes) return;
  const ac = ensureCtx();
  if (!ac || ac.state !== 'running') return;
  try {
    const gain = ac.createGain();
    gain.gain.value = 0.05;
    gain.connect(ac.destination);
    const oscA = ac.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 110;
    const oscB = ac.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 164.81;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscA.connect(gain);
    oscB.connect(gain);
    oscA.start();
    oscB.start();
    lfo.start();
    musicNodes = { gain, oscA, oscB, lfo };
  } catch {
    musicNodes = null;
  }
}

export function unlockAudio() {
  const ac = ensureCtx();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  startMusic();
}
