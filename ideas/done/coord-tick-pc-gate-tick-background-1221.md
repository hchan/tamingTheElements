---
status: done
added: 2026-12-21
priority: medium
class: process
---

# coord:tick: bound or background pc:gate tick

`pc:gate tick` took over 120 s and blew the foreground Bash timeout in a coordinator tick on 2026-12-21, so the rest of the tick never printed. Run it in the background or bound it (timeout, then a "pc:gate tick slow" line) so the remaining tick steps print. Test the bound with a stub that sleeps.

## Outcome

By reading (not measured): tick runs sequential PC calls (builderJobLines gpu list, downLine probe, collect/poll, submit), each slow under load; the only cap was the 240 s watchdog. Added a soft 60 s budget (TTE_PC_GATE_TICK_BUDGET_MS) checked between steps in tools/ci/pc-gate.ts via tools/ci/pc-gate-budget.ts; an over-budget tick prints `pc:gate tick: budget exceeded at <step>, deferred` and exits 0. Test: tests/repo/pc-gate-tick-budget.test.ts.
