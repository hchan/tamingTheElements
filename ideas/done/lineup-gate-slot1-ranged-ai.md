---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
---

# lineup-gate-slot1-ranged-ai

**Goal:** Add a line-up gate for slot-1 ranged AI.

**Why:** Ranged heroes in slot 1 fight at melee range, see ranged-heroes-fight-at-melee-range findings.

**Acceptance:** Gate fails when a slot-1 ranged AI's median fight distance is under its band; thresholds in a data file, test imports them.

## What shipped (2026-11-28)

Nightly line-up gate `tools/ci/ranged-spacing-gates.ts` (+ `ranged-spacing-gates.json` bands, `tests/repo/ranged-spacing-gates.test.ts`, step in `nightly-fun-gates.yml`, TESTING.md row). Slot-1 ranged = first ability is range/debuff/omni (11 of 24 heroes); fails when the median ranged-hit distance is under the hero's band. Bands calibrated to today's AI (90% of measured medians 80-170 px). `range-probe.ts` now also keeps ranged-only distances. No package.json script (not a +deps WP); run via `pnpm exec tsx`.
