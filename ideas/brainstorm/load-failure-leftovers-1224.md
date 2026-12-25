---
status: idea
added: 2026-12-24
priority: low
---
# Load failures still without a clear way on

Left over from [load-failure-truth-check-1224](../done/load-failure-truth-check-1224.md). All from reading the code.

- Arena views that carry game information (traps, hazards, round view) fail silently like the decorative ones.
- A gamepad alone cannot reach the Back link of a loading view: `src/ui/pad-nav.ts` treats "Loading..." as a fight.
