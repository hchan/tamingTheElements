---
status: brainstorm
size: S
added: 2026-11-30
---

# tests/repo/smoke-budget.test.ts failed to load in a worktree

A builder's full tests/repo run reported smoke-budget.test.ts failing to load (not in its diff). Reproduce on main, find the cause, fix or record it in tools/ci/known-red.json. Test: the file loads.

## Outcome

Not reproducible on main or in a fresh worktree with node_modules linked (3 tests pass). Cause: the spec ran `playwright test --list` at collection time via a cwd-relative `node_modules/.bin/playwright`, so any listing failure (no node_modules in the worktree, run from another cwd, timeout) made the whole FILE fail to load. Fix: path resolved from the file location, cwd pinned to the repo root, listing moved into `beforeAll` (120 s) so a failure is a normal red test with a message.
