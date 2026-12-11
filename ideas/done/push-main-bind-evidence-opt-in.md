---
status: done
added: 2026-12-10
priority: medium
---

# push-main: bindEvidence opt-in

Parent: rearch-evidence-and-single-pusher (slice "caller wiring: push-main.ts").

`realDeps` in tools/ci/push-main.ts now passes `bindEvidence: TTE_BIND_EVIDENCE === '1'`, the same opt-in as nightly-fix-land.ts. Default stays off (shadow only).
Tests in tests/repo/push-main.test.ts: false when env unset, true with the flag, and a refusing ledger blocks the push only with the flag set. pusher.ts untouched.
