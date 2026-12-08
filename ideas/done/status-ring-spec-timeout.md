---
status: done
added: 2026-12-02
---

# status-ring "draw, stack and clear" hits the 300 s test timeout (nightly)

## Problem

Nightly red: tests/e2e/status-ring.spec.ts:78 "status rings draw, stack and clear" timed out at 300000 ms. Nothing waits on a missing asset: the spec is long. Measured 2026-12-02 on the PC (job 20261202-074435-short-bd8454, main 24ba772, before any change): both variants passed at 4.6 min (about 276 s of the 300 s budget), so any extra load tips them over. Cost is about 27 screenshots and 12 pixel diffs per variant on SwiftShader (roughly 10 s each).

## Proposed fix

Split each variant into a state test (draw, stack, clear; no screenshots) and a pixel test (tiles vs the no-status crop, idle noise sweep, tide motion), each with its own 300 s budget. Done in tests/e2e/status-ring.spec.ts. Raising the timeout again (150 -> 300 s was already done) only delays the next red.

## Test

`pnpm e2e -- tests/e2e/status-ring.spec.ts`: 6 tests green, none above about 3 min. Long gate (no @smoke): visual, slow.

## Result (2026-12-02)

First split (state + pixel) left the pixel test at 4.4 min; final split is state, left, right and tide tests (x2 for reduced motion). PC job raw-20261202-091541-short-a3c91c: 10 passed; state 7-10 s, left 45 s, right 34 s, tide 3.6 min (normal) and 3.4 min (reduced). The tide test is still the slowest (about 216 s of 300 s): its idle-noise sweep (10 shots) is only used by the reduced-motion bound, so skipping the sweep in normal mode would save about 2 min. Not done here (needs another 11 min PC run).
