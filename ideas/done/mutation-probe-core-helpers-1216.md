---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of close-failure, bench-heal-notice, daily-pick and linger

19 one-line mutations applied by hand (perl), only the sibling test run, then reverted by `git checkout -- <file>`. 4 survivors got a case in src/game/net/core-helpers-mutation-probes.test.ts that goes red with the mutation. No real bugs found; bench-heal-notice had no survivors.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| close-failure | reconnectDelayMs exponent cap 16 to 17 | streak 18 and 40 equal 2000 * 2^16 |
| close-failure | ABNORMAL_BASE_MS 2000 to 2001 | exact 2000 and 4000 |
| daily-pick | stage mask `& 3` to `& 1` | stage equals STAGE_CHOICES[(seed >>> 24) & 3] for 28 dates |
| linger | `session.update(0)` to `update(1)` | update args are exactly [0] |
