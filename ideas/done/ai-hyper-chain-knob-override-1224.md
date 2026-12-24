---
status: done
priority: medium
added: 2026-12-23
parent: mvc-team-meter-and-dhc
sim: dark
size: S
---

# Measure the AI super chain without a code edit

## Problem

`ARCADE_AI_HYPER_CHAIN_ON` is false and `TTE_AI_KNOBS` cannot turn it on, so the balance effect of the AI chaining supers cannot be measured without editing source.

## Proposed fix

Add `hyperChain` to `TTE_AI_KNOBS`, passed the way `assistCallOn` is. Files: `src/core/agents/scripted-ai/arcade.ts`, `tools/sim/ai-knob-override.ts`, `tools/sim/run-match-agents.ts`.

## Test

`tests/repo/ai-knob-override.test.ts`: the name parses; with it set the tools' AI chains in a state where the default does not. Unset output is byte-identical; goldens, baselines and SIM_VERSION do not move.

## Outcome

Done 2026-12-23. `TTE_AI_KNOBS=hyperChain` turns the AI super chain on for the balance tools; `ARCADE_AI_HYPER_CHAIN_ON` stays false. No golden, baseline or SIM_VERSION change. Test: `tests/repo/ai-knob-override.test.ts`.

Short practice run (scratch count, 2v2 Arcade, released roster neighbour pairings, 4 seeds, 96 matches, AI level 3): knob off 0 chained supers of 1976 `superStarted`; knob on 298 of 2013. `sim:match` output does not count chained supers. `fiara` vs `pax`, 8 seeds: fiara wins 8 with the knob off, 6 with it on (too few seeds to mean anything).

Coordinator measurement (2v2, 64 seeds; compare `current` in the two reports, off against on). Keep `--local`: the PC route of `balance:compare` does not forward `TTE_AI_KNOBS`, so a routed run would silently measure the default AI.

```sh
corepack pnpm balance:compare --local --ruleset arcade --team-size 2 --seeds-2v2 64 --out .scratch/chain-off.json
TTE_AI_KNOBS=hyperChain corepack pnpm balance:compare --local --ruleset arcade --team-size 2 --seeds-2v2 64 --out .scratch/chain-on.json
```

The "on" report must carry `"aiKnobs": "hyperChain"` in `current.params`. Exit 1 only means a hero moved more than 5 pp against the recorded 8-seed baseline.
