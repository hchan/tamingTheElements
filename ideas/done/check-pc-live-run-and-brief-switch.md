---
status: done
priority: medium
added: 2026-11-30
---

# check:pc: one live PC run, then switch builder briefs to it

`pnpm check:pc` (branch builder-checks-on-pc) was tested only with a stubbed queue. Steps: (1) run it once live on a trivial change and a deliberately broken one; confirm `firstFailure` parses the real tsc, eslint and vitest log lines; (2) switch builder briefs and docs/OPTIMISTIC-CI.md from `check:builder` to `check:pc`; (3) decide whether `check:builder`'s PC path routes to `check:pc` (today it runs the full gate:commit on committed trees only). Sim: no.

Done 2026-11-30: step 1's parsing half. `tests/repo/check-pc-real-logs.test.ts` pins `firstFailure` against real tsc, eslint and vitest output captured locally (`tests/fixtures/check-pc/`); all three parse. Still owed: a run through the live PC queue (log framing, `output.log` fetch), then steps 2 and 3.

Remaining: the live PC run (steps 1-3) is still owed because the PC is down; merge 6c8e20cd6 shipped only the stubbed-queue part.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice (was stale OPEN): the live PC run and steps 1-3 shipped, see "Done 2026-11-30 (check-pc-live-run-and-brief-switch)" below.

## Done 2026-11-30 (check-pc-live-run-and-brief-switch)

Live runs through the job server: clean tree exit 0; untracked tools/ci file with a type error gave `FIRST FAILURE: tools/ci/zz-broken.ts:1`; a failing vitest test gave `tests/repo/zz-broken.test.ts:3`; `output.log` fetch and log framing worked. Step 2: no-laptop-gates briefs and docs/OPTIMISTIC-CI.md, docs/TESTING.md now name `check:pc`. Step 3 decided: `check:builder` keeps its own PC path (full gate:commit on committed trees); not rerouted.

## Outcome

Closed 2026-12-20: the "Done 2026-11-30 (check-pc-live-run-and-brief-switch)" section records the live PC runs (exit 0 clean, FIRST FAILURE parsed for tsc and vitest), the briefs and docs switched to `check:pc`, and the step 3 decision. The earlier "OPEN slice" bullet was stale. Parsing pinned by tests/repo/check-pc-real-logs.test.ts.
