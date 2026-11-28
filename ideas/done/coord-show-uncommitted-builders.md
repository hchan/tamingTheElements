---
status: done
shipped: coord:show prints an `== unfinished builders ==` block (tools/ci/coord-worktrees.ts) listing dirty or 0-ahead worktrees
added: 2026-11-28
priority: medium
sim: no
size: S
---

# coord-show-uncommitted-builders

**Goal:** `pnpm coord:show` lists builders whose worktree has uncommitted work or whose branch is 0 commits ahead of main.

**Why:** Finished-looking builders that never committed are invisible and their work is lost or stalls merges.

**Acceptance:** Test with fake worktrees: dirty tree and 0-ahead branch each appear with a reason; clean ahead branches do not.
