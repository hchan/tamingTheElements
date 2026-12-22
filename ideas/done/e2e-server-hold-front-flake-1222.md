---
status: done
added: 2026-12-22
priority: high
class: bug
---
# e2e-server test H times out waiting for the hold front

The 05:00 push slot's gate:commit (2026-12-22) failed `tests/repo/e2e-server.test.ts > H: with TTE_E2E_HOLD_FRONT a request during the preview restart waits and succeeds` with `timed out waiting for: port answers via the front` (waitFor 60 s, line 136). It passes 10/10 on an idle Mac, and no known-red or idea records it. Find why the hold front may never answer (port choice or collision, a front that starts after the preview, a load-dependent race in tools/ci/e2e-server*) and fix the cause, not the timeout. A test must fail without the fix (e.g. reproduce the race deterministically).

## Outcome

Root cause: the internal preview port is picked free then released; if another process (or a self-connected retry socket of the front) takes it before vite binds, `--strictPort` fails with port in use and the restarts retried the same port until the supervisor gave up, so the front never answered. Fix: on a port-in-use exit the supervisor picks a new internal port and retargets the front (`setUpstream`). Test: `tests/repo/e2e-server.test.ts` H2 (fails on old code, fake-vite `busy-port` mode).
