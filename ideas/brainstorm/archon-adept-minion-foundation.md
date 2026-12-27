---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Minion foundation (split from archon-adept-summons slice A)

One `minion` trap-table kind with a `chase` flag, per-kind life and cooldown tables, summoner HP tithe as upkeep; no per-hero rows. Design: `docs/design/action-bar-kits.md:57-66`. Shares the sim slot with `signature-slot3-*` and `summon-temporary-minions`; do as one chain.

Live since 2026-12-27 (SIM_VERSION 184) for Wispera's Mote Swarm; every other hero keeps its own trap. Rules: [mote-swarm-rules-1224](../done/mote-swarm-rules-1224.md); words: [archon-adept-minion-foundation-trap-words](../done/archon-adept-minion-foundation-trap-words.md); AI and hits: [archon-adept-minion-ai-and-hits](../done/archon-adept-minion-ai-and-hits.md); play check: [mote-swarm-prelive-play-check-1224](../done/mote-swarm-prelive-play-check-1224.md).

## OPEN

Only the switch-on below.

## Built, switched off (2026-12-27)

`MINION_AREA_HITS_ON` (`src/core/data/arcade-minions.ts`, false). While it is off the player line and the design tables still hold as written.

- Tidal Wave damages a foe minion once per wave, by the wave's own hit damage. The once-only mark is one bit per trap slot in the wave entity's `rollMark`, so no state layout change. A wave that hits the hero is spent, as before, so it never reaches a minion behind the hero.
- The Ember Flutter burst (full, and the half burst of a popped one) damages a foe minion by the burst's damage, once. As with the Fire Bomb blast on a minion, terrain cover does not shield it.

Tests: `src/core/sim/systems/arcade/trap-minion-spells.test.ts`.

Switch-on steps:

1. Set `MINION_AREA_HITS_ON` true and remove its row in `docs/design/dark-flags.md`.
2. Bump `SIM_VERSION`, with its note.
3. Re-record goldens and baselines, with the reason in the commit.
4. Fix the words that say a Tidal Wave passes over it (`MOTE_SWARM_EFFECT` in `src/core/data/text-ids.ts` and its test) and the design tables (`docs/design/action-bar-hero-kits.md`, `docs/design/action-bar-kits.md`, `docs/design/signature-traps.md`).
5. Measure Wispera on 64 seeds in 1v1 and 2v2 against a switched-off control (before the flip ships).

Board-form summoning is not part of this idea; it stays in epic AR-2.

## Settled 2026-12-24

One-off tithe with no upkeep drain; hero-to-row map (`MINION_HERO_ROWS`); live minions stay on their own trap kinds; a benched owner's minion stays until expiry, KO or round reset; the name is Mote Swarm. Snag does not hold a minion: kept as designed (2026-12-27).

## Progress 2026-12-27 (go-live)

`MINIONS_ENABLED` and `ARCADE_AI_STRIKE_MINION_ON` are on, SIM_VERSION 184. Measured first with 64 seeds: biggest move 0.8 pp in 1v1 and 1.7 pp in 2v2 (Curomo +1.7, Umbrel -1.5, Wispera -1.0), limit 5.0, no timeouts in 2v2. No golden fixture has Wispera in it, so all 17 changed only in the simVersion header. Tests: `src/core/sim/systems/arcade/trap-minion.test.ts`, `src/core/agents/scripted-ai/arcade-kit-usage.test.ts`, `tests/repo/minion-foundation-dark.test.ts`.

The 8-seed 2v2 baseline moved Umbrel -9.8, Cyclonius -6.0 and Hyalia -6.0; that is sample noise, not balance. The team-bot rock fix recorded with it
(`team-ai-walks-into-rock-1227`) was measured on 64 seeds (17,664 matches): biggest move 1.4 pp, Cyclonius 43.3 to 43.3, Hyalia 52.1 to 50.7. The baseline
commit's message says the fix has no 64-seed measurement; that is out of date.

This idea stays open only for the list above.
