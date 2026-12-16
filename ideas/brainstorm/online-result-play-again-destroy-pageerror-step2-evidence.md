---
status: idea
added: 2026-12-16
sim: no
priority: high
---

# Play again destroy page error: step 2 evidence (timeouts)

Goal: get the `destroy` stack for the page error in [online-result-play-again-destroy-pageerror](online-result-play-again-destroy-pageerror.md).
Files: tests/e2e/online-result.spec.ts (test "Play again starts a second agreed match"), tests/e2e/parity/helpers.ts (collectErrors).
Evidence: a 20x run timed out 13/13 (about 2.1 min each) on the PC at sha 7b557f5 under load 22; no destroy stack was printed. Another worktree (agent-af4b87c9d4f1e48c0) runs the same spec.
Next: rerun with `--repeat-each 3` when the PC is quiet; decide whether the timeouts are load or a regression since the match-end timers fix 144e27d9b (rerun the same spec on main in the same router job).
Test: `corepack pnpm e2e -- tests/e2e/online-result.spec.ts -g "Play again starts" --repeat-each 3`.
Acceptance: 3 of 3 pass or a stack is recorded in the parent idea; the load-vs-regression verdict is written down.
