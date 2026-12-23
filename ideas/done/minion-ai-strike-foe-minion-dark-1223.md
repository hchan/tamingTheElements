---
status: done
priority: low
added: 2026-12-23
---

# Scripted AI ignores foe minions (kind 6); add a dark rule that attacks a foe minion in reach

## Problem

Scripted AI ignores foe minions (kind 6); add a dark rule that attacks a foe minion in reach

## Proposed fix

`minionStrike` (src/core/agents/scripted-ai/arcade-minion-strike.ts), wired as the outermost wrap of `zoned` in arcade.ts: with no attack chosen and a free fighter, an armed foe minion within ARCADE_AI_MELEE_PX faces and presses primary. Separate flag `ARCADE_AI_STRIKE_MINION_ON` (false) plus MINIONS_ENABLED (false).

## Test

src/core/agents/scripted-ai/arcade-minion-strike.test.ts (flags injected as parameters).

## Outcome

Done, dark: src/core/agents/scripted-ai/arcade-minion-strike.test.ts. No SIM_VERSION bump, goldens untouched.
