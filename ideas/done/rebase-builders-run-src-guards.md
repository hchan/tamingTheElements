---
status: done
added: 2026-12-02
source: coordinator 0815
sim: no
size: S
---

# Rebase fixers run the tests/repo source guards for touched src files

## Problem
Rebase fixers resolving conflicts in src/ui or src/game ran only the touched unit/dom tests, not the tests/repo source guards that read those files.

## Evidence
This morning a key-hint CSS conflict resolution broke tests/repo versus-keys-hint-min-text-css on main.

## Proposed fix
A helper that maps changed files to the tests/repo guards that read them (grep tests/repo for the path) and a `check:quick` option that runs them.

## Test
Unit test: given a changed CSS path read by a guard test, the helper returns that guard test file; an unread path returns none.
