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

## Findings (builder-gate-fast-on-pc, 2026-12-01)

- `gate:fast` itself cannot reach the PC from a builder worktree: `wantPc` (tools/ci/gate-pc.ts) returns false for a linked worktree before `--pc` or `TTE_GATE_FAST_PC` are read (b5ff53bda, 2026-12-01 15:00, pinned in tests/ci/gate-pc.test.ts). The 20:30 job therefore came from another path or from a worktree with a base older than b5ff53bda (unverified: job log not read).
- The one remaining builder-to-PC unit path is `check:builder` on a risk row (tools/ci/check-builder.ts: `decidePlacement` risky -> `runOnPc`, the same cpu-unit lane gate:fast uses), which is the documented step for risk rows (coordinator-loop rule 5, `check:builder --pc-only`). Its green result stamps only the `builder` cache key, so merge:queue's `gate:fast` (key `fast`) reruns it.
- OPEN: owner decision needed: either (a) accept the duplicate for risk rows (PC is the intended place), or (b) have a green `check:builder` risky PC run also `record(ctx, 'fast')` in check-builder.ts so merge:queue's gate:fast hits the cache (only valid if the cache key's base tree matches merge:queue's base; unverified). Not implemented: no reproduction of a plain `gate:fast` PC route, and (b) changes what a green stamp means.
- OPEN: exit 95 after 1205 s is `PC_WAIT_MS` (tools/ci/gate-pc.ts) waiting on a busy lane; `--pc-only` callers should report, not retry.
Resolved by tools/ci/gate-fast.ts:109-115 (skipVerdict, NOT VERIFIED, exit 3), commit 96765ee66; see gate-fast-builder-cpu-slot.md and gate-fast-cpu-when-pc-busy.md.
