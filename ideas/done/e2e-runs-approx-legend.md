---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e-runs-approx-legend

## Problem

`pnpm e2e:runs` marks a fallback duration with `~` but prints no legend.

## Proposed fix

Print a footer line explaining `~` (fallback duration, not measured).

## Test

Output test: a row with a fallback duration is followed by the legend line.
