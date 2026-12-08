---
status: done
added: 2026-11-30
Sim: no
---

# coord:show queue-ready section

`pnpm coord:show` lists branches ready for `mq-add`: `worktree-agent-*`, ahead of main, clean worktree, not in `~/claudetmp/mq.queue`, slug `(<slug>)` not yet merged on main, with a gate column (green/stale/unknown) from `.scratch/gate-result.json` `{exit, sha}`. Read-only. Built in `tools/ci/coord-queue-ready.ts`.
