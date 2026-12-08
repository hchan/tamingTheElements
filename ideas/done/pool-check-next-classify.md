---
status: done
added: 2026-11-28
---

# pool:check --next skips unlaunchable candidates and tags classes

`pnpm pool:check --next` lists brainstorm candidates that would exit 10 (already merged), 13 (no idea file) or 14 (sim-blocked), so the coordinator opens idea files to learn none is launchable.

Plan: `--next` drops candidates whose `doneReason` is set or whose `ideaGate` refuses, and prints `candidate <slug> [sim|art|epic|small]` from the idea text (src/core, golden, SIM_VERSION => sim; art, sprite, contact sheet => art; epics/ or "epic" => epic; else small). The exit-10 reason also says whether the merge only recorded findings (idea still in brainstorm) or shipped (idea in done / no brainstorm file).

Files: tools/ci/pool-check.ts, tools/ci/pool-check-next.ts, tests/repo/pool-check.test.ts.

Shipped: pool:check --next skips exit 10/13/14 candidates, tags [sim|art|epic|small], exit-10 reason says findings-only vs shipped (2026-11-28)
