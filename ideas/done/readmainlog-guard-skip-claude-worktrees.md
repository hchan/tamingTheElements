---
status: done
added: 2026-12-08
sim: no
size: S
---

# no-unchecked-readmainlog guard should skip .claude/worktrees

`tests/repo/no-unchecked-readmainlog.test.ts` scans `.claude/` and so reads stale agent worktrees under `.claude/worktrees/` that still contain the old `readMainLog` (seen 2026-12-08: the repo project fails on the Mac while worktrees a0f18dfe and ae6c76b0 exist; it would pass on the PC and CI, which have none). Exclude `.claude/worktrees/` from the scan, and add a case that a file under `.claude/worktrees/` naming `readMainLog` is ignored while one under `.claude/rules/` still trips it.
