---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e-nightly-set-drop-exclude

## Problem

tools/ci/e2e-nightly-set.json has `exclude: ["roster24-shot.spec.ts"]`, now redundant: that spec is 428 s, over redMaxSec 120.

## Proposed fix

Drop the exclude once the selector test pins the redMaxSec behaviour.

## Test

The selector test asserts a spec over redMaxSec is excluded without an explicit exclude entry.
