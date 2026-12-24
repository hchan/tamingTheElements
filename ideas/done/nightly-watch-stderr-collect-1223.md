---
status: done
priority: high
added: 2026-12-23
---

# Nightly watcher collects red runs at once

## Problem

The watcher's real `run` helper in tools/ci/nightly-watch.ts inherited stderr and returned `stderr: ''`, so `waitSaysEnded` never saw gpu:wait's `job <id>: failed (rc N)` line. A red run made gpu:wait exit 1, the watcher logged "gpu:wait failed with exit 1; not collecting" and the run sat uncollected 17-19 min. The id compared is the raw id passed to gpu:wait, the same form jobs.ts prints, so no change was needed there.

## Proposed fix

Export `spawnRun`: capture stderr (still echoed) and return it.

## Test

tests/repo/nightly-watch.test.ts "a real gpu:wait exit 1 with the failed line on stderr leads to exactly one collect-and-fix".

## Outcome

Fixed; the test above fails with the old stderr-less runner and passes now.
