---
status: done
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---
# Messages in an Online fight show by themselves, and only you open or close the match menu

## Goal

In an Online fight a message (waiting for the other player, link stalled) opened the whole match menu by itself and shut it again
when the message ended. A press on the menu icon or Escape around that moment did the opposite of what the player meant, and a
menu the player had opened could shut under them.

## Files

- `src/game/app/online-quick-view.ts`
- `src/game/app/online-quick-view.dom.test.ts`
- `src/game/app/online-bad-link.dom.test.ts`
- `src/ui/styles/main/22-online-live.css`
- `tests/repo/online-live-panel-order-css.test.ts`
- `docs/qa/online-message-by-itself-1228.png`
- `ideas/done/online-menu-stays-open-1228.md`

## Outcome

- The message line shows by itself under the top bars, with the menu open or closed, and catches no clicks. Only the menu icon
  and Escape open or close the menu.
- Tests, all failed before the change: `src/game/app/online-quick-view.dom.test.ts` (a message never opens or closes the menu),
  `src/game/app/online-bad-link.dom.test.ts` (a stalled fight leaves the menu closed), and
  `tests/repo/online-live-panel-order-css.test.ts` (the line shows with the menu closed).
- Found from `tests/e2e/online-p2-action-bar.spec.ts`, unstable in the full browser run of 6a57b68. A first try (ignore a press
  just after a message) still failed one of six repeats; that run's trace shows the message "Waiting for the connection..."
  opening the menu between the test's clicks.
