---
status: done
priority: low
added: 2026-12-24
---

# coord:tick records the kill of a hung pc:gate tick

## Problem
coord:tick kills a hung `pc:gate tick` at 240 s; the kill is silent in the summary, so a hung gate looks like a quiet tick.

## Proposed fix
Add the kill (step name, 240 s) to the one-line summary.

## Test
Unit test of the coord-tick summary with a stubbed step that exceeds the limit.

## Outcome
Already implemented: tools/ci/coord-tick.ts:94-96 (`redLine`) labels a killed step `RED <name> TIMEOUT after <limit> s (killed)`, shown in the summary; the test is tests/repo/coord-tick.test.ts:200-204 (`labels a timed-out step TIMEOUT with name and limit`, also `RED pc:gate tick TIMEOUT after 600 s`). coord-tick's per-step limit is 600 s (STEP_TIMEOUT_MS); the 240 s limit is pc-gate's own internal watchdog (tools/ci/pc-gate.ts:89 TICK_MAX_MS), which exits on its own and so shows as a non-zero step, not a coord-tick kill. No code change.
