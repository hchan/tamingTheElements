---
status: idea
added: 2026-12-12
priority: medium
---

# Flip TERRAIN_FIRE_BURN_ENABLED on (SIM_VERSION 164)

Sim change, size M. The re-measure ([terrain-fire-burn-remeasure-1212](../done/terrain-fire-burn-remeasure-1212.md)) gave GO in both Arcade modes (1v1 max move 1.6 pp, 2v2 max 3.3 pp, no stalemates or timeouts; measurements against the SIM 163 baselines).

Files: `src/core/sim/arcade-numbers.ts` (flag at about line 266), SIM_VERSION constant, goldens and balance baselines (re-record with the stated reason "fire-burn terrain go-live"), `ideas/brainstorm/archon-terrain-rules.md` progress line, any test that pins the flag.

test: existing terrain tests flipped to the live value, plus one test that a burning-terrain tile applies burn in a sim run; goldens match in Node.
acceptance: gate:commit in the worktree (risk row, `check:builder --pc-only`), `balance:compare` inside tolerance, `--seeds-2v2 32` repeat recorded in the commit.
