---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Trim tests/e2e/arcade-tag-rest.spec.ts (213 s of 7106 s in the 2026-12-21 full run)

Job raw-20261221-140400-full-6e4f73 (12ca251). Skipped: ability-fx and arcade-pan (trimmed 2026-12-20), arcade (done on another branch), arcade-weather (trimmed 2026-12-21, ecc95d9). Fold the reduced-motion test into the swap-press test to save one arena boot; measure on the PC; keep only if green and at least 20 percent faster.

## Result (not kept)

Folding the reduced-motion test into the swap-press test: before 49 s wall (test sum 42 s; job raw-20261221-184633-short-0a0b29), after 40 s (sum 34.4 s; job raw-20261221-190527-short-fa7851), 18 percent, under the 20 percent bar; reverted. The spec is only about 40 s alone: the 213 s in the full run is 4-worker contention, so per-spec trims of this size do not move the 30 min target. Remaining boots: 3v3, 1v1, swap press.

## Outcome

Not kept: 18 percent saving, under the 20 percent bar; the fold was reverted on this branch and only the measurement is recorded.
