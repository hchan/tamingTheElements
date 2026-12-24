---
status: in-progress
class: tooling
added: 2026-12-24
priority: medium
sim: no
---

# e2e: retried arena tests (30-60 s stalls) and leftover touch tests

## Problem

The full PC browser run on dcda32b02 (175 tests, 14m18s, 3 workers) passed, but three tests failed once and passed on retry: arcade-local "touch buttons sit over the P1 boxes only" (60 s timeout), arcade Rematch click (30 s `locator.click` timeout, stuck at "performing click action") and tutorial.spec.ts:88 (60 s timeout). Touch-only tests should be gone since 2026-11-19 (no phone or touch support).

## Plan

1. Remove touch-only browser tests, keeping any non-touch coverage.
2. Find out from the collected evidence what the page does during the stalls; fix only a proven cause.
