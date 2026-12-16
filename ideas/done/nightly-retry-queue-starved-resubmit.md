---
status: done
added: 2026-12-16
priority: medium
---

# Nightly fix: one bounded re-submit when the classification retry starved in the PC queue

On 2026-12-16 (de63fb7) the classification retry ran the full 40 min RERUN_TIMEOUT_MS and was killed (router exit 1, SIGKILL, timed out), most likely never getting a PC slot. The loop then stopped with no rounds. Evidence now names the cause class (nightly-retry-stop-evidence). Next: when the cause class is `queued-never-started`, do exactly one re-submit with a reduced timeout that still ends before the 07:00 hard stop, then treat reds as real only if that also stops. Test: a fake `sh` returning a queued timeout once, then a green retry, classifies flaky; two stops block. Files: tools/ci/nightly-fix-prep.ts, tools/ci/nightly-fix-logic-judge.ts.

Outcome (2026-12-16): shouldResubmitRetry/retryStopCause in nightly-fix-logic-judge.ts, one 20 min re-submit in nightly-fix-prep.ts; tested in tests/repo/nightly-fix-retry-stop.test.ts.

Outcome (2026-12-16): retryStopCause/shouldResubmitRetry in nightly-fix-logic-judge.ts, one 20 min re-submit in nightly-fix-prep.ts; tested in tests/repo/nightly-fix-retry-stop.test.ts.
