---
status: done
added: 2026-12-02
---
# nightly-diagnose: rev-list failure skips the missed-push check with exit 0

## Problem

When origin/main exists but git rev-list fails, nightly:diagnose skips the missed-push check and exits 0, which reads as fine.

## Proposed fix

Exit 22 (unavailable) with a one-line reason on rev-list failure.

## Test

Test with a failing rev-list runner: exit 22 and the reason line.
