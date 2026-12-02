# Stardust Harvest — an arcade game

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/sendycrypto67-lgtm/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/sendycrypto67-lgtm/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

The night field is full of stardust and the void orbs are hungry.
**Stardust Harvest** is a top-down arcade collector: pilot the little
harvest drone through a neon asteroid field, sweep up the glowing motes,
and stay clear of the dark orbs that drift after you. Catch motes in a row
to build a combo multiplier up to x8. Golden motes are worth five times as
much but fall fast and zigzag. Skim past an orb without touching it and the
graze pays +25. A surge pickup turns the drone into a magnet for six
seconds. Three lives, endless waves, and the field gets faster and hungrier
every wave.

## How to play

- **WASD / ARROWS** — fly the drone
- **SPACE** — dash (a burst of speed and a blink of invulnerability)
- **CLICK** — dash toward the cursor
- **P** pause, **M** sound, **R** restart

Catch a mote to score; catch them one after another before the combo
clock runs out to multiply the points. A mote that fades uncaught breaks
a combo of x3 or more, so greed has a price. Touch a void orb and you
lose a life, the combo, and a little of your nerve. Clear the wave quota
to open the next wave and bank a wave bonus.

## Run it

No build step, no network. Serve `game/` with any static server and open
`game/index.html` in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080/
```

All art is drawn in code and all sound is synthesized with WebAudio, so the
game is entirely self-contained. Screenshots are real renders of the game,
staged with `?shot=start|play|surge|end` (see `shots.json`).
