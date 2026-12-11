---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Minion foundation (split from archon-adept-summons slice A)

One `minion` trap-table kind with a `chase` flag, per-kind life and cooldown tables, summoner HP tithe as upkeep; no per-hero rows. Files: `src/core/data/arcade-traps.ts`, `src/core/sim/systems/arcade/trap.ts` (split a `trap-minion.ts`), `state.ts`. Needs a SIM_VERSION bump and golden re-record with a stated reason. Shares the sim slot with `signature-slot3-*` and `summon-temporary-minions`; do as one chain. Opus plans first. Design: `docs/design/action-bar-kits.md:57-66`.

## Progress 2026-12-11: dark foundation built (no SIM_VERSION bump, goldens untouched)

Landed dark: `TrapKind.minion` 6, `MINIONS_ENABLED = false`, `MinionRow` / `MINION_ROWS` / empty `MINION_HERO_ROWS` (`src/core/data/arcade-minions.ts`), `minionRowOf` (`trap-minion-row.ts`), `stepMinion` (`trap-minion.ts`), the trailing `minions` parameter on `castTrap`, `stepTraps`, `trapCooldownTicks` and `inTrapRecovery`, placeholder text 'Familiar', and `tests/repo/minion-foundation-dark.test.ts`. Stays in brainstorm; remaining work:

- Slice C: damage and upkeep rhythm (a minion deals no damage and costs only the one-off tithe today).
- Code that ignores kind 6 before go-live: `trapKindOf` (trap.ts), `src/core/agents/scripted-ai/arcade-ai-trap.ts` (~157), `src/core/sim/view.ts` (~358), `src/game/fx/trap-life-pips.ts` (~26), `src/core/agents/observation.ts` (~451-468), the trap painters (the projectile and melee hooks landed dark in minion-ai-hits-dark).
- Owner decisions: tithe one-off vs drain; hero-to-row map vs a kind range; whether the six dark kinds move onto rows; benched owner in tag modes; the placeholder name; the go-live SIM_VERSION flip.
