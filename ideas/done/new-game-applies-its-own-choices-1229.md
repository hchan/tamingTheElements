---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A new save takes effect at once, and the export note names everything that stays behind

## Goal

Find real faults in save export, import and New game as a player uses them.

## Files

- `src/game/app/flow-screens.ts`
- `src/ui/screens/settings-sections.ts`
- `src/game/app/new-game-applies-save.dom.test.ts`
- `src/ui/screens/settings-export.dom.test.ts`

## Outcome

Two faults, each failing on the old code.

- After a new save from `#newGame`, the replaced save's custom keys, size and high contrast stayed live until a reload, and Key
  Bindings showed the old keys (`src/game/app/new-game-applies-save.dom.test.ts`).
- The "Not in the export" line left out on-screen buttons, finished lessons, the Online name and chat settings
  (`src/ui/screens/settings-export.dom.test.ts`).

Probed with DOM tests with no fault: export then import on a fresh profile; empty, cut-off, large, newer-version, foreign and
over-limit files; Cancel, Escape and leaving at the question; the same file twice and after a refusal. No browser run.
