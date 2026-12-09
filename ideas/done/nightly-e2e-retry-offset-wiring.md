---
status: done
added: 2026-12-01
sim: no | size: small | blocked-by: none
---

# Pass localOffsetMin from submitRetry to decidePrecheckRetry

`submitRetry` in `tools/ci/nightly-e2e.ts:151` does not pass `localOffsetMin` to `decidePrecheckRetry`.
Evidence: tz slice 6 (branch worktree-agent-a6b148fa5a81c2c2a) added the parameter; the caller was not wired.
Effect: the 02:00 retry stop hour stays at offset 0 in production.
Fix: pass the local offset in minutes from `submitRetry`; test that a non-zero offset moves the stop hour.

Done by 5242387 (Deps.localOffsetMin passed to decidePrecheckRetry, tools/ci/nightly-e2e.ts:161).
