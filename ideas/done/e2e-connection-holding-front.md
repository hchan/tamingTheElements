---
status: done
added: 2026-11-18
sim: no (tools/ci e2e) | size: small | blocked-by: supervisor log still showing restarts
priority: medium
---

# A connection-holding front for the e2e preview port

A tiny TCP front on the e2e port that holds incoming connections while the preview restarts, so a test inside the restart window waits instead of failing. Only worth building if the supervisor log keeps showing restarts after the health work in [e2e-webserver-health](../done/e2e-webserver-health.md).

## Blocked (2026-11-27, wt-idea-h7): trigger not met, not built
- The idea is only worth building if the supervisor log keeps showing restarts. Measured: 162 `e2e-server*.log` files under `.scratch/` and `.claude/worktrees/` hold exactly one `preview EXITED` line in total (in `.scratch/e2e-server.log`), and the main checkout's log has 0 restarts. No "gave up" lines in the sampled logs (measurement).
- Verifying the fix would need e2e runs on the PC, which this build did not run.
- Next: reopen only if a later nightly run shows `preview EXITED` or restart lines again in the collected logs.

## Plan (2026-11-28, wt-e2e-conn): scoped, not built
- Scope: small (about 3 files: a new `tools/ci/e2e-conn-front.ts` TCP proxy, a hook in `tools/ci/e2e-server.ts`, one repo test). No src/core, golden or art impact. Build is feasible.
- Not built because the trigger is still unmet (re-measured 2026-11-28): one `preview EXITED` line in total across all `e2e-server*.log` under `.scratch/` and `.claude/worktrees/`, zero "gave up" lines (measurement).
- If reopened: front listens on the public e2e port, forwards to an internal preview port, and while the supervisor is restarting it pauses accepted sockets (up to a cap, e.g. 20 s) and then pipes them to the new preview. Test: a unit test that starts the front with no upstream, connects, starts upstream 300 ms later, and expects the request to succeed (fails without the front).
- Reopen trigger: `preview EXITED` or restart lines recurring in nightly-collected logs.

## Progress (2026-11-27)
- Done: `tools/ci/e2e-hold-front.ts` (`startHoldFront`: TCP front that retries the upstream and holds client bytes up to `holdMs`), tested by `tests/repo/e2e-hold-front.test.ts` against a real local upstream.
- Left: wire it into `tools/ci/e2e-server.ts` (front on the public e2e port, vite preview on an internal port from `e2e-port.ts`, Playwright baseURL unchanged), only if the supervisor log still shows restarts. Not wired now because other branches edit e2e-server.ts.

Progress 2026-11-28: moved back to brainstorm; nothing built, no branch or recent commit, only worth building if supervisor restarts persist (the hold-front tool exists but is not wired).

Progress (2026-11-28, ideas hygiene): df79fb47c merged only the hold-front tool (e2e-hold-front.ts, not wired into e2e-server.ts). Remains: wiring, only if the reopen trigger recurs.

## Progress (2026-11-29, e2e-connection-holding-front)
- Wired the front into `tools/ci/e2e-server.ts` behind opt-in `TTE_E2E_HOLD_FRONT=1` (preview on an internal free port, front on the public port). Test H in `tests/repo/e2e-server.test.ts` fails with the flag off. Default stays unchanged; making it default (and verifying on a PC e2e run) waits for the reopen trigger, so the idea stays in brainstorm.

## Progress (2026-12-08, e2e-connection-holding-front)
- DONE slice: test that a held client which disconnects is released (held() back to 0, no later upstream connection); fails when the close-handler release is removed. `tests/repo/e2e-hold-front.test.ts` only.
- OPEN slice: make `TTE_E2E_HOLD_FRONT` the default in `tools/ci/e2e-server.ts` and verify on a PC e2e run (needs a browser run and the trigger).
- OPEN slice: update the stale "Not wired into e2e-server.ts yet" header comment in `tools/ci/e2e-hold-front.ts`.

