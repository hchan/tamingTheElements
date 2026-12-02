---
status: idea
added: 2026-12-02
---

# Fill TODO bodies of done ideas, batch 3

## Problem

18 ideas in ideas/done still hold a bare `TODO` line (the ALLOWLIST of tests/repo/idea-bodies.test.ts), so done work has no record of what it fixed.

## Proposed fix

Fill the remaining 18 files from their merge commits. If the allowlist reaches zero, replace the allowlist assertion with "no done idea has a bare TODO line".

## Test

tests/repo/idea-bodies.test.ts and tests/repo/ideas-queue.test.ts pass.
