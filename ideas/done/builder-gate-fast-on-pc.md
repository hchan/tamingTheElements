---
status: done
added: 2026-12-01
---

# builder gate:fast routed to the PC duplicates merge:queue

## Problem

A builder's own `gate:fast` was routed to the PC (job raw-20261201-203053-unit-b3af3a, 1205 s, exit 95). `merge:queue` then runs `gate:fast` again, which is duplicate PC load.

## Proposed fix

Pointer only: an Opus planner is designing the fix. Related ideas: [gate-fast-builder-cpu-slot](../done/gate-fast-builder-cpu-slot.md), [gate-fast-cpu-when-pc-busy](../done/gate-fast-cpu-when-pc-busy.md) (both shipped).

## Test

To be set by the planner's design.

Resolved by tools/ci/gate-fast.ts:109-115 (skipVerdict, NOT VERIFIED, exit 3), commit 96765ee66; see gate-fast-builder-cpu-slot.md and gate-fast-cpu-when-pc-busy.md.
