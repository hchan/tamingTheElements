---
status: done
added: 2026-12-01
---

# Test lifeSpreadHint edges

## Problem

`lifeSpreadHint` in `src/ui/screens/hero-info.ts` turns a hero's Life into the "high / average / low" word shown in the hero panel. It has no test: the under-three roster, equal-values and the `>=` boundary at the upper tercile are unguarded.

## Proposed fix

Add `src/ui/screens/hero-info-life-spread-hint.test.ts` covering: fewer than 3 lives, all equal, life at and above the upper cut point, life below the lower cut point, and the middle band.

## Test

`corepack pnpm exec vitest run src/ui/screens/hero-info-life-spread-hint.test.ts`; mutating `>=` to `>` in `lifeSpreadHint` must make it fail.
