---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for pc-gate-nightly

## Problem

tools/ci/pc-gate-nightly.ts (readNightly, readNightlyStart, realNightlyIo) had no unit tests.

## Fix

tests/repo/pc-gate-nightly-unit.test.ts covers every branch with injected io (clock, read, mtime, warn) plus a real-fs
check in a temp dir under .scratch/. No source change, no bug found.

## Test

`vitest run tests/repo/pc-gate-nightly-unit.test.ts` (12 tests).
