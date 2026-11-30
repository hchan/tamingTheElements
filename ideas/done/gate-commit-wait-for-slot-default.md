---
status: done
added: 2026-11-30
---

# gate:commit waits for a CPU slot by default in builder worktrees

Builders kept reporting "NOT a full gate:commit: cpu-fallback ran only 3 targeted test files" because cpu-slot falls back at once when load1 is over the cap. TTE_CPU_LOAD_WAIT=1 waits and the full gate runs (210-400 s). Make waiting the default for gate:commit under .claude/worktrees, opt-out TTE_CPU_LOAD_WAIT=0, nightly and merge queue unchanged.
