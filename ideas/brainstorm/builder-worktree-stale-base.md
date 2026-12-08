---
status: idea
added: 2026-12-07
sim: no
size: S
---

# Builder worktrees fork from a stale main

## Problem

Builders launched via the Agent tool fork from a stale main: two builders on 2026-12-07 forked from c7e7fa5 when main was 8 commits ahead; one edited an idea file already moved to done and would have conflicted.

## Proposed fix

The launch brief template and the pool:check output print the base sha and tell builders to run `git merge main` first.

## Test

A repo test on the brief text or pool:check output asserts the base sha and the `git merge main` instruction.
