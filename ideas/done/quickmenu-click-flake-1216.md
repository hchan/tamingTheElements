---
title: online-result spec flakes on the #quickMenu click (match ends under the click)
status: done
priority: medium
size: S
added: 2026-12-16
---

3 of 30 first-try runs of tests/e2e/online-result.spec.ts ("Play again starts a second agreed match", "the pinned storage notice covers no control") failed on `locator('#quickMenu').click` timing out at 30 s.

## Findings (read-only diagnosis, from the error-context.md call logs of the PC run 20261216-125329-short-7b114a)

- Cause: the shared `pickAndReady` helper opens and closes the match menu icon right after the arena starts, but the match is short (`?matchticks=300`, 6 s of sim). When the match ends under the click, `show('ended')` hides the icon (`menu.hidden = !live`) and the click waits for a visible button until timeout. The log shows `<div id="quickPanel" class="menuPage onlineScreen onlineQuick onlineEnded"> intercepts pointer events`, then "element is not visible".
- Second, real UI bug seen in the same logs: the icon stayed `aria-expanded="true"` after the match ended. `stopArena` removes the `onlineLive` class before `show('ended')`, so the `live !== hasClass` check in online-quick-view.ts never closed the panel; `panelOpen` and `aria-expanded` went stale until the next match.

## Fix

- online-quick-view.ts: `show()` closes the panel whenever the state is not `playing`.
- online-result.spec.ts: the helper no longer clicks the icon (the fold toggle is covered by online-p2-action-bar.spec.ts and the dom test); a repo test pins that.

## Open

- tests/e2e/online-p2-action-bar.spec.ts `pickAndReady` has the same icon click against a short match; same remedy if it flakes.
