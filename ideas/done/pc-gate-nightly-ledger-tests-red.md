---
status: done
added: 2026-12-02
---

# PC gate red: nightly-e2e ledger tests fail in the PC snapshot

## Problem

The PC gate (Linux) failed 15 tests: 11 in tests/repo/nightly-e2e-ledger.test.ts and 4 in tests/repo/nightly-e2e-run-ledger.test.ts ("expected [] to deeply equal [rows]"). Cause: `appendRun` in tools/ci/run-ledger.ts throws off `process.platform === 'darwin'` (the ledger has one writer machine, the Mac); `appendRunSafe` swallows the error, so on Linux nothing is written and the tests read an empty ledger. They only passed on the Mac.

## Proposed fix

Both test files pin `process.platform` to darwin in beforeEach and restore it in afterEach. Production stays Mac-only on purpose.

## Test

Repro: append `Object.defineProperty(process, 'platform', { value: 'linux' })` to the unfixed test files gives exactly 15 failed / 4 passed (as on the PC); with the fix and the same line, all 19 pass.
