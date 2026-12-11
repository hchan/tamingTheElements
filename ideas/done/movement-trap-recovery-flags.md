---
status: done
added: 2026-12-10
---

# movement.ts trap recovery reads the dark trap flags

Brief premise: `movement.ts` calls `inTrapRecovery(s, id)` with default flags, so a live match with a dark trap flag on would use the wrong lock.
Finding: the defaults are the flag constants themselves (`thorn = GNARLROOT_ENABLED`, `flags = {}` falls back to each kind's `on` constant in
`TRAP_KIND_COOLDOWNS`), and `castTrap`/`stepTraps` read the same constants by default, so the lock already matches the planted trap's cooldown
whenever a flag is on. No production change was needed: `movement.ts` is untouched, no SIM_VERSION bump, goldens unchanged.

What was missing was a match-level proof. `src/core/agents/scripted-ai/arcade-gnarl-lock-match.test.ts` flips `GNARLROOT_ENABLED` with `vi.mock`
(all sim modules see it) and shows in a stepped duel that the planter cannot walk for TRAP_CAST_TICKS after planting and the AI kite is free once
the sapling arms, without clearing `trapReadyAt`. With `movement.ts` temporarily forced to `inTrapRecovery(s, id, false)` it fails:
`AssertionError: expected 228 to be less than 178`.

Gap left: `inTrapRecovery` ignores the trap kind (Lavax with `withSummons` plants a Moth but is treated as Lava), as `trapCooldownTicks` already documents.
