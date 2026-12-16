---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of more app helper tests

Method as in mutation-probe-game-app-input-1216 (one perl mutation per run, sibling test only, non-zero count checked, reverted by checkout). 6 modules, 52 mutations; cases in src/game/app/app-helpers-2-mutation-probes.test.ts. No real bugs found.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| hidden-mmr | K boundary `<=`; floor+1; window min; draw score | red x4 | |
| hidden-mmr | `distance <= window` to `<`; `floor(wait)` to round | green | boundary gap pairs; 1.9 s wait floors |
| rating-elo | month/day lower bounds, day > 31, month index, draw, K | red x6 | |
| rating-elo | round to floor; `month > 12` to `>=`; season reset round to floor | green | loss 1500 v 1400 gives 1480; month 12 ok, 13 null; reset of 1501 |
| rating-elo | `season > rec.season` to `>=` | green | none: equivalent (same season handled first); older-season case pinned anyway |
| stun-bar-model | dizzy, max, value, warning bounds | red x4 | |
| stun-bar-model | `dizzyTotalTicks > 0` to `>=` | green | none: equivalent (x/0 clamps to 1) |
| tour-hour | void check flipped | red | |
| tour-hour | Noon favours fire to air; eclipse clock | green | favoured element per hour, index wrap both ways, eclipse clock |
| tour-summary | won flag, continues used, team join | red x3 | |
| online-pick | length checks, bench count, repeat, trailing, min/max, partner2 | red x9 | |
| online-pick | `slice(0, n)` to `slice(0, 2)` | green | host without bench keeps joiner bench out |
| online-pick | `& 0x7f`, `seed >>> 0`, count `> 3` | green | none: equivalent (ASCII slugs; setUint32 coerces; length check rejects) |
