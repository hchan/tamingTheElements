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
- `src/game/platform/storage/local-save-store.ts`
- `src/game/platform/hero-lesson-done.ts`
- `src/game/app/refused-writes.dom.test.ts`

## Outcome

Tests, both failed before their fix: `src/game/app/first-run-hint-blocked.dom.test.ts` (blocked) and
`src/game/app/refused-writes.dom.test.ts` (storage that reads but refuses writes: the card, the Tour Controls row, the
Practice pointer, lesson done marks and volume). A new visit starts over, as nothing can be kept. Unproven: no real browser run.
