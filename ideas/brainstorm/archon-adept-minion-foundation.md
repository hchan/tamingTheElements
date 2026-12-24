---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Minion foundation (split from archon-adept-summons slice A)

One `minion` trap-table kind with a `chase` flag, per-kind life and cooldown tables, summoner HP tithe as upkeep; no per-hero rows. Design: `docs/design/action-bar-kits.md:57-66`. Shares the sim slot with `signature-slot3-*` and `summon-temporary-minions`; do as one chain.

Triage 2026-12-23: the dark foundation shipped, with no SIM_VERSION bump and goldens untouched (`MINIONS_ENABLED = false`; `TrapKind.minion` 6, `MinionRow`/`MINION_ROWS`, `stepMinion` with the touch strike wired, hp/blocks/melee hooks, AI plant rule, trap words, view cooldown via `trapCooldownTicks`, observed `minionHp`, painters and life pips skip kind 6; see `tests/repo/minion-foundation-dark.test.ts`, [archon-adept-minion-foundation-trap-words](../done/archon-adept-minion-foundation-trap-words.md), [archon-adept-minion-ai-and-hits](../done/archon-adept-minion-ai-and-hits.md)). Only the items below are open.

## OPEN

- Slice C: upkeep rhythm (a minion costs only the one-off tithe today).
  - Progress 2026-12-23 (minion-upkeep-drain-dark-1223): dark drain wired in `stepMinion` (`src/core/sim/systems/arcade/trap-minion.ts`): every MINION_UPKEEP_INTERVAL_TICKS each armed minion takes MINION_UPKEEP_PER_SECOND hp from its owner, floor 1; unreachable while `MINIONS_ENABLED = false`; tests in `trap-minion.test.ts`. Whether the drain is hp or energy stays an owner decision.
- Snag hold on minions (T2, owner choice).
- AI attacking foe minions.
  - Progress 2026-12-23 ([minion-ai-strike-foe-minion-dark-1223](../done/minion-ai-strike-foe-minion-dark-1223.md)): dark rule `minionStrike` built behind a SEPARATE flag `ARCADE_AI_STRIKE_MINION_ON` (coordinator decision, owner may overrule; also needs `MINIONS_ENABLED`); test `src/core/agents/scripted-ai/arcade-minion-strike.test.ts`. Go-live flip still open.
- Charge shove and area-attack kills of minions.
  - Progress 2026-12-23 ([minion-charge-area-kills-dark-1223](../done/minion-charge-area-kills-dark-1223.md)): dark `minionAreaHit` wired into the Charge arrival, super pulses and Fire Bomb / Moth blasts; test `src/core/sim/systems/arcade/trap-minion-area.test.ts`. Still open: Tidal Wave (needs a once-per-minion mark) and the Ember Flutter burst.
- Per-hero rows, one element family per batch (`docs/design/action-bar-kits.md:120`); board-form summoning stays in epic AR-2.
- Still ignoring kind 6 before go-live: `trapToDouse` (`src/core/agents/scripted-ai/arcade-ai-trap.ts`) and `trapKindOf` (`src/core/sim/systems/arcade/trap.ts`).
  - Progress 2026-12-23 ([minion-kind6-trap-helpers-1223](../done/minion-kind6-trap-helpers-1223.md)): both already handle kind 6 correctly (no douse, never returned); pinned by unit tests, no source change.
- Owner decisions: tithe one-off vs drain; hero-to-row map vs a kind range; whether the six dark kinds move onto rows; benched owner in tag modes; the placeholder name ('Familiar'); the go-live SIM_VERSION flip; Snag damage-only, hold or destroy; shots blocked vs pass-through; AI gate map vs separate flag; AI hp floor and distance numbers.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

Checked against main (185b3c666): the OPEN list above is current. `MINIONS_ENABLED = false` (`src/core/data/arcade-minions.ts:44`); the AI strike rule (a5d2952cd) and kind-6 helper pins (de0a6133a) are merged and noted above. Nothing is stale. Real next slice: slice C upkeep rhythm or the go-live flip; both are blocked on the owner decisions listed under OPEN, so no builder brief until those are decided.
