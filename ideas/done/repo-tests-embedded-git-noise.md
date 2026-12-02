---
status: done
added: 2026-12-02
---

# Repo tests print embedded git repository hint

## Problem

The wt-sync test created its worktree inside its repo, which (inferred from the fix) produced embedded-git noise on stderr.

## Proposed fix

tests/repo/wt-sync.test.ts keeps the test worktree outside its repo and asserts empty git stderr.

## Test

The change is in tests/repo/wt-sync.test.ts itself.
