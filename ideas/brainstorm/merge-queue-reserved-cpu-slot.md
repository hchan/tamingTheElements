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
