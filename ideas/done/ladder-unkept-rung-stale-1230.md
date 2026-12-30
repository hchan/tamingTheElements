---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A Ladder rung the browser refused hid the rung another tab stored later

## Goal

Storage full at a Ladder knockout, then freed, then a second tab climbs: the first tab kept showing its own unsaved rung and its
next fight wrote over the second tab's climb.

## Files

- `src/game/app/tour-challenges.ts`
- `src/game/app/ladder-unkept-rung-1230.test.ts`

## Outcome

The unsaved rung is held only while the stored rung is still the one it failed to replace, as `held-storage` does for a Tour
run. Test: `src/game/app/ladder-unkept-rung-1230.test.ts` (failed before the fix). No browser run.
