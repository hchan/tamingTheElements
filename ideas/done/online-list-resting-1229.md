---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The open games list did not say the service is resting

## Goal
A "resting" notice must rest the Online screen from the open games list too, as it does after Find an opponent.

## Files
- `src/game/app/online-lobby-link.ts`
- `src/game/app/online-quick-live.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-lobby-resting.dom.test.ts`

## Outcome
Fixed. Test: `src/game/app/online-lobby-resting.dom.test.ts` (all three cases failed before, with the fake service).
The list dropped the notice: it kept offering Host and Find an opponent, then said only "Open games unavailable" with a
button that asked the switched-off service again, and the wait was not stored. Not run against the real service or in a browser.
