---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: bug
---

# Nightly retries never recovered a stale-target skip

Cause (night of 2026-12-22): the 23:00 nightly skipped as "stale target 81dfd54 81 behind main" (the window fallback bug, fixed in [nightly-window-fallback-important-tier-1222](nightly-window-fallback-important-tier-1222.md)). The 00:15 and 01:15 `submit-retry` jobs only retry a lost job, a failed submit or a failed precheck, so a stale-target skip was never retried and the night ran no e2e. Second gap: even if retried, the in-window `resume` branch of `submit` reused the stale green (resume skips the staleness check), testing an old, already pushed sha.

Fix: `decidePrecheckRetry` (tools/ci/nightly-precheck-retry.ts) also retries a `stale target` not-run once main moved; `submit` (tools/ci/nightly-e2e.ts) no longer resumes on the green after a stale-target not-run, so the window fallback picks the tip.

## Outcome

Tests that fail on the old main: `tests/repo/nightly-precheck-retry.test.ts` ("retries a stale-target skip once main moved") and `tests/repo/nightly-submit-stale-target-guard.test.ts` ("a retry after a stale-target skip uses the tip"). Live check: the 01:15 submit-retry on 2026-12-23.
