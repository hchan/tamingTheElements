---
status: done
priority: low
added: 2026-12-23
---

# Trim slow e2e spec ability-fx for the 30-min target

## Problem

Trim slow e2e spec ability-fx for the 30-min target

## Proposed fix

No change: spec already trimmed (see git log); measured 50.1 s default day, 31.1 s pinned set.

## Test

tests/e2e/ability-fx.spec.ts unchanged.

## Outcome

Spec ability-fx.spec.ts: no change. Already rotated and trimmed; the remaining fold (snag into chips test, 3.6 s of 31.1 s, about 12%) is under the 20% bar. Numbers in ideas/in-progress/e2e-30min-cheaper-boot-1221.md Progress.
