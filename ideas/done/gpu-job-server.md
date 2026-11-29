---
status: done
added: 2026-11-18
---

# Shared GPU/CPU job server for the 4060 PC

Many sessions share one GPU PC. Today they use raw ssh and a hand-run `gpu-queue.py`, so two sessions can collide and nobody can
see the line. The fix is a small job server in WSL that queues jobs per lane, knows who owns what, and watches temperature and RAM.

Plan: the planner's rev 2 (2026-11-18, kept in the planner worktree `.scratch/gpu-job-server-plan.md`; it is scratch, so the
decisions below are the durable copy).

## Decisions (owner, final)

- Wrap **pueue** (pinned 4.0.5 or later, unix socket only, no port) behind a repo-owned stdlib wrapper `tools/gpu-queue/ctl.py`.
  Lanes: `gpu` 1, `cpu-short` 1, `cpu-full` 1 (parallel limits).
- WSL `instanceIdleTimeout=-1` is already set on the PC (owner). `pc:probe` still reports `young` if that ever regresses.
- Ordering: first come, first served, plus admin reorder. No per-owner fair share yet.
- Ownership by owner id (`<worktree>-<8 hex>`); cancelling another owner's job exits 77.
- Admin powers (force cancel, `--now`, pause/resume, reorder) only for the coordinator session, via a separate admin token.
- Retention 14 days; refuse new jobs under 10 GB free disk (exit 97).
- e2e moves onto the queue only after about a week of GPU-lane use. The cpu lanes are built (`submit-raw`) but e2e is NOT re-routed.
- gpu-queue v2 tests are unittest (worktree `gpu-queue-v2`, uncommitted; not touched here).
- Watchdog: above 83 C kill and pause the gpu group, below 75 C resume; MemAvailable under 4 GB for 30 s pauses the group (running task
  finishes), resume above 6 GB. Bulk art runs 23:00-07:00 only; a bulk job submitted by day is delayed to 23:00.

## Work packages

1. Repo side (this one): `tools/gpu-queue/ctl.py` + `test_ctl.py`, client `tools/gpu-queue/jobs.ts` (`pnpm gpu:*`), rule
   `.claude/rules/gpu-pc.md`, CLAUDE.md pointer, hook `.claude/hooks/pre-tool-pc-guard.sh` BLOCKS by default (owner decided block-by-default 2026-11-19; `TTE_PC_GUARD=warn` in the launch env downgrades it to a warning).
2. PC side install (owner approves the script first): pueue binaries, `~/tte-jobs`, tokens, selftest.
3. Live smoke, one week of GPU-lane use, then hook to block mode and delete `run-queue.sh`.
4. Later: e2e through `cpu-short` / `cpu-full`; a `cpu` group for measure routes.

shipped: WP1 repo side and the hook flip. Files: tools/gpu-queue/ctl.py, tools/gpu-queue/test_ctl.py, tools/gpu-queue/jobs.ts, tools/gpu-queue/client.ts (`pnpm gpu:submit|status|list|cancel|log|fetch|wait|setup`), .claude/rules/gpu-pc.md, .claude/hooks/pre-tool-pc-guard.sh (blocks by default). Consumers: tools/ci/nightly-e2e.ts and tools/ci/nightly-fix-attempt.ts (`TTE_E2E_VIA_QUEUE=1`, cpu-full lane), `pnpm pc:gate` (cpu-short lane), tools/ci/offload-routes.json. Commit 333b14df5. Open remainder (PC install check, one week of use, retire the old queue shell script): ideas/brainstorm/gpu-job-server-cleanup.md.
