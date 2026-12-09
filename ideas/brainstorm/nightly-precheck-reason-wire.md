---
status: idea
added: 2026-12-02
source: nightly-precheck-names-failing-files (slice 2)
sim: no
size: S
blocked-by: nightly-e2e freeze
priority: medium
---

# Nightly: wire precheckReason into the not-run reason

## Problem

`precheckReason(sha, failing)` now exists in tools/ci/nightly-precheck.ts (pure, tested), but tools/ci/nightly-e2e.ts lines ~162-163 still build the fixed string `precheck failed at <sha7>; not submitted` for both the alarm and `fail(...)`, so `e2e:runs` and the SLO line show no cause. nightly-e2e.ts is frozen until after the 02:00 push.

## Proposed fix

At nightly-e2e.ts ~148-163 (the precheck-failed branch), compute `const reason = precheckReason(sha, <precheck status>.failing ?? [])` and use it in both `notRunAlarm(...)` and `fail(sha, null, reason)`. Keep the `precheck failed` prefix (nightly-precheck-retry.ts matches `startsWith('precheck failed')`).

## Test

Extend tests/repo/nightly-e2e-cli.test.ts: a red precheck with failing names `tests/repo/x.test.ts` yields a not-run reason containing that file name and still starting with `precheck failed`; fails before the wiring.
