---
status: done
added: 2026-12-01
---

# wp-implementer: trial edit first, stop on permission refusal

## Problem

A builder whose Write/Edit permission is refused only finds out after reading and planning, then retries or works around the refusal.

## Proposed fix

Step 0 of `.claude/agents/wp-implementer.md`: make one trial Write to `.scratch/<wp-id>/trial`; if refused, write a builder result with skip reason "permission refused" and stop, no retry or workaround.

## Test

`tests/repo/builder-trial-edit-first.test.ts` pins the sentence in the agent file.
