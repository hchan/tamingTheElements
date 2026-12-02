---
status: done
added: 2026-12-02
source: coordinator 0815
sim: no
size: S
---

# Scan open worktree branches for duplicate idea slugs

## Problem
Several builders can implement the same idea; the extra work is dropped after rebase effort.

## Evidence
Three builder branches (afa32613, a63e6aa4, a46eff8b) implemented `arena-floor-contrast-air-water`; two were dropped after rebase effort.

## Proposed fix
A scan that lists open worktree branches whose ideas/ diffs or commit subjects share a slug, run in the coordinator tick.

## Test
Unit test over fixture branch lists: two branches sharing a slug are reported, distinct slugs are not.
