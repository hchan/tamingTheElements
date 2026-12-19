---
status: in-progress
priority: medium
added: 2026-12-01
---
# T8 B: push-path ledger source

Added `tools/ci/nightly-push-source.ts`: `readMode`, `loadLedger`, `e2eLines`, `pcRows`, `exemptShasFromRows`, `diffLines`. Compare is the default, `TTE_PUSH_READ_LEGACY=1` forces legacy. Tests: `tests/repo/nightly-push-source.test.ts`.

## Progress
- DONE slice: module and tests (nothing wired into nightly-push.ts yet).
- OPEN slice: wire the readers in nightly-push.ts after T8 A splits it; log `diffLines` results and `unavailableLine`.
