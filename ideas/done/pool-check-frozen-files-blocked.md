---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool-check-frozen-files-blocked

## Problem

pool:check --next lists nightly-push-pending-night-blocker as a candidate although it needs merge-queue* and nightly-push* files, which are frozen until after the 02:00 push.

## Proposed fix

Add a frozen-paths list; ideas whose `files:` or body names a frozen path are reported as `blocked frozen`.

## Test

A fixture idea naming a frozen path is reported `blocked frozen`, not as a candidate.
