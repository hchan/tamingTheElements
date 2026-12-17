---
title: PC queue reaper cancels router runs that are still waiting
status: brainstorm
priority: high
sim: no
size: S
added: 2026-12-17
---

Evidence (2026-12-17): two `vitest-browser` router runs (jobs raw-20261217-042339-short-66798f and raw-20261217-043930-short-1d48f5)
waited about 15 min in the cpu-short queue, then ended `cancelled`, exit 130, no output.

Finding (confirmed from code):

- `reap_queued` (tools/gpu-queue/ctl.py:634, condition at :651) cancels a queued, keyed, non-detached job when every follower's timestamp is
  older than `FOLLOWER_IDLE_S` (15 min, :51). The follower timestamp starts at submit (:800) and is refreshed only by `cmd_log` (:1165-1171,
  at most every 30 s) and a coalesced re-submit (:842). `cmd_list` (:1144) does not touch it.
- The router's short-lane wait `waitTurn` (tools/ci/e2e-route-remote.ts:349-376, limit `SHORT_BUSY_WAIT_SEC` = 1200 s,
  tools/ci/e2e-route.ts:182) only calls `queueClient.ahead` (tools/gpu-queue/client.ts:319), which is a `list` call. `log` polling
  (`pollLoop`, client.ts:183) starts only after waitTurn returns. So during a wait longer than 15 min no `log` poll happens, the reaper
  cancels the job at about 15 min, `ahead` then returns 0 (not queued), and the follow step sees `cancelled` and exits 130.

Fix (client side, no ctl.py change): `ahead` also sends a best-effort `log <id> --offset 2^40 --owner <owner>` for a queued job when the
server has the `raw-dedupe` cap, which refreshes the follower timestamp. Test: tests/repo/gpu-client-ahead.test.ts ("keeps the follower
alive"), failing before the change.

Not verified live (no PC access in this task); the server-side alternative (list refreshing followers) is still open.
