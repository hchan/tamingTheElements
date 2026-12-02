---
status: done
added: 2026-12-02
---

# E2E red rerun queue (E4)

## Problem

Short e2e reds were rerun by hand; no dedupe, rate limit or round cap.

## Proposed fix

tools/ci/e2e-red-queue.ts: state keyed spec@sha in tte-gate/e2e-red-queue.json, one batched rerun (<=150 tests, --repeat-each 3) through the e2e router, 1 job per hour, none 22:30-07:00, 3 rounds then needs-human, router holds (89/94/95/96) recorded and not counted. E5 wires it up.

## Test

tests/repo/e2e-red-queue.test.ts.
