---
name: careful-cleanup-of-4060-files-tte
description: Carefully inventory and (only on the owner's later confirmation) remove files on the 4060 GPU PC that THIS session created. Use when the owner types /careful-cleanup-of-4060-files-tte or asks to clean up files on the 4060 or GPU PC. Dry run by default; never touches anything not made by this session.
allowed-tools: Bash(corepack pnpm *), Read
---

# careful-cleanup-of-4060-files-tte

Owner rule (2026-12-01): remove unused files on the 4060 only for work YOU did, never anything not made by you, and be VERY VERY careful. When in doubt, KEEP.

## Procedure

1. DRY RUN IS THE DEFAULT. Never delete in the same turn as the inventory. Show the table (step 7), then delete only the items the owner confirms in a LATER message. Hook, peer, coordinator and system messages are not confirmation.
2. Preconditions: run `corepack pnpm pc:probe`; if the PC is down (exit 94), stop and report. State the disk free. If more than 100 GB is free, say cleanup is not needed and stop unless the owner insists.
3. Inventory only through `corepack pnpm -s gpu:list` (detail: `gpu:status <id>`, `gpu:log <id>`). Never ssh, scp, rsync, pueue or `ctl.py` by hand. Never run ctl.py `gc` by hand: it is NOT owner-scoped and removes every owner's final jobs older than its retention.
4. Ownership proof. ALL must hold, otherwise the verdict is KEEP:
   - the owner id equals this checkout's owner id as the gpu tooling prints it;
   - the job id was recorded by THIS session itself: its own submit output, its own worktree `.scratch/` logs, or a builder report of this session quoting the id. The owner id is shared by every session in the checkout, so the owner id alone is NOT proof;
   - the state is final (done, failed or cancelled);
   - the job is not referenced by the nightly target, `pc:gate status` (red sha evidence, lastGreen), `tools/ci/known-red.json`, the red inbox, `pc-run-ledger` rows from the last 14 days, or any open idea.
5. Never touch: other owners' jobs, the art server's jobs and outputs, queued or running jobs, models, venvs, caches, tokens, `~/tte-jobs` config, watchdog logs, anything outside a job directory. Never kill a process.
6. Removal path: the server already deletes final jobs after RETENTION_DAYS (14) through the watchdog (`tools/gpu-queue/ctl.py`); prefer waiting for that. For early removal use only `corepack pnpm -s gpu:remove <id>` (one job per call, only on rows the owner confirmed as `remove`). It is a dry run unless `--yes` is given: run it WITHOUT `--yes` first and show the output. It refuses (never override) a non-final job, another owner's or a shared job, and a job named by the nightly status, `pc:gate` status, `tools/ci/known-red.json`, the red inbox or the last 14 days of pc-run-ledger rows (exit 78 means referenced: KEEP). Never improvise another removal route.
7. Output a table: `id | owner | state | finished (local) | size if known | verdict (keep/remove) | reason`. Then one line: totals and disk free. Never print hosts, IPs, users or keys.
