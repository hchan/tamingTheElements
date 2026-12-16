---
status: done
priority: low
added: 2026-12-08
---

# e2e hold-front: make it the default

Split from [e2e-connection-holding-front-remaining](e2e-connection-holding-front-remaining.md).

- DONE slice: default-on landed in b1ddfcc9b (`holdFrontOn` in tools/ci/e2e-server.ts, opt out with TTE_E2E_HOLD_FRONT=0). Reopen trigger unchanged: `preview EXITED` lines recurring in nightly logs.
  blocked-by: PC e2e run

## Triage 2026-12-10 (ideas-triage-close-15)

Still open: tools/ci/e2e-server.ts line 191 still gates the front on `TTE_E2E_HOLD_FRONT === '1'` (opt-in); the default was not flipped and no PC e2e run is recorded.

## 2026-12-10 (e2e-hold-front-default-on-helper)

Default flipped in tools/ci/e2e-server.ts (`holdFrontOn(env)`, opt out `TTE_E2E_HOLD_FRONT=0`). Remaining: verified GREEN on 2026-12-10 (PC smoke 12 passed, hold front log line seen; ideas/done/e2e-hold-front-pc-verify.md); nothing left unless `preview EXITED` lines recur.

## Evidence

- tools/ci/e2e-server.ts:28 `holdFrontOn(env)` (on unless `TTE_E2E_HOLD_FRONT=0`), used at :196.
- tests/repo/e2e-server.test.ts:234 "is on when unset or 1 and off only for 0".
- PC verify green: [e2e-hold-front-pc-verify](e2e-hold-front-pc-verify.md).
