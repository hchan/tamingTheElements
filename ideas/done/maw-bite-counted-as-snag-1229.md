---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Ashen Maw's bite counted as a Snag on the result card

## Goal

A sprung Ashen Maw showed as both SNAGS 1 and TRAPS 1.

## Outcome

A root that follows the owner's spike trap in the same tick is no longer counted as a Snag. Test: `src/game/hud/trap-feedback-real.test.ts` (real sim fight, failed first). Not checked in a browser.
