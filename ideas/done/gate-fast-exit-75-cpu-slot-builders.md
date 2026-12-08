---
status: done
added: 2026-11-29
---

# gate:fast exit 75 for builders under load

Builders often see gate:fast exit 75 (cpu-slot busy) when the Mac is loaded. Consider a longer cpu-slot wait for gate:fast, or a documented manual fallback (eslint of changed files, typecheck, depcruise by hand, stated in the report) so builders do not stall or skip checks silently.

## Progress

2026-11-29 (WP gate-fast-exit-75): cpu-slot.ts treats TTE_CPU_SLOT_SKIP=1 as pass-through; noPushEnv (nightly submit precheck, nightly push, nightly fix loop gate:commit) sets it, so unattended gate:commit never exits 75. On exit 75 cpu-slot prints the manual fallback (eslint of changed files, typecheck, depcruise, vitest related). The PC job GATE_COMMAND is pinned and unchanged (PC has its own load).
