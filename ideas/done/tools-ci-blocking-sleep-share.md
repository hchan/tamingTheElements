---
status: done
added: 2026-12-15
priority: medium
---

# Share the blocking sleep in tools/ci

## Problem

`Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)` was copied inline across tools/ci.

## Findings

Added `blockingSleep` to tools/sleep.ts; gate-locks, coord-state, pc-run-ledger, nightly-watch and pusher (re-export) use it. A ratchet test (tests/repo/tools-ci-blocking-sleep-share.test.ts) lists the remaining copies (mq-add, nightly-fix, pool-check) to migrate.
