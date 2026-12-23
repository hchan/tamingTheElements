---
status: done
priority: low
added: 2026-12-23
---

# pc:gate tick does not submit while the PC probe says down; status says pc-down instead of a stale running job

## Problem

With the 4060 unplugged, `pc:gate status` printed `queue place running (stale)` for a pending job and tick gave no uniform skip line.

## Proposed fix

Tick consults the cached pc:probe verdict (already wired as `pcDown`), prints `pc-gate: skip (pc down, probe <age>)` and submits nothing; status prints `queue place pc down` when the probe says down.

## Test

tests/repo/pc-gate-tick-skip-pc-down.test.ts

## Outcome

Tick prints `pc-gate: skip (pc down, probe <age>)` and status shows `queue place pc down`; test: tests/repo/pc-gate-tick-skip-pc-down.test.ts.
