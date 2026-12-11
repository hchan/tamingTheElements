---
status: done
added: 2026-12-11
priority: high
sim: no
---

# Nightly e2e submit failed on a fresh target and the log says only "submit failed"

Measured 2026-12-11 (coordinator): the 23:00 submit on the night of 2026-12-10 (06:00 UTC run) picked target 401ebbf ("last-green: newest PC-gate green, fresh (0 behind)") and logged only `nightly: not-run (submit failed)`. The earlier nights submitted fine (raw-20261210-060009-full-dc5ff5 for c83d951). No retry ran (`precheck retry: no failed precheck recorded, skip`; the retry jobs only handle a failed precheck, not a failed submit). nightly:status: `not-run (submit failed) for 401ebbf`, blocker `nightly not-run: submit failed`. So that night had no e2e run at all, independent of the stale-target push bug (fixed in ea6f9afd9).

Cause: unknown, because the reason is not logged (no stderr or exit code of the submit call in `dev.tte.nightly-e2e-submit.log` or `tte-gate/nightly.log`).

Proposal (S, tools/ci): (1) log the submit error text (redacted) and exit code with the not-run line; (2) let the 00:15 and 01:15 retry jobs also retry a failed submit once when the PC probe is up; (3) test: a failing submit dep records the reason and the retry submits. Check the PC-gate/pc:probe history around 23:00 MST on 2026-12-10 for the cause.

Result (2026-12-11): the not-run reason now carries the router exit code plus redacted tail (the tail was already kept); submit-retry (00:15/01:15) resubmits a failed submit once when the PC probe is up (isSubmitFailed in tools/ci/nightly-resubmit.ts); test tests/repo/nightly-submit-failed-retry.test.ts. Cause of the 12-10 failure still unknown (reason was not logged then).
