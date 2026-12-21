# QA regressions ledger

One row per owner-reported defect. A report is not fixed until a test that fails on the old main exists and its row is added here (rule in [CLAUDE.md](../CLAUDE.md); checked for done bug ideas by `tests/repo/done-bug-ideas-name-a-test.test.ts`). Screenshot is a path for visual bugs, `none` otherwise.

| Date | Owner report | Cause | Pinning test | Screenshot |
| --- | --- | --- | --- | --- |
| 2026-12-19 | Hotbar key numbers are not in order | Key labels followed slot data order, not the key order (idea `hud-hotbar-key-order-1220`) | see the idea `hud-hotbar-key-order-1220` | none |
| 2026-12-19 | Abyssor and Umbrel face the wrong way | Their map strips were drawn facing the opposite way (idea [hero-facing-abyssor-umbrel-picker-1220](../ideas/done/hero-facing-abyssor-umbrel-picker-1220.md)) | `tests/repo/strip-facing.test.ts` | none |
| 2026-12-19 | World Tour "Stage 1 of 9" screen scrolls, Fight is off screen | Stage screen was about 1760 px tall at 1900x995 (idea world-tour-stage-screen-fits-viewport-1220, not yet on main) | tests/e2e/tour-stage-fits-viewport.spec.ts (lands with that idea) | none |
| 2026-12-20 | Morblass vs sindarosa logs 87,561 (really 22M in one hit) fireball damage | A Homing gem vertical shot crawled at under 1 px/tick and a Fireball grows 2% a tick uncapped (idea [morblass-sindarosa-fireball-damage-87k-1220](../ideas/done/morblass-sindarosa-fireball-damage-87k-1220.md)) | `src/core/sim/systems/arcade/gem-effects.test.ts` (Homing never slows the main axis of a vertical shot) | none |
| 2026-12-20 | Umbrel is facing the wrong way (third report) | The painted sheet reads left (tendrils on the left) but was declared `front`, so it was never mirrored (idea [umbrel-faces-wrong-way-arena-1220](../ideas/done/umbrel-faces-wrong-way-arena-1220.md)) | `src/game/views/native-facing-umbrel.test.ts` | `.scratch/shots/after-umbrel-vs-treenoc.png` (before: `before-umbrel-vs-treenoc.png`) in the fix worktree |
