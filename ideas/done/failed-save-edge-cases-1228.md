---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# An unsaved fight is saved once, to its own save, and never claimed as saved when it was not

## Goal

Fix three faults a review found around a fight result that failed to save: a Retry still running when the next fight
ends, tester mode's throwaway slot, and a new game started before Retry.

## Files

- src/game/app/owed-fights.ts
- src/game/app/flow-ctx.ts
- src/game/app/flow-screens.ts
- src/game/app/flow-results.ts
- src/game/app/flow-ctx.dom.test.ts
- src/game/app/flow-retry-save.dom.test.ts
- ideas/done/failed-save-edge-cases-1228.md

## Outcome

Tests: `src/game/app/flow-retry-save.dom.test.ts`.

- A Retry still running when the next fight ended saved the earlier fight twice, and its late answer cleared a newer unsaved
  fight. Each unsaved fight is now kept on its own, and one that a write has in hand is skipped by others. Nothing waits for a
  Retry, so one that never answers holds nothing up; the results say the earlier fight is still being saved.
- An unsaved fight of the real save went into the tester slot. It now stays owed to the slot it was fought on.
- After a new game, Retry added nothing and removed the warning as if it had saved. New game now drops the unsaved fights of
  its slot. A save replaced another way (an import) makes Retry say the fight was not added.
- Not handled: a Retry that never answers leaves its own fight unsaved until the page goes (writing it again could save it
  twice). Unsaved fights are held in memory only. No real browser was run.
