---
status: idea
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
