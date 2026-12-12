---
status: done
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Minion AI use and hit/Snag rules (split from archon-adept-summons slice C)

Blocked on `archon-adept-minion-foundation`. AI usage rule for minions, minions can be hit or Snagged, then per-hero rows one element family per batch (`docs/design/action-bar-kits.md:120`). Board-form summoning stays in epic AR-2.

## Progress 2026-12-11 (minion-ai-hits-dark, dark, SIM_VERSION still 155)

Done: minion hp in `MinionRow`, `armAt = -hp` on arming, `minionBlocks` and `minionMeleeHit` hooks, AI rule `minionPlantWanted` plus the `canPlant` hp floor and `trapOnStep` ignoring a foe minion. Stays in brainstorm.

Deferred: Snag hold (T2, owner choice), `trapKindOf` (trap.ts:58), `trapToDouse` (arcade-ai-trap.ts:157) plus douseTraps/douseMoths, view.ts:358 row cooldown, trap-life-pips.ts:26 (shared fx file), painters, minion hp in TrapView, AI attacking foe minions, damage/upkeep slice C, Charge shove, area-attack kills.

Owner decisions: Snag damage-only, hold or destroy; shots blocked vs pass-through; AI gate map vs separate flag; AI hp floor and distance numbers; tithe vs drain; the hero row map; the name 'Familiar'; the go-live SIM_VERSION bump.

Done 2026-12-12: merged into archon-adept-minion-foundation.
