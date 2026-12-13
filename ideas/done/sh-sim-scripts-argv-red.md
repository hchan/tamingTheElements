---
status: done
added: 2026-12-13
priority: medium
---

# sh-sim-scripts-argv test red on main

`tests/repo/sh-sim-scripts-argv.test.ts` failed 6 of 11 on main but passed twice alone in a fresh worktree (not a load flake). Cause: the ai-measure.sh
bad-args cases asserted `existsSync(join(repoRoot, 'out'))` is false, but the script resolves a relative out dir against its cwd (the test's `work` dir),
so the check looked in the wrong place and failed whenever the main checkout held a stray gitignored `out/` (one from 2026-11-24 holds fun-gates.json).
Fix: assert on `join(work, 'out')`. The scripts did not regress; assertions are not weakened (they now check where the script would create it).
