---
status: done
priority: low
added: 2026-12-23
---

# Sim tools can turn on the assist AI knob

## Problem

The balance/sim tools' `ScriptedAI` (tools/sim/run-match-agents.ts) never passed `assistCallOn`, so every assist balance run (assist-s16-balance-measure-1219) measured 0.0 pp.

## Proposed fix

`TTE_AI_KNOBS=assist` (comma list, unknown names throw; tools/sim/ai-knob-override.ts) makes `ScriptedAI` pass `assistCallOn` true; other knobs keep their defaults. Unset: byte-identical. `withForcedFlags` records `aiKnobs`, `balance:compare` warns, `balance:record` refuses it.

## Test

tests/repo/ai-knob-override.test.ts.

## Outcome

Shipped (2026-12-23): `TTE_AI_KNOBS=assist` turns the knob on. Test: tests/repo/ai-knob-override.test.ts (seed 2, 2v2, 3000 ticks: assistCalled 0 without, above 0 with). The S16 idea is unblocked with the exact command.
