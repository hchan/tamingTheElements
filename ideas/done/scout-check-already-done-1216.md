---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# scout:check flags briefs already done on main (scout-check-already-done-1216)

`alreadyDoneProblems` in tools/ci/scout-brief-check.ts prints `STALE <slug>` (exit 1) for a brief whose slug has an
ideas/done or ideas/in-progress file, or appears in a main commit subject (last 3000) or merge subject, unless the
block says `dropped`. Test: tests/repo/scout-check-already-done.test.ts.
