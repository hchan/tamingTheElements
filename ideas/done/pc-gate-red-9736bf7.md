---
status: done
added: 2026-11-30
---

# PC gate red on 9736bf7 (unit stage)

Three failing files: tests/repo/ideas-links.test.ts, tests/repo/ideas-queue.test.ts (status vs folder), tests/repo/pc-remote.test.ts:173 (foreground output.log lost 'line 1').

## Recheck 2026-11-30 on main 70dd5d6ae

- tests/repo/ideas-queue.test.ts: passes.
- tests/repo/pc-remote.test.ts (incl. :173): passes.
- tests/repo/ideas-links.test.ts:47 still fails, new cause: `ideas/brainstorm/followups-1130f.md -> links-test-dir-and-root-paths.md` (repoint to ../done/links-test-dir-and-root-paths.md, or run pnpm idea:move). Kept open for this.
