---
status: done
added: 2026-12-01
---

# Delete unused PoseKindValue type

## Problem

`export type PoseKindValue` in src/game/views/pose-math.ts had no users (`git grep -nw PoseKindValue` found only its definition).

## Proposed fix

Delete the type.

## Test

Type-only deletion; typecheck is the check.

Done: deleted the type (drop-unused-posekindvalue).
