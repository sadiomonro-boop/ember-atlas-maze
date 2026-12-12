# ember-atlas-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/sadiomonro-boop/ember-atlas-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/sadiomonro-boop/ember-atlas-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Ember Atlas** — a lantern-and-cartographer maze game. You chart eight
procedural maze pages by lantern light: corridors you explore ink themselves
onto the cartographer's map, brass keys open locked doors, compass pulses
chalk the next true turns in teal, and every wrong turn burns lantern oil
that orange flasks refill. Reach the glowing green EXIT on each page; every
run is timed and step-counted, and pages grow larger, loopier and more
locked as the atlas goes on. Play with arrow keys / WASD, or click a corridor you
have already charted to walk back along it. Static files only, no network,
procedural WebAudio.

## How to play

- **Move:** arrow keys / WASD, or click an already-charted corridor to walk a
  chalked route there (clicks into unexplored dark are refused — explore first).
- **C** compass pulse (limited charges) reveals the next true turns in teal;
  **B** toggles the chalk trail, **R** restarts the page, **M** mutes.
- Brass keys open locked doors, orange flasks refill lantern oil, and dead
  ends burn extra oil — the map inks in as you explore, the green EXIT is
  always marked, and every page is timed and step-counted.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 in desktop Chrome
```

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
