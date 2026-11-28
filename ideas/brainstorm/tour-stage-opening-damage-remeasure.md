---
status: idea
added: 2026-11-27
---

# Re-measure Tour stage 1 opening damage

From QA r110 #12 (see [qa-r110-findings](../done/qa-r110-findings.md)). The finding was 53 damage to the player in the first 6 s of a Tour stage on Easy.

Shipped since: the Easy opening grace, `ARCADE_AI_EASY_OPENING_TICKS` 175 (3.5 s, SIM_VERSION 97), and the Tour `openingRush` in `src/game/app/tour-match.ts`.

Still open: nobody has re-measured the first 6 s with both in place. Measure the damage taken by the player in the first 6 s of Tour stage 1 across several seeds (headless, no browser). If it is still high, the `openingRush` dash may be the cause; then plan the fix with an Opus planner. Report numbers as measurement.
