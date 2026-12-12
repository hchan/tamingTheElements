---
status: done
priority: medium
added: 2026-12-12
---

# gate:fast skips before waiting for a cpu slot

## Problem

The builder-worktree skip (exit 3, NOT VERIFIED) ran inside gate-fast.ts, after cpu-slot had queued; two builders waited about 26 min for nothing (2026-12-12).

## Proposed fix

`gate:fast` is now `tsx tools/ci/gate-fast-entry.ts`: it applies `shouldSkipBuilder` (gate-fast.ts, single source of truth) first, and only otherwise spawns cpu-slot plus gate-fast.

## Test

tests/repo/gate-fast-skip-before-slot.test.ts (slot acquirer injected, never called on skip).
