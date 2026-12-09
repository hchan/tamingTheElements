---
status: done
added: 2026-12-02
---

# Test burstLife in gem-burst

## Problem

`burstLife` (src/game/fx/gem-burst.ts:77) maps a burst kind to its lifetime in ticks (`BURST_LIFE`: pickup 24, fizzle 32). No test names it, so a swapped or collapsed table would go unnoticed.

## Proposed fix

Add tests/repo/gem-burst-life.test.ts covering both branches (pickup, fizzle), positive integer results, and that each kind returns its own table value; also that `gemBurst` is empty just past each kind's life.

## Test

`corepack pnpm exec vitest run tests/repo/gem-burst-life.test.ts`; mutating `burstLife` to always return `BURST_LIFE.pickup` must fail the fizzle case.
