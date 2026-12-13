---
status: idea
added: 2026-12-12
priority: low
---

# Training: numpad motion notation line

Slice 2 of [sf-special-move-inputs](../done/sf-special-move-inputs.md): wire the history formatter into a Training readout. Queue after the `training-panel-keys-display-below-first-screen` claim releases (both touch training.ts), and after `cast-lock-silence-banner-wire` (both edit the orphan guard allowlist).

- **Files:** src/game/app/training.ts, the training dom test covering the sampler, tests/repo/no-orphan-game-modules.test.ts
- **Goal:** turn the sampler's `cmd` direction bits into a dir8 index (-1 neutral), keep ~40 samples, show `formatHistory(collapseHistory(dirs), { skipNeutral: true })` as a "Motion: 2 3 6" line in the `trainingHistory` box, hidden with the Inputs toggle. Screen-relative notation (facing 1), noted in a comment. Remove input-history from ALLOWED.
- **Test:** hold down, down+right, right gives `2 3 6`; hiding inputs hides the line; orphan guard passes.
- **Acceptance:** input-history.ts has a production importer; gate:fast green.
