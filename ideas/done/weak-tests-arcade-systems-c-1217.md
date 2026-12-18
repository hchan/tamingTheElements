---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests, arcade systems slice c (files 21-30)

Weak `toBeGreaterThan(0)` assertions replaced with exact values (two identical runs each) in src/core/sim/systems/arcade/: over-time (hp equals maxHp), push-apart (width 80), round-match (dmgMult 1.1), run (runReadyAt 600), still-cast-dark (free dash vx 21), super-chain (maxTotal equals SUPER_COMBO_STUN_CAP_TICKS), super (132 / 132), supers (5, 173.8, 187, 33, 5), support-cleanse (200/201/200/200), tag (team cooldown 150). The `length > 0` loop-break lines in run, super, supers and tag are control flow, left.

Real production mutations (each reverted), failing a pinned line:
- death.ts `!isArcade` flip: round-match:69
- run.ts cooldown +1, stun.ts super cap +1, support.ts cooldown +1: failed those specs
- swap.ts tag cooldown +1: tag:289
- dash.ts speed +1: still-cast-dark:64
- cleanse.ts clearing the caster root: support-cleanse:60
- super.ts follow-up damage +1: supers:160, 202
- arcade-numbers.ts default super pm 1100: super:316, 327

No mutation found that kills: push-apart:133 (width is hero size data, the system cannot change it), over-time:187 (hp equals maxHp before any pulse), and supers:126/283/327 (not mutated).
