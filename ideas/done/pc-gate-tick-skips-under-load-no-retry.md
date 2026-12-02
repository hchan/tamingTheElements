---
status: done
added: 2026-12-01
sim: no
size: S
---

# pc:gate tick does nothing under Mac load and does not retry

## Problem

`pnpm pc:gate tick` printed "skipped, Mac load1 32.6 >= 28" and did nothing until the next tick (10 min later), even while a
freeze-lifting collect was pending. Collecting a finished PC job is cheap; only submitting is heavy.

## Proposed fix

Under load, still run the collect step and skip only the submit (collect-only mode). Alternatively a bounded retry through
`sh tools/ci/wait-until.sh --timeout SEC --interval SEC -- <load below cap>` (no bare sleep loops).

## Test

A tick test with a stubbed load of 32.6 and a pending finished job expects collect to run and submit not to; it fails today because the whole tick is skipped.
