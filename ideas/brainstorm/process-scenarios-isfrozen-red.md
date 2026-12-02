---
status: idea
added: 2026-12-02
sim: no
size: S
---

# process-scenarios isFrozen test is red on main

## Problem

tests/repo/process-scenarios.test.ts "isFrozen reads the status file freeze flag" expects `isFrozen('/g', () => { throw new Error('nope'); })` to be false, but tools/ci/merge-queue-pure.ts now fails closed (true) for any non-ENOENT read error. Red with and without the tmpdir migration (slice 5). Also tests/repo/pool-check-blocked-by-deps, pool-check-running-gate, pool-next-body-blocker and pool-next-none-and-frozen leave empty dirs in .scratch (they were not in the allowlist, so already migrated but never cleaned).

## Proposed fix

Make the test throw an ENOENT-coded error for the "missing file" case and add a second case asserting fail-closed (true) for other errors. Add rmSync cleanup to the four tests that leave empty dirs.

## Test

process-scenarios passes; .scratch is empty after the four pool tests run.
