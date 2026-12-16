---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of the rest of a11y and platform (2026-12-16)

Method: flip one condition, boundary or constant in the production file, run only the module's test file, expect red, `git checkout` the mutation
away; a green non-equivalent mutation got a test case that is red with it and green without. Not touched: modules named in
mutation-probe-game-platform-1216.md, src/core, production files (all reverted). No src/game/data or src/game/text exists.
Modules (5): platform/ability-text, platform/splash-art, platform/ff-list, a11y/announcer (Announcer, LowHealthWatch, tagNotReady),
a11y/createLiveRegion. About 40 mutations; ff-list and tagNotReady were already red on every probe, so they have no row.

| Module | Mutation (first run green) | Result | Test added |
| --- | --- | --- | --- |
| ability-text | `pmPercent` divisor 10 to 20 | gap | exact percent per element line |
| ability-text | elemental line swaps ARMOR_PM for DAMAGE_PM; fire text "more" to "less" | gap | exact fire/earth/air lines from the core constants |
| ability-text | guard text `GUARD_CHIP_PM / 10` to `/ 100`; trap `TRAP_TEAM_MAX + 1` | gap | guard and trap text quote the core numbers |
| splash-art | drop `j !== null` (JSON `null` body becomes the index, later lookup throws) | gap, real | null body is `{}` and lookups still work |
| splash-art | drop `cached === p` guard (a stale failure evicts a newer cache) | gap | late rejection of an old fetch keeps the new cache |
| splash-art | `STAGE_ELEMENT_LIST` order swapped | gap | fixed UI order pinned |
| announcer | `rearmAbove` 0.4 to 0.3, `>` to `>=`; `criticalAt` 0.25 to 0.3 | gap | announcer-limits.test.ts: 0.4 and 0.35 stay disarmed, 0.41 re-arms, 0.26 silent |
| announcer | default `minGapMs` 1500 to 1000; default `repeatMs` 6000 to 5000 | gap | 1499/1500 ms and 5999/6000 ms edges, normal and transient |
| announcer | `t - prev < repeat` to `<=`; transient `>=` to `>` | gap | exact-boundary repeat cases |
| live region | `ASSERTIVE_CLEAR_MS` 4000 to 3000 | gap | clear delay asserted as 4000 |
| announcer | `maxQueue` default 3 to 4, gap `>=` to `>` in say/flush, trap-first drop, `tagNotReady` `<= 0` | already red | none |
