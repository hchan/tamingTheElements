---
status: brainstorm
added: 2026-12-24
sim: no
size: S
class: visual
priority: medium
---

# Mote Swarm pre-live play check

## Goal

Play Wispera's Mote Swarm in a real browser with both switches on (`MINIONS_ENABLED`, `ARCADE_AI_STRIKE_MINION_ON`) in a throwaway state, find defects and fix the display ones. So far it was judged only from stills against Pax. Parent: [archon-adept-minion-foundation](archon-adept-minion-foundation.md). The switches stay off.

## Files

`src/game/fx/mote-swarm-paint.ts`, `src/game/fx/trap-fx.ts` and their tests.

## Test

A failing-first unit test beside each fix.

## Acceptance

Cast, hunt, touch, expiry, Cleanse at full reach, the enemy's swarm, readability on four element stages and against small, large and tall heroes (reduced motion and high contrast too), the 2v2 refusal and motion over successive ticks are each recorded as seen, fixed or not reproduced; tests to change at go-live are listed.
