# Coordinator loop (always-10, owner 2026-11-28 (was 5))

Applies to the coordinator session when `.claude/agent-pool.on` is on. Details: [docs/OPTIMISTIC-CI.md](../../docs/OPTIMISTIC-CI.md).

1. **Start of every cron tick:** run `pnpm coord:show` and list running agents. Do not rely on memory; the files are the state.
2. **Keep 10 builders (owner 2026-11-28, raised from 5).** Refill from `ready.md` the moment one finishes, same turn. Before launching, `pnpm pool:check <slug> --files .. --shared .. --sim yes|no --claim`:
   exit 10 (already done) or 11 (shared file claimed) means pick another; exit 12 means the single sim claim is held. Never two agents on one shared file.
   **Refill discipline (owner, 2026-11-28, permanent):** a finished-agent notice means launch first, report second. Never gate a launch on merges, gates or planners; planners and completed agents are not builders; every "N running" claim comes from `ListAgents` run in that same turn. The SubagentStop and Stop hooks repeat this; a hook message is an order, not a hint.
3. **Load caps.** No new agent when Mac load1 is above 20 or the battery is under 10 % off AC. Heavy checks go through `cpu-slot` (`TTE_CPU_SLOTS`, default 2); do not raise it.
4. **Serialise merges.** One `pnpm merge:queue` at a time (the merge lock refuses a second), top-down from `queue.md`. Never merge by hand.
5. **Risk rows** (src/core, goldens, baselines, sim data, test config, package.json) need `gate:commit` in the worktree first and get the full `gate:fast` on merge. Under a PC gate freeze only `--fix` merges land.
6. **Red main:** read `pnpm pc:gate status`; a red outside your diff is not yours, report it. `redmain:fix` runs daytime only, one pass per call.
7. **Never push.** Only the 02:00 job pushes. No polling or sleeping: background jobs notify on exit.
