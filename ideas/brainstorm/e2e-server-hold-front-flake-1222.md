---
status: idea
added: 2026-12-22
priority: high
class: bug
---
# e2e-server test H times out waiting for the hold front

The 05:00 push slot's gate:commit (2026-12-22) failed `tests/repo/e2e-server.test.ts > H: with TTE_E2E_HOLD_FRONT a request during the preview restart waits and succeeds` with `timed out waiting for: port answers via the front` (waitFor 60 s, line 136). It passes 10/10 on an idle Mac, and no known-red or idea records it. Find why the hold front may never answer (port choice or collision, a front that starts after the preview, a load-dependent race in tools/ci/e2e-server*) and fix the cause, not the timeout. A test must fail without the fix (e.g. reproduce the race deterministically).
