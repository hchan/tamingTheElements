---
status: done
added: 2026-12-02
sim: no
size: S
---

# Migrate tests/repo fixtures off os.tmpdir() (slice 1 of 6)

## Problem

53 tests/repo files write fixtures to os.tmpdir(), against the repo no-/tmp rule. They are listed in the allowlist of tests/repo/no-tmpdir-in-tests.test.ts.

## Proposed fix

Move them to the gitignored .scratch in slices of 10, shrinking the allowlist. Slice 1: browser-slot-owner, check-pc, coord-state-lease, cpu-slot-pc-only, cpu-slot, coord-state, e2e-failure-detail, gate-pc-slot-release, gate-locks, gate-pc.

## Test

The guard tests/repo/no-tmpdir-in-tests.test.ts with a smaller allowlist.
