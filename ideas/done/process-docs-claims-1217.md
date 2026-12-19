---
status: done
added: 2026-12-17
priority: medium
Sim: no
---

# Process docs claims check (2026-12-17)

Verified the factual claims in `docs/OPTIMISTIC-CI.md`, `docs/PROCESS-FLOW.md`, `docs/BRANCHING.md` and `docs/CLAUDE-SETUP.md` against `tools/ci`, `tools/gpu-queue`, `.claude` and the workflow. Docs only; pinned by `tests/repo/process-docs-claims.test.ts` (mutation checked: `breach at 200` to `250` fails the ahead test).

## Claims checked (all matched unless listed under Fixes)

- Ahead warn 150 and breach 200 (`slo-ahead.ts`); push-deadline 20 h, 20 min tick, 5400 s timeout; launchd intervals 300 s (pc-gate, detect) and 600 s (redmain); heartbeat 4 h.
- PC gate: 30, 45 and 60 min timers, quiet window 22:30-07:00; redmain window 07:00-22:00; `MAX_SPECS` 20; 6 h last-green age; 48 h push-pick age; important-tier budget 4800 s (`e2e-nightly-set.json`); precheck cap 90 min; lane limit 150 tests.
- merge:queue exits 7 and 21, `MQ_RECENT_MERGES` default 10, 60 s cap; mq-add refusal codes 68-73; mq-runner rc list 4, 5, 7, 8, 10.
- Pool: battery 20 %, disk 20 GB, adaptive slot load1 < 20, job-server reuse 12 h and stale-queued 3 h (`ctl.py`), pool exit table (existing test), nightly:diagnose exits 20/21/22 and hour 5, SLO table (existing test).
- Four nightly stages read pc:gate, three do not (`readsPcGate`).
- Every backticked file path in the four docs exists (runtime-only files under `tte-gate/` excepted); agent, skill and hook inventories in CLAUDE-SETUP match `.claude/`; BRANCHING: ci.yml cron and `git checkout --detach "$SHA"`, `dispatchPages`, `long-gate-verdict.ts`, wp-implementer step 1.

## Fixes

- OPTIMISTIC-CI cadence: "age is the only limit" for the nightly target was stale; a red PC gate lifts the 6 h limit (`nightly-target.ts`). Reworded.
- OPTIMISTIC-CI pool:check table lacked exits 20 (`EXIT_BLOCKED_BY`), 22 (`EXIT_GATE_RUNNING`) and 24 (`EXIT_CLAIM_LOCK_BUSY`); rows added.
- CLAUDE-SETUP: `wp-implementer` "never commits" was stale; it makes one local commit in its worktree (agent file step 6).

## Not changed

`tests/repo/repo-map.test.ts` fails in this worktree on `.scratch/` (directory absent here); environmental, unrelated.
