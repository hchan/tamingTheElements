---
status: done
added: 2026-12-02
---

# Nightly status: tolerate small PC/Mac clock skew

## Problem

`ageOf` in `tools/ci/nightly-status.ts` treats any timestamp even 1 s in the future as "age unknown (timestamp in the future)". The PC writes the status and the Mac reads it; their clocks differ by seconds, so a fresh status can show as unknown.

## Proposed fix

Add `FUTURE_SKEW_TOLERANCE_MS = 120_000`. A time up to that far ahead reads `0 h old`; beyond it keeps the unknown-future text.

## Test

`corepack pnpm exec vitest run tests/repo/nightly-status-dedupe-age.test.ts`: the boundary case (+5 s and +120 s read `0 h old`, +121 s reads unknown) fails without the change.
