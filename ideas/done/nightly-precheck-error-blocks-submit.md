---
status: done
added: 2026-12-13
priority: high
---

# Nightly precheck error after a red gate blocks the submit

`precheck()` in `tools/ci/nightly-e2e.ts` returned 'error' when anything threw (writePrecheck, recordEvidence, mkdtemp), even after `gate:commit` had already failed; the caller blocks only on 'fail', so the night submitted e2e on a red sha. It now remembers the gate exit and returns 'fail' when the gate ran non-zero. A thrown gate run with unknown result keeps 'error' (pinned by an existing test in nightly-e2e-cli.test.ts). Test: `tests/repo/nightly-precheck-error-not-pass.test.ts`.
