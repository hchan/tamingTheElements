---
status: done
priority: low
added: 2026-12-23
---

# Measure APOCALYPSE_HOLD_ENABLED (1v1 + 2v2, 64 seeds)

## Problem

`APOCALYPSE_HOLD_ENABLED` (src/core/sim/systems/arcade/apocalypse.ts) is listed "Not measured" in docs/design/dark-flags.md. The earlier go-live measure covered `APOCALYPSE_ENABLED` (already true), not the hold input.

## Proposed fix

None here. Measure only: flag flipped to true locally, reverted (`git diff -- src` empty at commit). No src, golden, baseline or SIM_VERSION change.

## Progress

- 2026-12-23: claimed; flag-off then flag-on runs done; verdict below.

## Test

Same seeds, flag off vs flag on (the stored baseline uses 16 seeds, so it is not the reference here):

- 1v1: `TTE_CPU_LOAD_WAIT=1 TTE_CPU_SLOT_NO_CANCEL=1 corepack pnpm balance:compare --ruleset arcade --seeds 64 --out <json>`
- 2v2: same with `--team-size 2`.

Raw outputs were kept in the builder worktree `.scratch/apocalypse-hold-measure-1223/` (off-*/on-* json and logs).

## Outcome

**GO** against the 5 pp bar (the flag does not move balance); the measure shows the hold is nearly a no-op for scripted AI.

1v1 (24 heroes, 17664 matches each side): largest mover umbrel +0.6 pp; no hero over 2 pp. Stalemates 8 -> 9, timeouts 0 -> 0. Melee vs ranged 44.2% -> 44.2% (unchanged).

2v2 (default roster, 17664 matches each side): largest mover wispera +1.0 pp, hyalia -0.5, lavax -0.5; no hero over 2 pp. Stalemates 1 -> 1, timeouts 0 -> 0. Melee vs ranged 49.4% -> 49.4%.

Rough interval: about 1470 games per hero per run, so one-run noise is roughly +-1.3 pp (1 sigma, estimate); the runs share seeds so paired noise is lower. All deltas (max 1.0 pp) are inside noise and far below 5 pp.

Caveat: scripted AI rarely holds Super in the Apocalypse window, so this measures AI behaviour, not human hold feel. The hold is an input-feel change; the go-live decision needs a play check, not more balance runs.

Note: the stored arcade baselines use 16 seeds, so `balance:compare --seeds 64` against them shows unrelated 64-vs-16 seed noise (2v2 shows 4 FAILs in the flag-off run itself); only the off-vs-on pair is meaningful.

dark-flags.md verdict cell to update: Measured 2026-12-23: GO (balance neutral, max delta 1.0 pp 1v1+2v2, 64 seeds; ideas/done/apocalypse-hold-measure-1223.md).
