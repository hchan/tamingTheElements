---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of arena-logic, arena-feeds, cast-sounds and hero-voice (scenes and audio)

About 60 one-line mutations applied by hand (perl), only the sibling test run (non-zero counts checked), then reverted by `git checkout -- <file>`. Only 4 modules had pure helpers no earlier probe named (arena-logic, arena-feeds, cast-sounds, hero-voice); the other scenes need a Phaser scene and src/game/assets and audio were mostly probed before, so fewer than 6 modules were probed. 18 survivors got a case in src/game/scenes/scenes-audio-6-mutation-probes.test.ts that goes red with the mutation. No real bugs found.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| arena-logic | playbackFrame `Math.max(1, speed)` to 0 | speed 0 and 0.25 run one tick |
| arena-logic | syncArcadeBg unconditional setTexture / setVisible(true) / setVisible(false) | spies: no call when unchanged |
| arena-logic | demoMatch foe slice from p1 instead of p2 | base with two foes keeps the second |
| arena-feeds | feedMotion clears on every event; feedCcDr forwards roundStarted; feedCleanse default element void to fire | spy doubles |
| cast-sounds | ReadyChimeThrottle gap `<` to `<=`, gap 25 to 24, `fired = readyTick <= tick` to `<` | exact-gap sequence |
| hero-voice | KO filter/pitch bend, tagIn/ko base voice, `?? -1` defaults | exact tune and resolver args |

Equivalent, left: castSoundFor `sprite === ''` (the ALIAS/IDS lookup already returns undefined).
