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

- Tidal Wave does no damage to a minion (needs a once-per-minion mark).
- The Ember Flutter burst does no damage to a minion.
- Snag does not hold a minion (T2, owner choice).

Board-form summoning is not part of this idea; it stays in epic AR-2.

## Settled 2026-12-24

One-off tithe with no upkeep drain; hero-to-row map (`MINION_HERO_ROWS`); live minions stay on their own trap kinds; a benched owner's minion stays until expiry, KO or round reset; the name is Mote Swarm.

## Progress 2026-12-27 (go-live)

`MINIONS_ENABLED` and `ARCADE_AI_STRIKE_MINION_ON` are on, SIM_VERSION 184. Measured first with 64 seeds: biggest move 0.8 pp in 1v1 and 1.7 pp in 2v2 (Curomo +1.7, Umbrel -1.5, Wispera -1.0), limit 5.0, no timeouts in 2v2. No golden fixture has Wispera in it, so all 17 changed only in the simVersion header. Tests: `src/core/sim/systems/arcade/trap-minion.test.ts`, `src/core/agents/scripted-ai/arcade-kit-usage.test.ts`, `tests/repo/minion-foundation-dark.test.ts`.

This idea stays open only for the list above.
