---
status: done
added: 2026-12-24
sim: yes
size: S
priority: medium
---

# Mote Swarm rules (Wispera's minion, dark slice)

## Problem

Wispera's Mote Swarm (the summon once called "Familiar") has no minion row, and the dark minion foundation drains its owner's hp every second on top of the cast tithe. Parent: [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md).

## Proposed fix

A `steal` column and a wispera row in `MINION_ROWS` (life 150, cooldown 650, cap 1, tithe 4, stepPx 8, chase 1, hp 10, damage 1, strikeEvery 14, steal 1). A touch moves 1 hp from the foe to the owner with no hit and no stun and never takes the foe below 1. Delete the upkeep drain. Cleanse damages the swarm (caster box, 10) through `minionAreaHit`. `MINIONS_ENABLED` stays false: no SIM_VERSION bump, goldens or baselines.

## Test

`src/core/sim/systems/arcade/trap-minion.test.ts` and `cleanse.test.ts`.

## Outcome

Built dark (`MINIONS_ENABLED = false`; no SIM_VERSION bump, goldens or baselines). The owner gains only up to maxHp (restCap while benched); both the own and the partner Cleanse disperse the swarm. Tests: `src/core/sim/systems/arcade/trap-minion.test.ts`, `cleanse.test.ts`, `src/core/data/arcade-minions.test.ts`. Left: look, words, balance measure, go-live.
