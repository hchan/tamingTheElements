---
status: done
priority: low
added: 2026-12-08
---
# Super jump AI gentler trigger (dark)

Goal: narrow when the AI leaps so the super jump drift (NO-GO in super-jump-balance-measure-slice) can shrink. Flags stay false, goldens unchanged, no SIM bump.

Built: Hard only (ARCADE_AI_SUPER_JUMP_MIN_LEVEL), lane 120 -> 60 px, and only in the first 25 of every 150 ticks (`view.tick % 150`, about 1 in 6). Tests: tests/repo/arcade-super-jump-gentle.test.ts (mutation: MIN_LEVEL = Normal fails it).

Result (measurement, 2026-12-10, local flip of SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON to true, reverted): all deltas +0.0pp, arcade 1v1 full roster (24 heroes, all 41.3-57.9%, inside 40-60) and 2v2 (all within 0.0pp of baseline). Verdict: GO on the numbers, but VACUOUS: tools/sim/balance.ts plays level 1 (Normal) only, so a Hard-only leap never fires in the tournament. Hard-level drift is unmeasured; a go-live needs a Hard tournament (new baseline) first. Parked, no further retune.
