---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
shipped: coord:show prints an `== unfinished builders ==` block (tools/ci/coord-worktrees.ts) listing dirty or 0-ahead worktrees
---

# coord-show-uncommitted-builders

**Goal:** `pnpm coord:show` lists builders whose worktree has uncommitted work or whose branch is 0 commits ahead of main.

**Why:** Finished-looking builders that never committed are invisible and their work is lost or stalls merges.

**Acceptance:** Test with fake worktrees: dirty tree and 0-ahead branch each appear with a reason; clean ahead branches do not.

**Shipped:** tools/ci/stalled-builders.ts (pure, injectable git) adds a "stalled builders" section to `pnpm coord:show` for dirty or 0-ahead builder worktrees; test in tests/repo/stalled-builders.test.ts.
