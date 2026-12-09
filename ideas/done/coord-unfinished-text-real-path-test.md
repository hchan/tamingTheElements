---
status: done
sim: no
size: S
added: 2026-12-08
---

# Real-git test for unfinishedText

`tests/repo/coord-state.test.ts` stubs `showCoord`'s `unfinished` parameter because the real scan of ~190 worktrees took ~24 s. The
existing `coord-worktrees.test.ts` only uses a fake `GitRun`. Add a fast test (`coord-worktrees-real-git.test.ts`) that builds a temp
repo outside the main checkout and runs the real `unfinishedText` (dirty and 0-ahead worktrees listed, clean-ahead not), under 3 s.
