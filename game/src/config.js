// config.js — tuning numbers and colours for Stardust Harvest, in one place.
// One rule, learned in ten seconds: collect the glowing motes, dodge the dark
// orbs, dash with Space. Everything below tunes how that rule escalates.
export const CFG = {
  W: 1280, H: 720,
  arena: { x: 24, y: 96, w: 1232, h: 576 }, // play field under the HUD bar

  // the harvest drone
  droneRadius: 16,
  thrust: 1500,          // px/s^2 while a direction key is held
  maxSpeed: 360,         // px/s, before dash
  drag: 0.86,            // velocity kept per 1/60 s with no input (exponential)
  dashSpeed: 920,        // px/s during a dash
  dashTime: 0.16,        // seconds of dash
  dashCooldown: 2.2,     // seconds before the next dash
  dashInvuln: 0.55,      // seconds of invulnerability a dash grants
  hitInvuln: 2.0,        // seconds of invulnerability after losing a life

  // stardust motes
  moteRadius: 11,
  moteValue: 10,
  moteLife: 9,           // seconds before an uncaught mote fades (combo lost)
  moteDrift: 26,         // px/s downward drift
  moteWobble: 34,        // px/s sideways sine wobble
  goldenChance: 0.14,    // share of spawns that are golden motes
  goldenValue: 50,
  goldenSpeed: 150,      // golden motes fall fast and zigzag
  moteTargetBase: 7,     // motes kept on screen, +1 per wave
  moteTargetMax: 14,
  spawnInterval: 0.75,   // seconds between spawns, shrinking per wave
  spawnIntervalMin: 0.38,

  // void orbs (the threat)
  orbRadius: 17,
  orbBase: 2,            // orbs on screen in wave 1
  orbPerWave: 1,         // extra orbs each wave, capped below
  orbMax: 9,
  orbDrift: 42,          // px/s base drift
  orbChase: 26,          // px/s homing pull toward the drone, growing per wave
  orbChasePerWave: 7,
  orbChaseMax: 88,
  grazeRadius: 30,       // ring beyond touch where a near miss pays
  grazeValue: 25,

  // surge pickup (magnet)
  surgeChance: 0.05,
  surgeRadius: 340,      // motes inside this ring fly to the drone
  surgeTime: 6,          // seconds the magnet lasts
  surgePull: 520,        // px/s pull toward the drone

  // combo: consecutive catches inside the window raise the multiplier
  comboWindow: 2.5,      // seconds between catches to keep the combo alive
  comboMax: 8,

  // waves
  waveQuotaBase: 10,     // motes to collect to clear wave 1
  waveQuotaPerWave: 5,
  waveBonus: 100,        // x wave number, paid on clearing a wave

  livesMax: 3,

  // the look: deep-space indigo, neon cyan motes, magenta orbs, gold
  colors: {
    bgTop: '#0a0e2a',
    bgBottom: '#05060f',
    nebulaA: 'rgba(88, 60, 180, 0.20)',
    nebulaB: 'rgba(16, 120, 140, 0.16)',
    nebulaC: 'rgba(190, 60, 120, 0.12)',
    arenaEdge: 'rgba(120, 180, 255, 0.35)',
    mote: '#5ef2e2',
    moteCore: '#eafffb',
    golden: '#ffd94a',
    goldenCore: '#fff7cc',
    orb: '#ff3d81',
    orbCore: '#2a0616',
    surge: '#b78cff',
    drone: '#8ef7ff',
    droneDark: '#0e7490',
    text: '#eaf6ff',
    dim: '#8fa8c8',
    danger: '#ff5d5d',
  },
};
