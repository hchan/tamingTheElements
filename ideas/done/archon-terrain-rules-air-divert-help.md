---
status: done
priority: medium
added: 2026-12-12
---

# archon-terrain-rules-air-divert-help

## Problem

The air-divert terrain rule is live (SIM_VERSION 157) but Help and the design doc did not mention it.

## Proposed fix

One Help line (`ARENA_AIR_DIVERT`, first note of "Reading the arena" in `src/ui/screens/help-guide.ts`) and the rule under FUN-DESIGN 2.15, described as `shotDiverted` does it: air stage only, shots of non-air heroes, +1 vertical velocity per tick inside an air patch.

## Test

`tests/repo/help-arena-words.test.ts`: the note is in `ARENA_NOTES`, plain words, no banned terms.

Done 2026-12-12.
