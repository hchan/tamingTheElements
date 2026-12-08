---
status: done
added: 2026-11-30
---

# cpu-slot cancel probe crashes gate:commit with exit 13 (unsettled top-level await)

Measured 2026-11-30 in a builder worktree rebased on main (30564f3f9 plus later): `pnpm gate:commit` and
`tsx tools/ci/cpu-slot.ts -- echo hi` exit 13 at once with "Detected unsettled top-level await at
tools/ci/cpu-slot.ts:236". With `TTE_CPU_SLOT_NO_CANCEL=1` the same command waits for a slot normally, so the
`await import('./cpu-slot-cancel')` in `withSlot` (cpu-slot.ts:212) is the trigger. Running `makeCancelProbe` alone
under tsx works (returns undefined). Suspect: a module cycle cpu-slot.ts -> cpu-slot-cancel.ts -> coord-state.ts ->
(something importing cpu-slot.ts) while cpu-slot.ts is still inside its top-level `await main()`.

Acceptance:
- Find the cycle (or other cause); import the probe statically or break the cycle.
- A repo test spawns `tsx tools/ci/cpu-slot.ts -- true` with a free slot and expects exit 0 (fails today).
