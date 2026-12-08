---
status: done
sim: no
size: S
added: 2026-12-08
priority: medium
---

# pool:check --next prints a blocker word per candidate

For each candidate print frozen / sim-held / e2e / art / owner-decision / done-on-unmerged-branch, so the coordinator stops re-vetting the same candidates each tick. Distinguish 'done on main' from 'done on an unmerged branch' (exit 10 today means either). Frozen file pool-check*.
