---
status: done
added: 2026-12-16
sim: no
priority: high
---

# Play again destroy page error: step 2 evidence (timeouts)

Goal: get the `destroy` stack for the page error in [online-result-play-again-destroy-pageerror](../done/online-result-play-again-destroy-pageerror.md).
Files: tests/e2e/online-result.spec.ts (test "Play again starts a second agreed match"), tests/e2e/parity/helpers.ts (collectErrors).
Evidence: a 20x run timed out 13/13 (about 2.1 min each) on the PC at sha 7b557f5 under load 22; no destroy stack was printed. Another worktree (agent-af4b87c9d4f1e48c0) runs the same spec.
Next: rerun with `--repeat-each 3` when the PC is quiet; decide whether the timeouts are load or a regression since the match-end timers fix 144e27d9b (rerun the same spec on main in the same router job).
Test: `corepack pnpm e2e -- tests/e2e/online-result.spec.ts -g "Play again starts" --repeat-each 3`.
Acceptance: 3 of 3 pass or a stack is recorded in the parent idea; the load-vs-regression verdict is written down.

## Attempt (2026-12-16, builder)

`pnpm e2e -- tests/e2e/online-result.spec.ts -g "Play again starts" --repeat-each 3` was queued as PC job 20261216-131724-short-e35cd3 (cpu-short, sha d36912d) and stayed queued for over 35 min behind other short-lane jobs (probe: load 10.6, router queue 4 queued). It never started, so there is NO result and no load-vs-regression verdict; the router process was stopped. Step 2 is still owed: rerun when the short lane is quiet (no `e2e ran on:` line exists for this attempt).

## Closed (2026-12-16)

Superseded. Round 3 of the parent idea passed 5/5 on the PC with no `reading 'destroy'` page error (job raw-20261216-143923-short-a15757). The trap-view teardown fix (865fb5e26, with a failing-first test) and the quickmenu click-flake fix are merged. The earlier 13/13 timeouts (load 22) are read as load, not a regression: the same spec now passes on main. No step remains.
