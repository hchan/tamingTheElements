---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# PC short lane starves behind long holders (design note)

Today three builders (stage-hazards-spec-verify, damage-numbers-setting-e2e, axe-moderate-ratchet) cancelled PC short jobs after 20+ min queued behind long holders; their runs are still owed.
Idea: the router reports queue position and ETA, and a builder that gives up files an owed-run idea automatically (see [e2e-owed-runs-collector-1216](../done/e2e-owed-runs-collector-1216.md)); or the short lane gets priority over idle holders.
Hot spots (tools/ci/e2e-route-remote.ts): `QueueBusy` class (line 285), `maxWaitSec` option (293), the gate (line 353: `if (o.maxWaitSec !== undefined && q.ahead) await waitTurn(...)`); `waitTurn` cancels only our own job and throws `QueueBusy` past `maxWaitSec`. tools/ci/e2e-route.ts: `routeQueued` (line 189) turns QueueBusy into 'busy'; the short lane passes `limits.pcBusyWaitSec` only when a Mac fallback is allowed (line 253), otherwise it waits unbounded.
Test: a tools/ci unit test of waitTurn with a fake `ahead` showing the position/ETA line.
Acceptance: design note decided (ETA line vs priority); a follow-up build idea is filed if it needs code.

## Status 2026-12-16

Built: `e2e owed:` line on abandoned wait or cancel, plus a queue position line per poll (tools/ci/e2e-route-remote.ts). Open: ETA (no duration data from the queue client) and short-lane priority over idle holders; the unbounded short wait (no Mac fallback) still never gives up.

## Design decision 2026-12-16

1. ETA: not built. The queue client has no job-duration data, so an ETA would be a guess; the position line per poll stays.
2. Priority: not built. Letting the short lane jump idle holders needs server-side queue changes (tools/gpu-queue) and risks starving the full lane.
3. Built: the short lane without a Mac fallback now waits at most `TTE_E2E_SHORT_BUSY_WAIT_SEC` (default 1200 s), cancels only its own job, prints `e2e busy, owed:` plus the `e2e owed:` line and exits 95. Never the Mac.
4. Test: tests/repo/e2e-route-queue.test.ts (fake `ahead`; fails on main).
5. Open follow-up only if 20 min proves too short or too long in practice: tune the default, or add server-side short-lane priority.
- Triage 2026-12-16 (brainstorm-stale-triage-1216): partly built (6f9fb20f3, on main); ETA and short-lane priority are design decisions that still need a call, so the idea stays open.

## ETA line 2026-12-17

Built: the queue line now carries position and an ETA labelled estimate (flat 300 s per job, tools/ci/e2e-queue-eta.ts, tests/repo/e2e-queue-eta.test.ts). No duration data exists, so it stays an estimate.

The wait limit later moved under [pc-queue-reaper-cancels-waiters](../done/pc-queue-reaper-cancels-waiters.md).

## Outcome

Done 2026-12-20. Built: position line per poll and the `e2e owed:` line (6f9fb20f3), the bounded short-lane wait (`TTE_E2E_SHORT_BUSY_WAIT_SEC`, default 1200 s, exit 95, never the Mac) and the ETA estimate (tools/ci/e2e-queue-eta.ts). Short-lane priority over idle holders is not built, only if 20 min proves too short. Test: tests/repo/e2e-route-queue.test.ts ("short lane, PC only, still queued past the bound: exit 95 ..."), plus tests/repo/e2e-route-queue-short.test.ts and tests/repo/e2e-queue-eta.test.ts.
