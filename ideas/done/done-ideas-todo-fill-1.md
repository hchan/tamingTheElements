---
status: done
added: 2026-12-02
---

# Fill TODO bodies of done ideas, batch 1

## Problem

48 ideas in ideas/done still hold a bare `TODO` line (listed in the ALLOWLIST of tests/repo/idea-bodies.test.ts), so done work has no record of what it fixed.

## Proposed fix

Fill the first 15 files in ALLOWLIST order with facts from their merge commits and remove them from the allowlist.

## Test

tests/repo/idea-bodies.test.ts and tests/repo/ideas-queue.test.ts pass with the shorter allowlist.
