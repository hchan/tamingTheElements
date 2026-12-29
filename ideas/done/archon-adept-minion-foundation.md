---
status: done
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Minion foundation (split from archon-adept-summons slice A)

One `minion` trap-table kind with a `chase` flag, per-kind life and cooldown tables, summoner HP tithe as upkeep; no per-hero rows. Design: `docs/design/action-bar-kits.md:57-66`. Shares the sim slot with `signature-slot3-*` and `summon-temporary-minions`; do as one chain.

Live since 2026-12-27 (SIM_VERSION 184) for Wispera's Mote Swarm; every other hero keeps its own trap. Rules: [mote-swarm-rules-1224](../done/mote-swarm-rules-1224.md); words: [archon-adept-minion-foundation-trap-words](../done/archon-adept-minion-foundation-trap-words.md); AI and hits: [archon-adept-minion-ai-and-hits](../done/archon-adept-minion-ai-and-hits.md); play check: [mote-swarm-prelive-play-check-1224](../done/mote-swarm-prelive-play-check-1224.md).

## Outcome

Done 2026-12-29: `MINION_AREA_HITS_ON` (`src/core/data/arcade-minions.ts`) is true, shipped inside SIM_VERSION 192 (no bump of its own).

- Tidal Wave damages a foe minion once per wave, by the wave's own hit damage. The once-only mark is one bit per trap slot in the wave entity's `rollMark`, so no state layout change. A wave that hits the hero is spent, as before, so it never reaches a minion behind the hero.
- The Ember Flutter burst (full, and the half burst of a popped one) damages a foe minion by the burst's damage, once. As with the Fire Bomb blast on a minion, terrain cover does not shield it.
- The Mote Swarm help line and the three design tables say so.

Tests: `src/core/sim/systems/arcade/trap-minion-spells.test.ts` (runs with the shipped value; its `ships on` test fails if the switch goes off), `src/core/data/text-ids-mote-swarm.test.ts`. All golden replays verify unchanged (no fixture has Wispera).

Measured 1v1 (64 seeds, seed 1, Wispera's 1472 fights): Wispera 42.05 % off, 41.71 % on (-0.34 pp); largest move of any other hero 0.14 pp (Fiara, Ishimi, Abyssor).

Measured 2v2 (64 seeds, seed 1, all 17664 matches): Wispera 52.7 % off and on; largest move of any hero 0.2 pp (Hyalia, Umbrel); no stalemates or timeouts either way. The control was the SIM_VERSION 192 run with the switch off.

Board-form summoning is not part of this idea; it stays in epic AR-2.

## Settled 2026-12-24

One-off tithe with no upkeep drain; hero-to-row map (`MINION_HERO_ROWS`); live minions stay on their own trap kinds; a benched owner's minion stays until expiry, KO or round reset; the name is Mote Swarm. Snag does not hold a minion: kept as designed (2026-12-27).

## Progress 2026-12-27 (go-live)

`MINIONS_ENABLED` and `ARCADE_AI_STRIKE_MINION_ON` are on, SIM_VERSION 184. Measured first with 64 seeds: biggest move 0.8 pp in 1v1 and 1.7 pp in 2v2 (Curomo +1.7, Umbrel -1.5, Wispera -1.0), limit 5.0, no timeouts in 2v2. No golden fixture has Wispera in it, so all 17 changed only in the simVersion header. Tests: `src/core/sim/systems/arcade/trap-minion.test.ts`, `src/core/agents/scripted-ai/arcade-kit-usage.test.ts`, `tests/repo/minion-foundation-dark.test.ts`.

The 8-seed 2v2 baseline moved Umbrel -9.8, Cyclonius -6.0 and Hyalia -6.0; that is sample noise, not balance. The team-bot rock fix recorded with it
(`team-ai-walks-into-rock-1227`) was measured on 64 seeds (17,664 matches): biggest move 1.4 pp, Cyclonius 43.3 to 43.3, Hyalia 52.1 to 50.7. The baseline
commit's message says the fix has no 64-seed measurement; that is out of date.
