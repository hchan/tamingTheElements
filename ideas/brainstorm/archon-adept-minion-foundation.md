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

- Slice C (settled 2026-12-24): a minion costs only the one-off tithe; no upkeep drain.
  - Progress 2026-12-24 ([mote-swarm-rules-1224](../done/mote-swarm-rules-1224.md)): the dark drain of 2026-12-23 (minion-upkeep-drain-dark-1223) is deleted.
- Snag hold on minions (T2, owner choice).
- AI attacking foe minions.
  - Progress 2026-12-23 ([minion-ai-strike-foe-minion-dark-1223](../done/minion-ai-strike-foe-minion-dark-1223.md)): dark rule `minionStrike` built behind a SEPARATE flag `ARCADE_AI_STRIKE_MINION_ON` (coordinator decision, owner may overrule; also needs `MINIONS_ENABLED`); test `src/core/agents/scripted-ai/arcade-minion-strike.test.ts`. Go-live flip still open.
- Charge shove and area-attack kills of minions.
  - Progress 2026-12-23 ([minion-charge-area-kills-dark-1223](../done/minion-charge-area-kills-dark-1223.md)): dark `minionAreaHit` wired into the Charge arrival, super pulses and Fire Bomb / Moth blasts; test `src/core/sim/systems/arcade/trap-minion-area.test.ts`. Still open: Tidal Wave (needs a once-per-minion mark) and the Ember Flutter burst.
- Heroes map to rows (`MINION_HERO_ROWS`). Wispera's Mote Swarm row is built dark ([mote-swarm-rules-1224](../done/mote-swarm-rules-1224.md)); the live minions stay as they are. Left for Mote Swarm: look, words, balance measure, flip. Board-form summoning stays in epic AR-2.
- Still ignoring kind 6 before go-live: `trapToDouse` (`src/core/agents/scripted-ai/arcade-ai-trap.ts`) and `trapKindOf` (`src/core/sim/systems/arcade/trap.ts`).
  - Progress 2026-12-23 ([minion-kind6-trap-helpers-1223](../done/minion-kind6-trap-helpers-1223.md)): both already handle kind 6 correctly (no douse, never returned); pinned by unit tests, no source change.
- Settled 2026-12-24: one-off tithe; hero-to-row map; live minions stay on their own trap kinds; a benched owner's minion stays until expiry, KO or round reset; the name is Mote Swarm; the AI strike flag stays separate; one SIM_VERSION bump for both flags, after the AI super chain and Orbs flips.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

Checked against main (185b3c666) on 2026-12-23: the AI strike rule (a5d2952cd) and kind-6 helper pins (de0a6133a) are merged. Since the 2026-12-24 decisions the next slices are no longer blocked on them: the Mote Swarm look, words, measure and go-live.
