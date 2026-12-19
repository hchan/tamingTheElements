---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Weak tests in src/game/fx, round 4

Replaced `toBeDefined()` guards with value assertions: `ambient-weather-view-state.test.ts` (state, emitters, blend), `idle-aura-reexport.test.ts` (real LINE_STRIDE, LineKind, shape tables), `fx-6-mutation-probes.test.ts` (whiteNoise returns the created buffer). Each fails against a broken source (checked locally, reverted). Left alone: `not.toThrow()` guards that also assert side effects or are crash-guard tests.

Closed 2026-12-19: shipped in cd7a33f96
