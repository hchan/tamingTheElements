---
status: done
added: 2026-11-29
---

# Dom reds on main (2026-11-29)

Goal: builders reported `vitest --project dom` failures on main: training.dom.test.ts (button count 5 vs 4) and arcade-versus.dom.test.ts ("stringifies a non-Error failure").

Cause: stale builder worktrees on older bases. Main already carries the fixes: ed519f8b7 (training dom tests for the Input display row) and a1c7456d0 (arcade-versus sync clock throw, dom tests reject network).

Result: on main c2a8e5141 the dom project is green (95 files, 729 tests); the two files pass alone (22 tests). No code change needed.
