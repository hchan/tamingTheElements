---
status: done
priority: medium
added: 2026-12-08
---

# e2e connection-holding front: remaining slices

Follow-up to [e2e-connection-holding-front](../done/e2e-connection-holding-front.md).

- MOVED slice (now [e2e-hold-front-default-on](../brainstorm/e2e-hold-front-default-on.md)): make `TTE_E2E_HOLD_FRONT` the default in `tools/ci/e2e-server.ts` and verify on a PC e2e run (needs a browser run and the reopen trigger: `preview EXITED` lines recurring in nightly logs).
  blocked-by: PC e2e run
- DONE slice: the stale "Not wired into e2e-server.ts yet" header comment in `tools/ci/e2e-hold-front.ts` now says it is wired opt-in through `TTE_E2E_HOLD_FRONT=1`.
