---
status: done
added: 2026-12-02
sim: no
size: S
---

# tests/repo tmpdir migration, slice 2

## Problem

tests/repo files write fixtures to os.tmpdir(), against the repo no-/tmp rule.

## Proposed fix

Move the last allowlist slice (red-triage, red-notices, redmain-*, scout-pool-check-each-slug, stop-agent-pool-hook, wt-sync) to .scratch.

## Test

The guard tests/repo/no-tmpdir-in-tests.test.ts with a smaller allowlist.
