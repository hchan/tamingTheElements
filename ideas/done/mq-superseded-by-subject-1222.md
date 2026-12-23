---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: chore
---
# Count superseded failed rows by merge subject on main

The failed-row classification (`coord:show --failed`) counted 0 superseded of 57 rows: the runner log keeps only branch names, so a branch deleted after it landed never matched a later rc 0 row. Also derive landed WP ids from `Merge <what> (<WP id>)` subjects on main (`git log main --merges --format=%s`), and take the row's WP id from the subject it was queued with (`~/claudetmp/mq.queue*`) when known.

## Outcome

Shipped in `tools/ci/unqueued-classify.ts` (`wpFromSubject`, `queuedWpMap`, `landedWpIds` dep; a failed row whose WP id is a merge-subject suffix on main and whose tip is not in main is `superseded`) and `tools/ci/unqueued-branches.ts` (reads the queued subject from `~/claudetmp/mq.queue*`). No letter-suffix normalisation: `1222c` and `1222` are distinct WPs and no test needs it. Test: `tests/repo/unqueued-classify.test.ts` (throwaway repo; fails without the change).

Real repo, 2026-12-22, `corepack pnpm -s coord:show --failed`: before (57 rows) in-main 11, superseded 0, rebuild 23, conflict 3, other 20; after (53 rows, queue moved meanwhile) in-main 11, superseded 9, rebuild 21, conflict 2, other 14.
