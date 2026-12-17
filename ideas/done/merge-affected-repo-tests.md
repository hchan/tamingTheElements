---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Merge queue runs the affected tests/repo tests

Three of today's main reds (2026-12-16) came from a merge whose own diff broke a `tests/repo` test that the merge check never ran, because a merge runs only typecheck, depcruise and eslint of changed files (coordinator-loop rule 5):
- `merge-queue-skip-ideas-ratchet.test.ts:19` after merge 5f102155b.
- `e2e-route-queue-short.test.ts:115` after the short-lane starvation fix (27075b939).
- `dev-url-switches-doc.test.ts:59` after the assist-hud-shot merge, which added `?ff=assist` without a TESTING.md row.

Each red froze main for about an hour and cost a fix builder. Goal: the merge check also runs the `tests/repo` tests that `gate:fast` already selects as affected by the changed files (a few seconds, no browser), or a smaller subset: tests whose source mentions a changed path. Owner decision, since rule 5 says the merge runs only the cheap check; measure the added seconds per merge first and label them estimate or measurement.
Acceptance: a test that fails without the change: a merge branch that adds a `?ff=` flag without a doc row is refused with rc 7.

## Findings (2026-12-16, built)

Decision: the smallest subset, not gate:fast's. `tools/ci/merge-queue-repo-tests.ts` picks a tests/repo test when its source contains a changed path (with or without extension, paths with a directory only) or the quoted path of an ancestor directory of two or more segments (`'src/game'` as a walkFiles root, which catches dev-url-switches-doc). A changed test selects itself. These are added to the ratchet step in `cheapCheckSteps` (2-line hook in merge-queue-pure.ts); skip mode is unchanged.
Measurement (this Mac, idle): selection reads 1251 test files in 30-110 ms; running the picked tests: src/game/platform/flags.ts picks 11 tests; tools/ci/merge-queue-pure.ts is the worst case seen, 54 tests in about 10 s; docs/TESTING.md picks 20 tests. Estimate: typical merge adds 1-3 s, a tools/ci edit up to 10 s.
Note: tests/repo/known-red.test.ts was already red on main (idea known-red-cutin-zephra-verify-1216 moved to done but still linked), not from this change.
