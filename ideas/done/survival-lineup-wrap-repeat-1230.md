---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A very long Survival run can meet the same foe two rounds running

## Goal

Survival promises a new foe each round. The line-up holds 200 foes and then goes round again; with some run seeds its last foe
is its first one, so rounds 200 and 201 (and each wrap after) are against the same foe. Found by a test, not reported by a player.

## Outcome

A line-up that ends on its first foe drops that last entry, in Versus and World Tour Survival alike. Earlier rounds are unchanged.
Test: `src/game/app/survival-lineup-wrap.test.ts` (fails without the fix).

## Files

- `src/game/app/survival-run.ts`
- `src/game/app/arcade-survival.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/survival-lineup-wrap.test.ts`
