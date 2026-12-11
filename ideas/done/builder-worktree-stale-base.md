---
status: done
added: 2026-12-08
sim: no
size: S
---

# Builders forked via the Agent tool start from a stale main

## Problem

Two builders forked from c7e7fa5 while main was 8 commits ahead; one edited an idea file already moved to done and would have conflicted.

## Done

Step 0 of .claude/agents/wp-implementer.md now says to run `git merge main` first (the base may be stale). tests/repo/builder-step0-checkout-first.test.ts pins it.
