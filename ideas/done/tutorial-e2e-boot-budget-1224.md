---
status: done
class: tooling
added: 2026-12-24
priority: medium
sim: no
---

# e2e: tutorial.spec.ts "Skip ... Escape" near the 60 s test limit

## Problem

In the full PC browser run of 2026-12-24 `tests/e2e/tutorial.spec.ts:88` hit "Test timeout of 60000ms exceeded" once and passed on retry. It boots the arena three times inside one 60 s test. Main has since removed a main-thread stall per arena change (e2e-arena-stall-and-touch-leftovers-1224), so measure first. Second, lower priority: `tour-stage-fits-viewport` at 1920x1080 failed once and passed on retry, cause unknown.

## Plan

1. Measure the spec on the PC with repeats and no retries.
2. Only if the test is near the limit: fewer arena boots, without losing an assertion. No raised timeout, no added retries.
3. Read the viewport spec for a race; change it only for a demonstrated cause.

## Outcome

Both specs changed. Long gate (untagged, no `@smoke`). No timeout or retry changed.

**tutorial.spec.ts.** The leave test was still at risk after the stall fix: at 3 workers it timed out once in 5 (63.5 s). It had been three tests until e0e796445 (2026-12-23) merged them into one with three arena boots; it is three tests again, one boot each. The leave-then-come-back path that only the merged test walked is now a dom test (`src/game/app/tutorial.dom.test.ts`, "leaves on Escape again after leaving and coming back"), which fails when the unmount no longer removes the listener.

Margin rule, set before the first 3-worker result was read: change nothing only if the worst repeat is 30 s or less (half the 60 s limit).

Seconds per test on the PC, `--repeat-each=5 --retries=0`:

| test | before, 1 worker (10 samples) | before, 3 workers (5) | after, 3 workers (5) |
| --- | --- | --- | --- |
| leave, all three ways (one test) | 15.2 to 28.0, all passed | 28.3, 43.0, 51.2, 53.1, 63.5 (timeout) | |
| Skip | | | 11.9 to 22.9 |
| Skip from the keyboard | | | 8.1 to 12.3 |
| Escape | | | 6.6 to 17.0 |
| walk of lessons 2 to 11 (unchanged, 180 s limit) | 11.1 to 21.4 | 27.6 to 51.2 | 19.1 to 33.3 |

Runs: `20261225-002230-short-dcffff` and `20261225-002856-short-a4f810` (1 worker; the second passed `--workers=3`, which the router drops, `--workers 3` is the router flag), `20261225-003627-short-c1f6e1` (before, 3 workers), `20261225-004506-short-514f01` (after, 3 workers, 50 of 50 passed). The unchanged tests were also faster in the after run (by up to about 1.6 times in the median), so the PC was less loaded; scaled by that, the worst new test would be about 37 s, not 23 s. No 1-worker run was made after the change.

**tour-stage-fits-viewport.spec.ts.** The stage chunk links `tour-select.css` and `tour-stage-fit.css` at run time. The spec waited for a roster face to be visible, which needs only the first, then measured. Demonstrated with a throwaway probe (not committed) that delayed `tour-stage-fit.css` by 8 s at 1920x1080: the old waits read `scrollHeight` 1766 against 1080 (5 of 5), and after waiting for both stylesheets it read 1080 (5 of 5). The spec now waits for both. The 20 of 20 repeats after the change do not prove the fix by themselves (the spec also usually passes without it).

Not proven: that this race is what failed once in the full run (that run's error text was not available), or that the leave tests stay under the limit in a full run with all other specs beside them.
