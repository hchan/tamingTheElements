---
status: done
priority: medium
added: 2026-12-01
---
# T8 B: push-path ledger source

Added `tools/ci/nightly-push-source.ts`: `readMode`, `loadLedger`, `e2eLines`, `pcRows`, `exemptShasFromRows`, `diffLines`. Compare is the default, `TTE_PUSH_READ_LEGACY=1` forces legacy. Tests: `tests/repo/nightly-push-source.test.ts`.

## Progress
- DONE slice: module and tests (nothing wired into nightly-push.ts yet).
- DONE slice (was stale OPEN): readers wired in nightly-push.ts (imports `diffLines`, `loadLedger`, `pcRows`, `readMode`, `unavailableLine` from nightly-push-source) by commit 345631103 (t8d1-pc-blockers-both-views).

## Outcome

Closed 2026-12-20: commit 345631103 wired the readers into tools/ci/nightly-push.ts and tools/ci/nightly-pc-gate.ts; tests/repo/nightly-push-pc-source.test.ts and tests/repo/nightly-push-source.test.ts cover them. Other readers (nightly-e2e, nightly-diagnose, nightly-fix-gate-reds) also import the module.
