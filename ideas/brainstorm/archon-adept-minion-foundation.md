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

## Shipped (from ai-and-hits, minion-ai-hits-dark, 2026-12-11, dark, SIM_VERSION still 155)

Minion hp in `MinionRow`, `armAt = -hp` on arming, `minionBlocks` and `minionMeleeHit` hooks (projectile and melee), AI rule `minionPlantWanted` plus the `canPlant` hp floor, and `trapOnStep` ignoring a foe minion.

## OPEN (each item once)

- Slice C: damage and upkeep rhythm (a minion deals no damage and costs only the one-off tithe today).
- Code that ignores kind 6 before go-live (checked 2026-12-20): `trapKindOf` (`src/core/sim/systems/arcade/trap.ts:60`, returns only 1..4 or the stage kind, never 6; `castTrap` sets `TrapKind.minion` itself at `trap.ts:161`); `trapToDouse` (`src/core/agents/scripted-ai/arcade-ai-trap.ts:151`, line 157 tests only puddle and gust; douseTraps `trap.ts:518` and douseMoths `trap.ts:427` are sim-side); `src/core/sim/view.ts:385-386` (trap slot row cooldown is the single `TRAP_COOLDOWN_TICKS`, not per kind); `src/game/fx/trap-life-pips.ts` (done 2026-12-12: `pipFractions` skips a kind with no `TRAP_LIFE_TICKS` entry, test in trap-life-pips.test.ts; `trap-view.ts` and `trap-paint.ts` already fall back safely on kind 6); `src/core/agents/observation.ts:468-484` (`trapsOf` passes kind 6 through with no minion hp); the trap painters (done 2026-12-12: `paintTrap` returns false and draws nothing for kind 6, pinned by `trap-paint.test.ts`; `trap-view.ts` passes it through); minion hp in TrapView.
- Snag hold on minions (T2, owner choice).
- AI attacking foe minions.
- Charge shove and area-attack kills of minions.
- Per-hero rows, one element family per batch (`docs/design/action-bar-kits.md:120`); board-form summoning stays in epic AR-2.
- Owner decisions: tithe one-off vs drain; hero-to-row map vs a kind range (the hero row map); whether the six dark kinds move onto rows; benched owner in tag modes; the placeholder name ('Familiar'); the go-live SIM_VERSION flip; Snag damage-only, hold or destroy; shots blocked vs pass-through; AI gate map vs separate flag; AI hp floor and distance numbers.

## Merged from archon-adept-minion-ai-and-hits (2026-12-12)

Split from archon-adept-summons slice C (added 2026-11-30, sim yes, size S, medium). It waited on the same owner decisions and go-live bump, so it is folded here; its shipped and open lists are above. Moved to done/.


- 2026-12-12: trap painters ticked off the kind 6 list (see above); remaining open items unchanged.
- 2026-12-18: Slice C first part landed dark (archon-minion-strike-dark, ideas/done): `MinionRow.damage` and `strikeEvery`, pure `minionStrikeDue` in `trap-minion.ts`, not wired into `stepMinion`, no SIM_VERSION bump. Upkeep rhythm and wiring the strike stay open.
- 2026-12-22: Slice C strike wired dark: `stepMinion` now calls `minionStrikeDue` and a foe in reach (minion box plus TRAP_TRIGGER_PX) takes `MinionRow.damage` via `applyArcadeHit` every `strikeEvery` ticks after arming (test in trap-minion.test.ts). `MINIONS_ENABLED` still false, no SIM_VERSION bump, goldens untouched. Upkeep rhythm still open.
- 2026-12-22: two items of the "Code that ignores kind 6" list done dark: `view.ts` trap slot cooldown now goes through `trapCooldownTicks` (new optional `minions` argument on `createRenderView`, default `MINIONS_DEFAULT`), and `trapsOf` in `observation.ts` adds optional `minionHp` (from `armAt = -hp`, armed kind 6 only) to `TrapView`. Test: `src/core/sim/view-minion-dark.test.ts`. `MINIONS_ENABLED` still false, no SIM_VERSION bump, goldens untouched.
