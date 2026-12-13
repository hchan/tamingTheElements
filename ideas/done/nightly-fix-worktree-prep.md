---
status: done
sim: no
size: small
blocked-by: none
added: 2026-11-29
---
# Nightly fix: a prep-only failure must not close the sha

Cause (one line): the 2026-11-29T07:54Z run used the pre-02:15 code that wrote the bare blocker "could not prepare the fix worktree" (12-16 GB free disk, a fresh 1.1 GB worktree per night); the reason was lost, and the status then marked c4cabb0 "already handled", so no later run ever retried it.

Already shipped by earlier packages: step name and full text in the blocker (79ac3b71c, a0434f962), self-heal of locked/branch-held worktrees (6a1d3e654), disk guard and `blocked: disk` (0af324c8e), worktree reuse (d0368cbad), node_modules wipe before retry (1948a6fdb).

This package: `prepOnlyFailure` in tools/ci/nightly-fix-prep.ts. A prior status for the same sha with no results and only prep/disk blockers is retried instead of "already handled".
Test: tests/repo/nightly-fix-command-b.test.ts "retries a sha whose earlier run only failed to prepare the worktree" (fails without the change).
Evidence: see the commit; `nightly:fix --dry-run` output quoted in the report.
