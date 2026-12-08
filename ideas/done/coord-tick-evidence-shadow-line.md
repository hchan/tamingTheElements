---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# coord:tick line for the evidence-shadow report

## Problem

The `evidence-shadow-report` summary is not shown in coord:tick, so the shadow data for slice 5h is not seen every tick.

## Proposed fix

Show the summary (N rows, allow/refuse) as one coord:tick line. Blocked until the 8 held branches touching tools/ci/coord-tick.ts merge.

## Test

A coord-tick test asserts the line appears with the row counts.
