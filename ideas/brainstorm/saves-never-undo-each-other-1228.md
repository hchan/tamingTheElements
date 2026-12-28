---
status: idea
class: bug
added: 2026-12-28
priority: high
size: small
sim: no
---
# Two parts of the game that save at the same time never undo each other

## Goal

Settings, key bindings, Online ladder results, World Tour clears and objectives each load the whole save, change one part and write
all of it back. When two overlap (Settings open during a fight whose result is saved, or two results close together), the later
write may put back the older copy and lose the other change. Find out whether that happens, and fix it if it does.

## Files

- `src/ui/screens/settings.ts`
- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/objectives.ts`
- `src/game/app/online-ladder.ts`
- `src/game/app/tour-clears.ts`
- `src/game/app/flow-results.ts`
- `src/game/platform/storage/update-save.ts`
- `src/game/platform/storage/update-save.test.ts`

## Progress

- OPEN slice: reproduce with tests, then fix the callers that lose a change.
