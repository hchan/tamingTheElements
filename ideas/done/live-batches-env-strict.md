---
status: done
added: 2026-12-01
---

# live-match TTE_BATCHES=abc runs zero batches and prints OK

## Problem

`TTE_BATCHES=abc` gave NaN: zero batches sent, `n < NaN` false, so `lost` stayed false and the run printed OK (false pass).

## Proposed fix

Parse strictly (digits only, positive integer, default 20) in `tools/live-match-args.ts`; `main` exits 2 on any other value.

## Test

`tests/repo/live-match-batches.test.ts` (unit only; never contacts a relay).

Done: 2026-12-01, strict `parseBatches` plus exit 2 in live-match (live-batches-env-strict).
