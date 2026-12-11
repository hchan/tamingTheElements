---
status: done
added: 2026-11-30
sim: no
size: S
---
# cpu-slots-adaptive-when-load-low

Problem: only 2 CPU slots (TTE_CPU_SLOTS) exist while Mac load1 was 12-19, so gates and builder full-gates queue 5+ min.
Evidence: builder reports 2026-11-30 (gate:commit waiting on a cpu-slot).
Proposed change: allow a 3rd slot when load1 < 20; never raise the default otherwise. Add a test for the slot-count function.

Result: slotCount(env, load1) gives 3 slots when TTE_CPU_SLOTS is unset and load1 < 20; default stays 2.

Result: slotCount(env, load1) gives 3 slots when TTE_CPU_SLOTS is unset and load1 < 20; default stays 2.
