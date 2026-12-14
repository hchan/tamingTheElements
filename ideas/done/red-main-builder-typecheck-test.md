---
status: done
priority: low
added: 2026-12-14
---

# Fix builder-typecheck-matches-merge test after check-builder repo guards

## Problem

The test builder-typecheck-matches-merge asserted that the first step of planBuilder(['docs/X.md']) is the typecheck. The check-builder repo guards change put a repo-project links test step first, so main went red.

## Proposed fix

Look the typecheck step up anywhere in planBuilder(...).steps and assert it equals the merge:queue command, instead of assuming index 0. Done in the test only.

## Test

tests/repo/builder-typecheck-matches-merge.test.ts passes with the lookup and failed on main's index-0 version.
