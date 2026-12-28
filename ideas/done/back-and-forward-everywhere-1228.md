---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Back gets past addresses that only pass you on, and a screen left while loading is never built

## Goal

Check the browser's Back and Forward buttons, reload and typed addresses on every #hash screen and fix what a player would notice.

## Files

- src/game/app/lazy-screen.ts
- src/game/app/lazy-screen.test.ts
- src/game/app/redirect-back.dom.test.ts
- src/game/app/flow-ctx.ts
- src/game/app/flow-screens.ts
- src/game/app/flow-results.ts
- src/game/app/flow-kit.ts
- src/game/app/flow-screen-table.dom.test.ts
- src/game/app/main.ts
- src/ui/dom.ts
- src/ui/screens/guide-lazy.ts
- src/ui/screens/guide-lazy.dom.test.ts

## Progress

- Read the router, the screen hosts and the screens with late renders or timers.
- Two faults fixed, each with a test that failed on the old code.

## Outcome

- A result or fight address with nothing behind it (#victory, #loading, #battleground), the end of #newGame and a screen that fails to
  load pushed a second history entry, so Back landed on the old address and was passed on again. The entry is now replaced
  (`replaceHash`). Tests: `src/game/app/redirect-back.dom.test.ts`, `src/game/app/lazy-screen.test.ts`,
  `src/ui/screens/guide-lazy.dom.test.ts`.
- A lazy screen left before its chunk arrived was still built over the next screen and took its keyboard focus. It is no longer built.
  Test: `src/game/app/lazy-screen.test.ts`.
- Not changed: typing #newGame still writes a new save over the old one without asking (no screen links to it).
- Not proven: no real browser was run. Chrome may already skip some script-made history entries on Back.
