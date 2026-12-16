---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probes: views and fx helpers, batch 3

Hand-mutated 16 mutants in fire-blast-fade, clamp01, display-scale and hero-scale (not probed before). 14 killed by new
`src/game/views/views-fx-3-mutation-probes.test.ts`; one more survivor (wallSettleX `dL` without `Math.max(0, ..)`) got a case and is now killed.
Two equivalent mutants get no test: `arcadeHeroScale` `h <= 0` to `h < 0` (h = 0 gives Infinity, min is 2 either way) and `clampSpanX` `min < lo` to `<=` (shift 0 at equality).
No production edits kept.
