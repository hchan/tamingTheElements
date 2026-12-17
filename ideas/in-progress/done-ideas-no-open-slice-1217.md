---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Guard: no OPEN slice bullet in ideas/done

Housekeeping twice moved ideas to ideas/done with `- OPEN slice` bullets still present
(game-modes-survival-daily-ladder, rearch-evidence-and-single-pusher; both reopened).
`tests/repo/done-ideas-no-open-slice.test.ts` fails on any such file in ideas/done, using the same
line pattern as `tools/ci/pool-check-next.ts`. 40 existing offenders sit in a shrink-only allow-list.

## Progress

- DONE slice: test plus allow-list of the 40 existing offenders.
- OPEN slice: reword or reopen each allow-listed idea, then delete its entry from the allow-list.
