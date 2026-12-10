---
status: done
priority: low
added: 2026-12-08
---

# Element gems G4: mount slice

Mount the existing gem view modules in the real arena (slice of [element-gems-g4](../brainstorm/element-gems-g4.md)). Done: `src/game/fx/gem-view.ts`
draws the untaken gems of the round in the stage element and a pickup or fizzle burst per `gemTaken` event, reduced motion holds a steady glow,
mounted as a lazy chunk by arena-lazy-views and fed by the tick pipeline `gemFx` sink. Unit test `gem-view.test.ts`, probe `arena.gems()`,
long-gate screenshot spec `tests/e2e/arcade-gems-view.spec.ts`. The Giant ring, HUD icon, audio cue, screen-reader line and a burst screenshot stay in the parent idea.
