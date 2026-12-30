---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# The Online screen's Reload button keeps the chosen heroes

## Goal

Old, odd or damaged stored data: check what the game's own page reload carries over, and that each item comes back once.

## Files

- `src/game/platform/reload-advice.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-keeps-picks.dom.test.ts`

## Outcome

After "Update needed, reload the page" the Online screen's Reload button reloaded without telling the pickers, so the chosen
heroes (Online, Versus and World Tour) were lost. It now uses the same reload as the "Reload page" button.
Test: `src/game/app/online-quick-keeps-picks.dom.test.ts` (fails on the old code).
