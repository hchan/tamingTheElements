---
status: done
added: 2026-12-02
---

# Builder docs: prove failing tests by checkout-revert, never git stash

## Problem

Builders proved a test fails without the change by using git stash, and the stash stack is shared across all worktrees.

## Proposed fix

Added a line to .claude/agents/wp-implementer.md: prove failing tests by checkout-revert (commit first, git checkout main -- file, then restore), never git stash.

## Test

tests/repo/builder-no-stash-recipe.test.ts pins the recipe in the agent file.
