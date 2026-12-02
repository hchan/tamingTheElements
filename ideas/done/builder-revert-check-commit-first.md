---
status: done
added: 2026-12-02
---

# Builder revert check commits first

## Problem

Two builders (weather particles, tilemap decor) lost uncommitted edits during the "failing test confirmed without the change" check: `git checkout main -- <file>` then `git checkout HEAD -- <file>` while HEAD was still main restored main's version.

## Proposed fix

Recipe in .claude/agents/wp-implementer.md now says: commit first (or cp into .scratch/), then revert, test, restore; `checkout HEAD` before a commit restores main. No-stash rule kept.

## Test

tests/repo/builder-no-stash-recipe.test.ts asserts the commit-first wording (fails on main's md, passes now).
