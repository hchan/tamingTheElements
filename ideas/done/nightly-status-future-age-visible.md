---
status: done
added: 2026-12-02
---

# Nightly status: a future timestamp must not read as fresh

## Problem

In `tools/ci/nightly-status.ts`, `ageText` clamps a future `finishedAt` (clock skew) to `0 h old`, so a stale status looks fresh. `staleRedNote` repeats the same age expression instead of calling `ageText`, so the two can drift.

## Proposed fix

Add a shared `ageOf(iso, nowMs)`: unparseable gives `age unknown`, a future time gives `age unknown (timestamp in the future)`. `ageText` and `staleRedNote` both call it.

## Test

`corepack pnpm exec vitest run tests/repo/nightly-status-dedupe-age.test.ts`: the future-timestamp case (changed from `0 h old`) and a `staleRedNote` case fail without the fix.
