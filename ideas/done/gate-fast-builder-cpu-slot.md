---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# Cap concurrent gate:fast runs with cpu-slot for builders

About 50 parallel gate processes pushed load1 past 40 (2026-11-29). Builder gate:fast / gate:commit runs must take a cpu-slot (TTE_CPU_SLOTS, default 2) so the number of concurrent gate runs is capped regardless of builder count. Files: tools/ci/gate.ts (or its wrapper), tools/ci/cpu-slot. Test: with the slots held, a second gate invocation waits or refuses instead of starting.
