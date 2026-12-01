---
status: done
added: 2026-12-01
---

# pc-gate MISSED alarm: count verdicts, not submissions

## Problem

The pc-gate MISSED alarm counts submissions, not verdicts, so a submitted job that never produced a verdict looks fine.

## Proposed fix

Switch the MISSED count to verdict-based, reusing slo-logic once it lands.

## Test

Unit test: submissions without verdicts raise MISSED; verdicts clear it (fails on the submission count).
