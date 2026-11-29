---
status: idea
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# gate:commit shows 2 failed tests in 1 file on main (2026-11-29)

A builder's `gate:commit` at main 305079cd2 plus a test-only commit (9d99c77fd) failed in the test step: 1 failed file, 2 failed tests of 11389, in 239 s. The log did not name the tests.
Task: run `corepack pnpm test` in a fresh worktree, name the two failing tests, check whether they fail on main without 9d99c77fd, and fix the cause or record it in `tools/ci/known-red.json` (shared file: one builder only; check claims). Repeat runs before and after; a flake needs repeats.
Files: found by the run. Acceptance: `gate:commit` green on the merged main.
