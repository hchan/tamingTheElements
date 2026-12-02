---
status: done
added: 2026-12-02
---

# Direct tests for the -z path listings in deploy-pages and clean-tree-test

## Problem
git-quotepath-nonfrozen switched deploy-pages.ts and clean-tree-test.ts to `git diff -z`, but only gate-git's dirtyPaths has a test. Dropping `-z` in either file would pass the suite and silently skip non-ASCII paths again.

## Proposed fix
Extract the listing into exported helpers (`pathsChangedSince` in deploy-pages.ts, `changedPaths` in clean-tree-test.ts) taking an optional cwd. No behaviour change.

## Test
tests/repo/git-quotepath-deploy-clean-tree.test.ts: temp repo under .scratch, commit `café.txt` and `with space.txt`, assert both helpers return the raw names (fails without `-z`).
