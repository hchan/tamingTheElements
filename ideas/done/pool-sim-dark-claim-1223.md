---
status: done
added: 2026-12-23
priority: medium
class: chore
sim: no
---

# pool:check --sim dark claim (pool-sim-dark-claim-1223)

The single sim slot stayed held by a finished sim builder waiting in a frozen merge queue, refusing a flag-off ("dark") sim slice with exit 12 although it cannot conflict on goldens.

## Files

tools/ci/pool-check.ts, tools/ci/pool-lock-verdict.ts, tools/ci/pool-claim-store.ts, tools/ci/pool-check-next.ts, tools/ci/mq-add-guard.ts, tools/ci/mq-add-sim-dark.ts, tools/ci/mq-rc.ts, .claude/rules/coordinator-loop.md, tests/repo

## Plan

`--sim dark` records a `sim-dark:<slug>` claim key and takes no sim slot (11 and 23 still hold). The mq-add guard refuses (rc 81) a sim-dark branch touching tests/fixtures/replays/**, tests/fixtures/balance/** or the SIM_VERSION line.

## Outcome

`pool:check --sim dark` takes no sim slot (records `sim-dark:<slug>`); mq-add refuses a sim-dark branch touching goldens, balance baselines or SIM_VERSION with rc 81. Tests: tests/repo/pool-sim-dark-claim.test.ts, tests/repo/mq-add-rc-collision.test.ts.
