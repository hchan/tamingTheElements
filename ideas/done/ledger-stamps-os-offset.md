---
status: done
added: 2026-12-02
---

# e2e-runs and ledger-verify stamps use OS clock

## Problem

`pnpm e2e:runs` (tools/ci/e2e-runs.ts) and `pnpm run-ledger:verify tail` (tools/ci/run-ledger-verify.ts) printed time stamps in Node's local clock, which can lag the OS by an hour (tz data), so they disagreed with launchd and with `pc:greens`.

## Proposed fix

Both now call `localStamp(iso, offsetMin)` from tools/ci/pc-greens.ts with `osOffsetMin(new Date())`, as pc:greens does. `tableText(rep, offsetMin = 0)` and `tail(dir, { offsetMin })` take the offset; the CLI entry points pass the OS offset.

## Test

tests/repo/ledger-stamps-os-offset.test.ts: with a 60-minute offset both outputs show the stamp one hour later than with 0.
