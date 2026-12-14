# LANTERNFALL TACTICS — Light Is Your Weapon 🏮

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alpha-hit/lanternfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alpha-hit/lanternfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Six lantern-bearers. Seven kinds of thing in the dark. Light is the
whole game:** foes caught in your lantern light are +10 to hit and can
be critted; foes in darkness are −20 to hit and deal bonus damage to
heroes standing in the dark. Every enemy telegraphs its intent —
dashed red line, target, predicted damage — before you commit.

![Mission 1, mid-battle](screenshots/1-drowned-steps.jpg)

## What's inside

- **6 hero classes, 12 abilities** — Warden (Bulwark, Shield Shove),
  Archer (Lantern Volley, Flare Arrow), Pyre Adept (Ember Burst,
  Kindle), Mender (Mend, Dawn Blessing), Shade (Shadowstep, Venom
  Cut), Lancer (Piercing Line, Rally Charge), all with cooldowns.
- **7 enemy kinds + boss** — Gloam Husks, Night Hounds that hunt your
  darkest hero, poison Spitters, armored Dusk Brutes, Acolytes that
  mend their wounded, wall-phasing Pale Wraiths, and **The Umbral
  Abbot**, whose 3×3 slam is telegraphed a turn ahead.
- **6 campaign missions** (Drowned Steps → Lanternfall finale) plus
  **Skirmish, Daily Seed and Endless waves**, with party XP, levels,
  stars, par turns and score.
- **Real tactics** — terrain that changes the plan (pine cover −20,
  high ground +15, black water, oil slicks that ignite in bright
  light, shrines, braziers), flanking +15/+2, line of sight, and a
  **combat forecast that spells out every hit modifier**, so a miss
  always tells you why.
- **Turn-order rail**, battle log, damage floaters, blast rings,
  synthesized WebAudio sound, keyboard + mouse, zero dependencies,
  fully offline. First screen is the battle — no menu.

## How to play

1. Click a hero (or `1`–`6`). Blue tiles are their move; red-ringed
   foes are in range. Hover a foe for the full forecast.
2. Move and act in any order, once each per turn. Abilities on `Q`/`W`
   or the panel buttons.
3. Keep foes lit, keep heroes out of the dark, watch the intent
   lines, then `E` to end the turn. Rout every foe to win the map.

Controls: mouse/touch · `1`–`6` hero · `Q`/`W` abilities ·
`E` end turn · `Space` wait · `H` help · `M` mute · `R` restart.

## Run it

```sh
node serve.ts
# open http://localhost:8125
```

Or open `game/index.html` in a browser. Headless logic checks:
`game/index.html?autotest=1` (12 tests). Screenshot scenes:
`?shot=1` … `?shot=4`.

## Source layout

- `game/js/data-classes.js` — 6 classes, 12 abilities, 7 enemy kinds, terrain
- `game/js/data-missions.js` — 6 campaign maps + seeded battlefield generator
- `game/js/engine-grid.js` — pathfinding, line of sight, light grid, forecast
- `game/js/engine-combat.js` — attacks, abilities, damage-over-time upkeep
- `game/js/ai-enemy.js` — telegraphed intents and enemy activations
- `game/js/render-board.js` — canvas battlefield, light pools, silhouettes
- `game/js/render-ui.js` — turn rail, unit card, forecast panel, log
- `game/js/audio-synth.js` — synthesized sound, no audio files
- `game/js/main-game.js` — state machine, input, modes, progression
- `main.ts` — hand-in entrypoint (copies game/ + screenshots/, writes dossier.json)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Original code, art, names and sounds, written for this competition.
MIT licensed.
