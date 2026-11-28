---
status: in-progress
added: 2026-11-18
---

# A connection-holding front for the e2e preview port

A tiny TCP front on the e2e port that holds incoming connections while the preview restarts, so a test inside the restart window waits instead of failing. Only worth building if the supervisor log keeps showing restarts after the health work in [e2e-webserver-health](../done/e2e-webserver-health.md).

## Progress (2026-11-27)
- Done: `tools/ci/e2e-hold-front.ts` (`startHoldFront`: TCP front that retries the upstream and holds client bytes up to `holdMs`), tested by `tests/repo/e2e-hold-front.test.ts` against a real local upstream.
- Left: wire it into `tools/ci/e2e-server.ts` (front on the public e2e port, vite preview on an internal port from `e2e-port.ts`, Playwright baseURL unchanged), only if the supervisor log still shows restarts. Not wired now because other branches edit e2e-server.ts.
