---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of pure tools/ci helpers

One mutation per row applied by hand, then only the module's own test files run (tests/repo pool-queue-depth, ahead-200-push-trigger, slo-check, mq-wait-consts, merge-queue-status, mq-add, process-scenarios, mq-rc-table, mq-add-rc-collision, ci-duplicate-exit-codes), then reverted by `git checkout`. "Before" is the result with the existing tests; rows that were green got a case in tests/repo/ci-pure-mutation-probes.test.ts and went red with the mutation (green without it).

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| pool-queue-depth | `slots <= 0` to `< 0` (poolTarget) | red | |
| pool-queue-depth | `n < 1` to `n < 0` (parseTarget: zero invalid) | green | env/file "0" falls through |
| pool-queue-depth | swap env and file precedence | red | |
| pool-queue-depth | launchCap drop `depth < 0` | red | |
| pool-queue-depth | atCap `>=` to `>` | red | |
| pool-queue-depth | queueDepth ENOENT to other code | red | |
| pool-queue-depth | parseWant regex `^\d+$` to `\d+` | green | `5x`, `-1` give null |
| slo-ahead | warn `<` to `<=` | red | |
| slo-ahead | breach `>=` to `>` | red | |
| slo-ahead | swap breach/warn level | red | |
| slo-ahead | aheadBreachIn drop ESCALATE | green | ESCALATE line counts |
| mq-wait-pure | findResult `===` to `!==` | red | |
| mq-wait-pure | rcMeaning default 'not merged' to 'merged' | green | rc 999 |
| mq-wait-pure | waitForResult deadline `>=` to `> deadline` | not run first (a `+1e9` variant stayed green: the timeout path is untested for slack) | exact-deadline sleeps count |
| mq-wait-pure | waitForResult start offset to 0 | red | |
| mq-wait-pure | latestResult keep first instead of last | red | |
| mq-wait-pure | statusReport queue match `===` to `includes` | green | `feature-x` vs `feature` |
| mq-wait-pure | statusReport queued beats result | red | |
| mq-wait-pure | result regex drop `\s*$` | green | trailing junk is no result |
| mq-rc | EXIT_NEW_RED code 7 to 17 | red | |
| mq-rc | meaning text 'behind main' to 'behind' | green | none (wording only, no behaviour) |

Not probed (scope cap): slo-logic.ts beyond what slo-ahead feeds it, coord-tick pure parts, wait-until.sh test.
