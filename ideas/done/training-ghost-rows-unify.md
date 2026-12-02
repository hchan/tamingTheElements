---
status: done
added: 2026-12-01
sim: no
size: S
---

# Training panel: unify the two ghost rows

## Problem

The Training panel now has two ghost rows. "Ghost" cycles Off, P1 and P2 of the newest replay (training-ghost-picker, done). "Ghost replay" (branch worktree-agent-ab0287eb297018a37, held for merge) picks any saved replay. Two rows for one feature confuse players.

## Proposed fix

blocked-by: worktree-agent-ab0287eb297018a37 merging. Merge them into one row: choose the replay (default newest) and the side (Off/P1/P2) in src/game/app/training-panel-model.ts and training.ts; keep the row disabled with a note when no replay is saved. Player words only.

## Test

Model test: one ghost row, values cover Off plus P1/P2 for the default replay, a picked replay overrides it, and the row is disabled with no saved replay.
