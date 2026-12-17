---
title: Remove the NOT PUSHED sim hold for good
status: done
priority: high
sim: no
size: S
added: 2026-12-17
---

Owner, 2026-12-17: "sim lock??? unlock forever". `simHoldFor` (tools/ci/pool-check-next.ts) now returns only the explicit hold (`.claude/sim-hold.on` or `TTE_SIM_HOLD=1`); a NOT PUSHED night no longer hides or refuses sim ideas. The single sim slot and `gate:commit` for risk rows still apply. `.claude/rules/coordinator-loop.md` rule 8 updated.

## Done 2026-12-17
