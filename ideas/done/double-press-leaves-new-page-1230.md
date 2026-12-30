---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A second press of Begin next chapter or Retry saving does not leave the page

## Goal

Both buttons vanish once the save lands and hand the focus to a link. A second or mashed Enter, Space or A then followed it:
past the Snag unlocked notice to the Garrison, or off the results screen to Current Objectives.

## Files

- `src/ui/settle-presses.ts`
- `src/game/app/settle-presses.ts`
- `src/ui/screens/objectives.ts`
- `src/game/app/flow-results.ts`
- `src/ui/screens/objectives-mashed-press.dom.test.ts`
- `src/game/app/flow-retry-save.dom.test.ts`

## Outcome

Confirmed by `src/ui/screens/objectives-mashed-press.dom.test.ts` (five seeded press sequences) and
`src/game/app/flow-retry-save.dom.test.ts`, which failed before the fix. Both links now use the same half-second rest as the
result cards (`settlePresses`, moved to `src/ui`). Mouse clicks and Tab are unchanged.

Not proven: no browser run and no real gamepad.
