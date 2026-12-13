---
status: done
priority: low
added: 2026-12-13
---

# Review of branch nightly-fix-kept/2026-12-13

Read-only review (no checkout, no cherry-pick, branch not deleted). Merge base with main: `9c1acb0048e` (an ancestor of main). Own commits: one.

## Commits

- `953ec33dc` "nightly-fix: help-page-height-at-1280x720-stays-withi" (only `src/ui/styles/main/23-help-polish.css`, 9 insertions, 6 deletions): **superseded**.
  - It trims Help spacing (head, intro, jump row, "More help" label) so the page stays inside the old 2000 px budget in `tests/e2e/help-controls.spec.ts`.
  - Main solved the same red the other way: `d9f2abba2` raised the budget to 2100 px (spec comment at lines 30-33 of `tests/e2e/help-controls.spec.ts`, measured 2034 px at 1280x720).
  - `git cherry main nightly-fix-kept/2026-12-13` prints `+ 953ec33dc` (not patch-equal), and `23-help-polish.css` on main still has the old values (`margin-bottom: 0.8em`, `margin: 0.6em 0 1em`). So the CSS is not on main, but the red it fixes is gone, so it is not needed.
  - Applying it would only shorten the page by a few px for no test benefit; skip.
- The a11y rebind fix (`75d60a1a4`) has no commit on this branch: the a11y needs-human item was fixed on main only; main already contains it, and nothing on the branch overlaps it.

## Verdict

Nothing still needed. The branch can be deleted by the owner or coordinator. Nothing was cherry-picked.
