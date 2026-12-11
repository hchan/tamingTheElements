---
status: done
priority: low
added: 2026-12-08
---

# e2e hold-front: PC verify

Result: GREEN (2026-12-10). `pnpm e2e:smoke` through the router, default hold front (no opt-out): 12 passed, 0 failed.

- e2e ran on: PC (queue job raw-20261210-142716-short-5c52c7, short lane, sha 4727a70 = snapshot of HEAD 032712d) -> exit 0
- The hold front (tools/ci/e2e-hold-front.ts) is a TCP front on the Playwright port that holds connections while the vite preview is down or restarting, so a test in a restart window waits instead of getting ERR_CONNECTION_REFUSED.
- The smoke run exercised it as the front: e2e-server log shows `hold front on port 7970 -> preview on internal port 36795`. No preview restart happened in the run, so the hold path itself was not stressed.
- No `TTE_E2E_HOLD_FRONT=0` rerun needed (first run green).
