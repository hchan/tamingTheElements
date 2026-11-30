---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# PC job GATE_COMMAND is not covered by TTE_CPU_SLOT_SKIP

`GATE_COMMAND` in `tools/ci/pc-job.ts` (`env VITEST_MAX_WORKERS=4 corepack pnpm gate:commit`) does not set `TTE_CPU_SLOT_SKIP=1`, while the nightly fix children do (`nightly-fix-logic-claude.ts`). An unattended PC gate can therefore exit 75 behind builders (`cpu-slot.ts`).

Fix: add `TTE_CPU_SLOT_SKIP=1` to the env prefix and extend the existing pc-job test to assert it (fails without the change). Files: `tools/ci/pc-job.ts` and its test.
