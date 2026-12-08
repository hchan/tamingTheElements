---
status: done
added: 2026-12-02
---

# Cut fixed sleeps in slow bake-rig repo tests (efficiency-2026-11-22 item 11)

## Problem

The bake-rig repo tests were suspected of slow fixed sleeps (efficiency-2026-11-22 item 11).

## Proposed fix

No code change: the finding is recorded in ideas/brainstorm/efficiency-2026-11-22.md and a follow-up was filed as ideas/brainstorm/bake-rig-check-cache.md. The tests contain no sleeps; the cost is the real bake of the shipped rig.

## Test

None added; the merge is a measurement and docs record (b6882ad67).
