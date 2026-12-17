---
status: in-progress
added: 2026-12-16
priority: medium
sim: yes
size: L
---

# Assist is hittable (S9 of the assist chain, see [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md))

While a team's assist is entering or staying, the assistant is a second hurtbox for the other team's melee and projectiles.

## Rules
- Damage = normal Arcade hit amount (no combo scaling) x `ASSIST_HIT_TAKEN_PM = 1500` (in `data/arcade-assist.ts`); x1.5 applied last, before the floor.
- Removed HP = `min(amount, hp - 1)` (1 HP floor, like `OT_DOT_FLOOR_HP`).
- Emit `damage`, then `endAssist(..., AssistEnd.hit)` (exists, `data/arcade.ts:136`).
- No stun, combo, knockback, hit-stop or riders. Attacker team gains meter; assistant team none.
- Defaults decided: melee and projectiles only (supers, traps, hazards, charge, clash, apocalypse excluded; apocalypse keeps its own rule); assistant cannot guard or parry, Bubble n/a; Snag = damage only, no root, assist ends; DoTs keep ticking with the floor and do not end the assist; translucent or invulnerable assistant is not hit and the assist does not end; no new event kind; rest heal may restore HP after the assist.

## Hot spots
`projectile.ts:313-347` (target pick; the `continue` at :314 must not skip the assistant check; skip `onProjectileHit`), `melee.ts:253-261`, `arcade/hit.ts:123-153` (damage chain), `arcade/meter.ts:58`, `arcade/assist-phase.ts` (keep import-light; use `assistantOf`, O(1)), `death.ts:28-41` (a KO-swapped assistant must not be hit twice: require alive, benched, not dead), `rest.ts:38`, `over-time.ts:147`.

## Tasks
- T1 (S): extract `arcadeHitAmount(...)` from `hit.ts:123-153`, hash-neutral (same float op order; goldens byte-identical). New `hit-amount.test.ts` with plain, super, trap and guarded-chip cases.
- T2 (M, Opus build, depends on T1): new `arcade/assist-hit.ts` (`enemyAssistant`, `hitAssistant`); edits to `projectile.ts`, `melee.ts`, `events.ts` doc comment; `assist-hit.test.ts` (projectile and melee 1.5x with floor, ends with reason hit, hit while entering = no assistCast, attacker meter up, no stun/combo/knockback, active hero hit first, translucent not hit, KO-swapped not hit twice, flag-off no hits); FUN-DESIGN 2.31b line. SIM_VERSION stays 166. determinism-reviewer pass.
- T3 (S): view and observation show end reason `hit` (in progress, see assist-hit-t3-view-end-reason).

## Risks
Reordering float ops in T1 shifts hashes; benched heroes keep w/h so check explicitly; HUD consumers of `damage` see a benched target.

## Progress
- T1 done 2026-12-16: `arcadeHitAmount` and `isTrapDef` extracted in `arcade/hit.ts`, hash-neutral, `hit-amount.test.ts` added.
- T2 done 2026-12-17 (dark, flag yAssist): `arcade/assist-hit.ts` (`enemyAssistant`, `hitAssistant`, `shotHitsAssistant`) wired into `projectile.ts` and `melee.ts`; `assist-hit.test.ts`; FUN-DESIGN 2.31b line. Uses the existing `ASSIST_DAMAGE_TAKEN_PM` (the `ASSIST_HIT_TAKEN_PM` name above was never added). SIM_VERSION 166, goldens unchanged. T3 open.
- T3 2026-12-17: in progress; `assistEndName` added, see assist-hit-t3-view-end-reason.
