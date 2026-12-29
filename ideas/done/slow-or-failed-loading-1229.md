---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A player on a slow or failing connection is told what did not load

## Goal

Trace what the published game shows when a first load is slow, when a picture, sound or code file fails, when the connection
drops before a fight, and when browser storage is missing. Fix only what leaves a player stuck or with no explanation.

## Files

- `index.html`
- `src/game/boot/entry-failure.dom.test.ts`
- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/key-bindings-pad-lost.dom.test.ts`

## Outcome

Two gaps fixed, each with a test that fails on the old code:

- The entry style file that does not load is asked for once more. If that fails too the page says "Part of the game did not
  load. Reload the page to fix it." with a Reload button. Before, the game showed unstyled and said nothing.
  `src/game/boot/entry-failure.dom.test.ts`
- Key Bindings whose gamepad section's code file is gone says so, with Reload page. Before, the section was just missing.
  `src/ui/screens/key-bindings-pad-lost.dom.test.ts`

Seen on the PC in headless Chromium (temporary spec, 4 passed): dropped once gives a styled menu with nothing said; missing
gives the message over the unstyled menu; the gamepad message.

Already covered, not repeated: failed pictures and sounds, lost or late code files at menu screens and fights, the failed
entry script, offline wording, blocked browser storage (`missing-pictures-and-stuck-loading-1225`, `loading-failures-1227`,
`quiet-code-retry-1227`, `slow-downloads-1228`, `world-tour-when-storage-fails-1229`).

Left as is:

- On a slow first visit the screen is blank until the style file arrives, then shows "Loading..." with no moving progress
  until the menu code arrives. A request that hangs without failing stays on "Loading..." until the browser gives up.
- Only Chromium was tried.
