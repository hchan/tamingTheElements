---
status: done
priority: medium
added: 2026-12-12
---

# pool-next-auto-move-merged-ideas-branch-match

## Problem

`tools/ci/idea-move-stale.ts` matched `Merge <slug> (` and ignored the WP id, so a slice merge such as
`Merge signature-slot3-echo (signature-slot3-echo-dark)` or `Merge wispera-fearful-lightning (wispera-fearful-lightning-render)`
would have moved the still-open parent idea to done.

## Proposed fix

`mergedSlugs` now requires the WP id in the trailing parentheses to be exactly `<slug>` or `<slug>-wp`.

## Test

`tests/repo/ideas-shipped.test.ts` (mover case): slice merges do not match; `(done-idea-wp)` and `(exact)` do.
