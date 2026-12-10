---
status: done
priority: low
added: 2026-12-08
---

# nightly-fix-prep uses the same this-night freshness rule

Goal: tools/ci/nightly-fix-prep.ts (fix-loop path) judged status freshness with `statusUsable(notBefore = job start)`, so a 00:28 full run was stale there while the clean-push path accepted it via `statusIsThisNights`. Use the one helper in both paths.

Done: prepNight uses `statusIsThisNights` when a job start is given (else `statusUsable`). Test: tests/repo/nightly-fix-prep-this-night.test.ts (mutation-proved). The older "not collected by this run" test now uses a next-night notBefore.
