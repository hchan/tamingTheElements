---
paths:
  - "tools/gpu-queue/**"
  - "tools/assets/roster24-art/**"
---
# GPU PC (4060) rules

- All GPU and heavy-CPU work for the PC goes through the shared job server: `pnpm gpu:submit <queue.json> [--with <path>]`, then `gpu:status`, `gpu:list`, `gpu:log`, `gpu:wait`, `gpu:fetch <id> <dir>`, `gpu:cancel <id>`. One-time per machine: `pnpm gpu:setup`.
- Never ssh, scp or rsync to the PC by hand, never run `gpu-queue.py` (except `--dry-run`) or `run-queue.sh` there, never call pueue. `pre-tool-pc-guard.sh` blocks these (exit 2; owner decision 2026-11-19; it is a nudge, not a security boundary); warn-only mode is `TTE_PC_GUARD=warn` set in the Claude Code launch environment, and `TTE_PC_RAW=1` bypasses it and is the coordinator's.
- Ordering is first come, first served, except that a retry of a recorded red (router with only known-red/owed specs, the first pc:gate resubmit after a red (later ones while main stays red queue normally), or `TTE_PC_PRIORITY=high`, which is reserved for the fix loops) is queued ahead of routine jobs in its lane (`submit-raw --priority high`; behind running jobs and behind jobs queued 30 min or more; needs `pnpm gpu:setup` for the `raw-priority` cap). `--now`, `cancel --force`, pause, resume and reorder need the admin token (`TTE_JOBS_ADMIN_TOKEN`), which only the coordinator session holds. Ask the coordinator; do not hunt for the token.
- Art jobs that are bulk run in the 23:00-07:00 window; outside it they are delayed to 23:00. The server refuses new jobs under 10 GB free disk (exit 97) and retains results 14 days. The cpu lanes (cpu-short, cpu-unit, cpu-full) start nothing while the PC's free RAM is under 4096 MB (`TTE_JOBS_RAM_FLOOR_MB`); a held job stays queued and `status` shows `held: free RAM X MB < floor 4096 MB`.
- Exit codes: 0 ok, 1 job failed with a real exit code, 2 usage, 6 invalid queue, 77 not yours or admin needed, 93 lost (also a job that died without writing a numeric result), 94 PC unreachable, 97 not set up, disk low or version mismatch. Report 93, 94 and 97 instead of working around them.
- Full e2e goes through the queue by default (cpu-full lane; opt out with `TTE_E2E_VIA_QUEUE=0` for the direct lock path); short runs stay on the router.
- Never put the host, IP, user, key or any token in the repo or in output.
- `pnpm pc:gate` (opt-in `.claude/pc-gate.on`) submits `gate:commit` on local main to the `cpu-short` lane hourly, only if main changed, through this job server; quiet 22:30-07:00, no Mac fallback, it cancels only its own job id. Exits 93, 94 and 97 count as not-run, never as red. Cadence: [docs/OPTIMISTIC-CI.md#cadence](../../docs/OPTIMISTIC-CI.md#cadence).
- Probe states (`pnpm pc:probe`, `tools/ci/pc-probe.ts`): `down` (exit 94) only for a measured refusal, timeout or unreachable; ssh failures that are only connection closed, reset or banner drops on all 3 tries (0, 3, 8 s) are `busy` with why `ssh-throttled` (exit 0; sshd is limiting connections, do not treat it as down and do not retry in a loop). A cached `down` and the `pc-flag` unreachable flag (`FLAG_TTL_SEC`) both last 15 s; a newer non-down probe beats the flag in `gate-pc-down.ts`.
