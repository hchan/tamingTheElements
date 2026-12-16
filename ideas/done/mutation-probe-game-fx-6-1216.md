---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probes: game fx, audio and platform helpers 6

Flipped constants and conditions in `color-css.ts`, `platform/text.ts`, `game-speed-setting.ts`, `damage-numbers-setting.ts`, `volume-setting.ts`, `audio/hit-variety.ts` and `audio/white-noise.ts` (16 mutants, all unimported by any `*-mutation-probes` test). Each goes red against `src/game/fx/fx-6-mutation-probes.test.ts`; production files reverted by checkout. Not separately run against the sibling tests, so which mutants the siblings already caught is not recorded.
