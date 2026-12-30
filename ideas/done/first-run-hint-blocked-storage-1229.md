---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Got it sticks while the browser blocks storage

## Goal

With browser storage blocked, the first-fight card came back in every fight after Got it, and every World Tour stage card kept
its Controls rows. Other device choices already last until the page goes; this one does too.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/first-run-hint-blocked.dom.test.ts`

## Outcome

Test: `src/game/app/first-run-hint-blocked.dom.test.ts` (failed before the fix). A new visit still shows the card again, as
nothing can be kept. Not covered: storage that reads but refuses writes (full or old private mode) still repeats the card.
Unproven: no real browser run.
