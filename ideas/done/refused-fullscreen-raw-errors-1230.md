---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# A refused full screen request, and raw error strings on screen

## Goal

A refused full screen request is handled and said to the player. No player screen prints a browser or library error.

## Outcome

The full screen button and F key now say "Your browser did not allow full screen." and leave no unhandled rejection.
Error screens, save export/import/storage, results saving, the Replay Viewer's open and copy, and the tester panel show
plain words; the raw message goes to the console (and `data-cause` on error screens). The dev-only Game Master is unchanged.

Tests: `src/game/boot/presentation.dom.test.ts`, `src/game/boot/error-screen.dom.test.ts`,
`tests/repo/no-raw-error-text-on-screen.test.ts`.

Not checked: no browser run or screenshot.
