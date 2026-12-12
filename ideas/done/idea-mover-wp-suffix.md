---
status: done
priority: medium
added: 2026-12-12
---

# Stale-idea mover matches -wp merge subjects

## Problem

Merges named `Merge <what> (<slug>-wp)` were not matched, so shipped ideas stayed in brainstorm.

## Proposed fix

Let mergedSlugs accept an exact `-wp` suffix on the trailing slug.

## Test

tests/repo/ideas-shipped.test.ts covers `(<slug>)` and `(<slug>-wp)` subjects.

Done: tools/ci/ideas-shipped.ts mergedSlugs accepts (<slug>) and (<slug>-wp); idea-move-stale.ts reuses it. Test: tests/repo/ideas-shipped.test.ts.
