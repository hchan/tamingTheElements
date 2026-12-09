---
status: done
added: 2026-12-01
---

# pc-greens: missed hours are cumulative and use Node TZ

## Problem

`tools/ci/pc-greens.ts` (line 45) computes missed hours cumulatively and with the Node process timezone, so the figure shifts with TZ and double counts.

## Proposed fix

Reuse `slo-logic` for the missed-hours computation (per-window, fixed timezone).

## Test

Unit test run under two `TZ` values giving the same missed hours, and a case showing non-cumulative counts.
