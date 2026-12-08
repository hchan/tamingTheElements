---
status: done
added: 2026-12-02
---

# Test closedIdeaSlugs (mq-wp-id)

## Problem

`closedIdeaSlugs` in tools/ci/mq-wp-id-pure.ts derives the WP id from the `ideas/done/<slug>.md` a branch closes. No test names it directly, so loosening its regex (for example to any `ideas/*/`) would pass unnoticed and mq-add would derive wrong ids.

## Proposed fix

Add tests/repo/mq-wp-id-closed-idea-slugs.test.ts only; no change to merge-queue or mq-wp-id-pure.

## Test

ideas/done paths count; brainstorm, in-progress, nested and non-idea paths do not; duplicates collapse; empty input gives []. Mutation: regex matching any `ideas/*/` makes the brainstorm case fail.
