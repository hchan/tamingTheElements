---
status: done
added: 2026-12-01
---

# pingBucket non-finite hint

## Problem

pingBucket(NaN) read 'Far' (NaN comparisons are false) and a negative hint read 'Near'. Valid hints are 1..255, 0 = unknown.

## Proposed fix

Replace the `hint === 0` check with `if (!(hint >= 1)) return '';`.

## Test

pingBucket(NaN) and pingBucket(-5) return ''; boundaries unchanged (src/game/app/lobby-ping.test.ts).
