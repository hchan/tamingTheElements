---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Online chat sends text that a browser extension wrote into the box

## Goal

Ad and tracker blockers, password managers, grammar checkers, form fillers, dark-mode and reader extensions, extension errors and media-control extensions do not break the game.

## Files

- src/game/app/online-chat-view.ts
- src/game/app/online-chat-view.dom.test.ts
- index.html
- src/game/boot/entry-failure.dom.test.ts

## Outcome

Text written into the chat box with no `input` event (or only `change`) left Send dead and Enter did nothing; a too long rewrite kept the old byte count. The dock now counts again on `change` and before it sends. Test: src/game/app/online-chat-view.dom.test.ts (seen failing without the fix).

Checked, fine: no game code listens for window `error` or `unhandledrejection` once the entry script runs (only the stylesheet retry), so extension errors never end a fight or open an error page; keydown events with no `key` or `code` (autofill) do not throw; sound is Web Audio only, with no media elements; no asset file or lazy chunk name matches a common blocker pattern, and no class or id certainly matches a generic hiding rule; nothing reads document.body or head children, and dark-mode style elements change nothing the code reads.

The start-up error handler in `index.html` also answered an extension's own error with "The game did not load"; it now ignores errors from extension addresses. Test: `src/game/boot/entry-failure.dom.test.ts` (seen failing without the fix).
