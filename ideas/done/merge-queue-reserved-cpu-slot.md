---
status: done
progress: 2026-11-29 reserved lock cpu-slot-q for merge-queue (TTE_CPU_SLOT_QUEUE=1), test fails without it
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# Merge queue gets a reserved cpu-slot

Files: tools/ci/cpu-slot.ts, tests/repo/cpu-slot.test.ts
Sim: no
Size: S

## Problem
The merge queue's cheap check (tsc, depcruise, eslint) waits on the same cpu-slots (`TTE_CPU_SLOTS`, default 2) as builders' `gate:commit`. On 2026-11-29 an idea-only merge (`idea-night-reds`) waited 10+ minutes behind builder gates, and every queued branch behind it (and every `pool:check --claim` that needs its idea file on main) stalled, leaving the pool at 2 of 10.

## Goal
Let the merge queue take a slot ahead of builder gates (priority or one reserved slot) without raising the default `TTE_CPU_SLOTS`. Idea-only diffs (only `ideas/**` changed) may skip the cheap check.

## Acceptance
A test in tests/repo/cpu-slot.test.ts: with all normal slots held, a queue-priority acquire still succeeds within the reserve; builders cannot use the reserve.

## Progress
Done 2026-11-29 (mq-reserved-slot): reserved lock `cpu-slot-q` usable only when TTE_CPU_SLOT_QUEUE=1 (set by merge-queue.ts on its check spawns); default TTE_CPU_SLOTS unchanged. Test in tests/repo/cpu-slot.test.ts, fails without the change. Not done: skipping the cheap check for ideas-only diffs (isIdeasOnly already exists in merge-queue-pure).
