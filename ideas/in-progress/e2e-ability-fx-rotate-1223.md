---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Rotate the ability-fx e2e per-hero loops by UTC day

Owner priority SUPER HIGH: full e2e 15-30 min. tests/e2e/ability-fx.spec.ts is listed at 426 s (tools/ci/e2e-durations.json). Earlier trims:
ideas/done/e2e-30min-trim-ability-fx-1221.md (13%, kept), ideas/done/e2e-ability-fx-unit-pinned-1222.md (-35%). Now the cast and super loops
run a UTC-day quarter by default (DOM-free picker tests/e2e/support/day-subset.ts, same pattern as hero-portrait-shot.spec.ts); the snag
tests and the lavax super (the audit's graphics-fix pin) run every time. TTE_E2E_ABILITY_FX_FULL=1 or SHOT_DIR runs everything.
