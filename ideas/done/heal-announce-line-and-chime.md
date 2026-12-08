---
status: done
added: 2026-12-01
---

# Test announceHeal line and chime

## Problem

`announceHeal` in `src/game/fx/heal-fx.ts` says the HEALED live-region line and calls the Arena's `audio.healed(mine)` chime, but `src/game/fx/heal-fx.test.ts` never exercises it, so dropping the chime call would go unnoticed.

## Proposed fix

Add an `announceHeal` describe block to `heal-fx.test.ts`. No source change, no sim change.

## Test

`announceHeal` calls `say` once with HEALED and `audio.healed(mine)` once for both teams; a scene without audio (or without `healed`) does not throw. Mutation check: removing the `healed` call makes the test fail.
