---
status: done
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---
# A match menu you open in an Online fight no longer shuts by itself

## Goal

In an Online fight a message (waiting for the other player, link stalled) opens the match menu by itself and closes it again when
the message ends. If the player closed that menu and opened it again, it still counted as the message's menu and shut under them.
A press that landed just after the message opened the menu closed it.

## Files

- `src/game/app/online-quick-view.ts`
- `src/game/app/online-quick-view.dom.test.ts`
- `ideas/done/online-menu-stays-open-1228.md`

## Outcome

- Once the player presses the menu icon or Escape, the menu is theirs: no message closes it. A press within 0.6 s of a message
  opening the menu keeps it open.
- Tests: `src/game/app/online-quick-view.dom.test.ts` (three new cases, all failed before the fix).
- Found from `tests/e2e/online-p2-action-bar.spec.ts`, unstable in the full browser run of 6a57b68: Leave was visible, then the
  link chip stayed hidden. That this fault caused that red is likely, not proven: the run kept no record of the message.
