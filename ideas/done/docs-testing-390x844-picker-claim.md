---
status: done
added: 2026-12-13
priority: low
size: S
sim: no
---
# TESTING.md: drop the stale 390x844 picker claim

## Goal
docs/TESTING.md, Arcade Versus row: remove "390x844 picker". Phone/portrait e2e tests were deleted (owner 2026-11-19) and no spec in tests/e2e contains 390.

## Files
docs/TESTING.md

## Acceptance
`git grep -n 390x844 docs/TESTING.md` prints nothing; docs repo tests green.
