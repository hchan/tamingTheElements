---
status: done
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
- DONE slice: reworded or reopened each allow-listed idea and emptied the allow-list (0e1a7477f).
