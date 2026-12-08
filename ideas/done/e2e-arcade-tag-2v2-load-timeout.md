---
status: done
added: 2026-12-01
---

# arcade-tag 2v2 test exceeds its 60 s timeout when the PC load is high

## Problem

The 2v2 test takes 25 to 37 s on an idle PC and times out (page.goto, arena ready, frames) at PC load1 above 40. About 1 run in 5 fails on load alone.

## Proposed fix

Split the 2v2 test (tag and KO entrance vs the two-rounds-to-results part) or give it `test.slow()`, so neither half nears 60 s.

## Test

`corepack pnpm e2e -- tests/e2e/arcade-tag.spec.ts -g 2v2 --repeat-each=5` green.
