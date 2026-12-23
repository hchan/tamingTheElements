---
status: done
priority: low
added: 2026-12-23
---

# First half of slice S3 of action-bar-rethink-hero-kits: one frozen bar-slot table (kind, group, hero slot), unread, with a parity test against groupOf

## Problem

The bar's box kinds, their groups and the hero slots live only as a switch in `groupOf` (src/game/hud/bar-groups.ts); slice S3 needs one table.

## Proposed fix

`src/core/data/arcade-slots.ts`: frozen `ARCADE_SLOT_TABLE` (12 kinds, group, hero slots 1..3). Dark: unread, not exported from the core index.

## Test

`src/core/data/arcade-slots.test.ts` and a parity case in `src/game/hud/bar-groups.test.ts`.

## Outcome

Built dark. Tests: `src/core/data/arcade-slots.test.ts` (unique kinds, hero slots 1..3 once each, frozen) and `src/game/hud/bar-groups.test.ts` "bar slot table parity" (fails when a row's group is edited). depcruise rule core-only-via-index got a pathNot for that one test file.
