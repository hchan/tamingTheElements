---
status: idea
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
