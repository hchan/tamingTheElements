---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# Idea sweeps skip slugs already done or in progress

Tools that sweep ideas (idea-relink, stale sweep) should skip slugs already in `ideas/done` or `ideas/in-progress`, and require the Progress section to have no "Still open" before moving a file. The 2026-11-29 sweep conflicted on 35 files because it ignored both.

## Progress
- ideas-stale.ts and idea-audit.ts --apply skip slugs already in ideas/done and refuse files whose Progress section says "Still open" (moveBlocker; tests in tests/repo/ideas-stale.test.ts). idea-relink only rewrites links, it moves nothing.
