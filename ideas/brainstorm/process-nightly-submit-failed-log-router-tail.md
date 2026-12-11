---
status: idea
added: 2026-12-11
sim: no
priority: high
---

# Nightly e2e submit failure drops the router output, so the cause is unreadable

Measured: the full e2e for 401ebbf on the night of 2026-12-10/11 was recorded `not-run (submit failed)` (`~/Library/Logs/dev.tte.nightly-e2e-submit.log` lines 42-43). `tools/ci/nightly-e2e.ts` (about line 175) returns `fail(sha, code, 'submit failed')` when the router exits non-zero but printed a job id, and discards the router's stdout and stderr. The night's push then fell back to a stale sha (see [process-nightly-stale-push-target](../done/process-nightly-stale-push-target.md)).

## Proposal

S: on a failed submit, keep the last 20 lines of router output (passed through `redact()`, no host, IP or user) in the not-run record and the submit log, plus a test that fails without it. Files: `tools/ci/nightly-e2e.ts`, its test. No sim files; no e2e run needed.
