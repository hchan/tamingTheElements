---
status: done
progress: 2026-11-29 install retry wipes node_modules; test in tests/repo/nightly-fix-prep.test.ts (fails without the change, proven)
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# Nightly fix: "could not prepare the fix worktree" (c4cabb0, 2026-11-29T07:54Z)

Cause (one line): the exact failing step of that run is unrecoverable (the status and log predate a0434f962, which now keeps the full prep text); the worktree add path has self-heal and no leftover branch or worktree exists, so the likely cause is `pnpm install` failing in the reused fix worktree while the disk sat at 99-100% (ENOSPC leaves a half-written node_modules that an identical retry cannot repair).

Fix: tools/ci/nightly-fix-prep.ts removes `node_modules` of the fix worktree before the one install retry. Test: tests/repo/nightly-fix-prep.test.ts. If it recurs, the status blocker now names the step and output.
