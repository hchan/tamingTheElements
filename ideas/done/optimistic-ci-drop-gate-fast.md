---
status: done
added: 2026-11-28
---

# Optimistic CI: drop gate:fast everywhere

Owner decision 2026-11-28: `merge:queue` never runs the full `pnpm gate:fast` after a merge when the optimistic flag is on. Every merge (risky lanes, `--fix`, PC-freeze) gets the cheap check (typecheck, depcruise, eslint of changed files). Reason: gate:fast under Mac load took minutes while holding `.git/merge.lock` and starved 7 branches; the 02:00 `gate:commit` on main is the full check.

What shipped: `postMergeMode` returns optimistic whenever the flag file exists (risk lane kept as info in the reason; flag absent still means full), tests, docs/OPTIMISTIC-CI.md and coordinator-loop rule 5 updated; revert-if-new-red untouched.
