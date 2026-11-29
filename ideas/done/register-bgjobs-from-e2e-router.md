---
status: done
added: 2026-11-29
sim: no
size: S
---

# Register background e2e jobs for the stop hook

The stop hook (stop-agent-pool.sh) now counts a worktree with a fresh pool:check claim and a live `<git common dir>/tte-locks/bgjobs/<name>.json` (`{"worktree": "<abs path>", "pid": <n>}`) as a running builder. Nothing writes those files yet. Have tools/ci/e2e-route.ts (or browser-slot.ts) write the file at start (worktree = cwd, pid = own pid) and remove it on exit, with a test. Without this the hook change is inert.
