---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# Escape while composing Japanese or Chinese text closes the online chat

## Goal

With an input method, Escape drops the text being converted. In the online chat box that Escape also closed the chat panel
and took the focus away.

## Outcome

Fixed: the chat dock leaves an Escape that is part of a composition to the input method (it still keeps the key from the
fight). Test, seen failing first: `src/game/app/online-chat-view.dom.test.ts`. No browser run; real input methods are unproven.

## Files

- `ideas/done/chat-escape-during-ime-composition-1230.md`
- `src/game/app/online-chat-view.ts`
- `src/game/app/online-chat-view.dom.test.ts`
- `docs/qa-regressions/2026-12-30-chat-escape-during-composition.md`
- `docs/QA-REGRESSIONS.md`
