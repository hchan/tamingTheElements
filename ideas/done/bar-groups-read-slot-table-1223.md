---
status: done
priority: low
added: 2026-12-23
---

# S3b: the HUD bar groups duplicate the slot layout that ARCADE_SLOT_TABLE in src/core/data/arcade-slots.ts now declares

## Problem

S3b: the HUD bar groups duplicate the slot layout that ARCADE_SLOT_TABLE in src/core/data/arcade-slots.ts now declares

## Proposed fix

`bar-groups.ts` derives `groupOf` and `GROUP_ORDER` from `ARCADE_SLOT_TABLE` (now exported from the core index); the depcruise exception for bar-groups.test.ts is removed. Output unchanged.

## Test

`src/game/hud/bar-groups.test.ts` "bar groups read the slot table" (old literal copied as expected value; a table row moved to another group fails it, confirmed) plus the parity case.

## Outcome

Done: bar reads the table; test `src/game/hud/bar-groups.test.ts`. No screenshot owed: the equality test proves byte-identical groups and order. input.ts and action-bar.ts remain open.
