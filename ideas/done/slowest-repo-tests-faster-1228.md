---
status: done
added: 2026-12-28
priority: medium
size: medium
sim: no
---
# The slowest tests run faster without checking less

## Goal

The merge queue runs the tests/repo project after each merge with a 900 s limit and hit it twice on 2026-12-28. Make the
slowest test files much faster, with the same cases, the same assertions and no longer timeouts.

## Files

- `src/game/app/tutorial-finishable-sim.dom.test.ts`
- `src/game/app/tutorial-sim-testkit.ts`
- `tests/repo/ability-usage.test.ts`
- `tests/repo/fun-gate.test.ts`
- `tests/repo/mq-add-subject.test.ts`
- `tests/repo/mq-add-guard.test.ts`
- `tests/repo/mq-reverted-merge-reenters.test.ts`
- `tests/support/native-run-testkit.ts`
- `tests/support/sim-runs-testkit.ts`
- `tests/support/direct-tsx-testkit.ts`

## Acceptance

- Six files are faster, measured one file at a time, before and after.
- Each still fails when the fault it guards against is put back.

## Outcome

Seconds per file, one file at a time with two workers on a Mac that was also running win-rate measurements. The load is the
one-minute figure at the start of the run, so compare the pairs as rough numbers.

| Test file | Before (load) | After (load) |
|---|---|---|
| tutorial-finishable-sim | 79 (23) | 36 (25) |
| mq-add-subject | 65 (15) | 31 (17) |
| ability-usage | 53 (15) | 17 (13) |
| fun-gate | 43 (15) | 15 (12) |
| mq-add-guard | 47 (28) | 30 (19) |
| mq-reverted-merge-reenters | 22 (24) | 15 (24) |

- The sim-tool tests make their long runs in a plain Node process, where a match plays about twice as fast as under vitest.
  Each run is still made twice and compared.
- The merge-queue tests start each tool with one Node process instead of three. One case per file still goes through the real
  `corepack pnpm` launch. `mq-add-subject` also no longer reads this machine's merge-queue history or adds to it.
- The tutorial test plays each stage's idle fight once and judges every lesson of that stage on it.

Left alone: `online-rollback-truth.dom.test.ts` spends about four fifths of its time in the two predicting peers, which is
what it tests; sharing its plain replays between the two sides would save under a tenth. `round-end` and `e2e-server` were not
changed (the task stopped at six files).
