---
status: idea
priority: low
added: 2026-12-23
class: balance
size: S
---
# Echo chime 9/800: 64-seed 2v2 measure

## Problem

The 16-seed 2v2 run (echo-chime-remeasure-9-800-8-700, on branch commit 4a3624ad26) put 9/800 at Quarrak +5.5 pp, marginal. A 64-seed 2v2 run is required before any flag flip.

## Proposed fix

Measurement only. Scratch copies under `.scratch/echo64/{a,off}` (a = 9/800 with the three chime flags on, off = untouched), `--ruleset arcade --team-size 2 --seeds-2v2 64`, through cpu-slot. Bar: no hero moves 5 pp or more, 0 stalemates and timeouts.

## Test

Status 2026-12-23: flags-on run (a) finished, `.scratch/echo64/a.json`. Its printout compares against the committed 8-seed baseline, so it is not like for like and gives no verdict. The flags-off 64-seed run (`.scratch/echo64/off.json`) was still running when this was committed. Verdict pending: compare a.json to off.json per hero.
