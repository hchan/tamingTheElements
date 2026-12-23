---
status: done
added: 2026-12-23
priority: medium
size: S
sim: dark
class: balance
parent: mvc-super-jump-per-hero-dark-1223
---
# Rokcore super jump: find a lever other than cooldown (dark)

With super jump on at Hard (SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON flipped locally), rokcore sits about -10 pp vs the baseline, and the per-hero cooldown 300/240/200 barely moves it (-10.4/-10.1/-9.3). Try reach or recovery or the AI trigger instead, as a per-hero override like the cooldown one. GO only if no hero moves 5 pp or more and rokcore gains 3 pp or more over the cooldown-only result.

## Outcome

Pick: landing recovery, not reach. Rokcore's speed (7) is mid-roster so its jump reach is not unusual, and the AI fires the jump at a fixed 300-540 px range whatever the hero; the recovery (SUPER_JUMP_RECOVERY_TICKS 24, `dashRecoveryTicks` in stun.ts) is the window in which a landed heavy hero is punished. Code (dark, flag off, byte-identical for every hero without an entry): `SUPER_JUMP_RECOVERY_OVERRIDE_TICKS` (rokcore: 12) and `superJumpRecoveryTicks(defId)` in `src/core/data/arcade-super-jump.ts`, read in `src/core/sim/systems/arcade/stun.ts`. Test: `tests/repo/super-jump-per-hero-dark.test.ts` (recovery describe block; the applied-by-dash case fails with stun.ts reverted to main).

Measurements (SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON flipped locally, reverted), `pnpm balance:compare --ruleset arcade --roster full --ai-level hard`, 16 seeds, rokcore cooldown 240, one run each (estimates):

| rokcore recovery | rokcore | beyond 5 pp | worst others | GO/NO-GO |
|---|---|---|---|---|
| 24 (cooldown 240 only) | -10.1 | 6 of 24 | zephra -7.3, ishimi +6.2, abyssor +6.0, lavax -5.4 | NO-GO |
| 12 | -3.6 (+6.5 over cooldown-only) | 5 of 24 | zephra -8.1, abyssor +6.0, lavax -5.7, morblass -5.7, ishimi +5.4 | NO-GO |
| 6 | -7.4 (+2.7) | 5 of 24 | zephra -7.8, ishimi +6.0, lavax -6.5, morblass -5.1 | NO-GO |

Finding: recovery 12 meets the rokcore bar (+6.5 pp) but the 6 run is non-monotone (-7.4), so single-run noise is several pp, and the GO bar fails anyway because zephra, abyssor, lavax, morblass and ishimi sit past 5 pp whatever rokcore does (they are not rokcore-lever heroes). Do not flip SUPER_JUMP_ENABLED. Next: the other heroes need their own lever or the AI trigger needs to be gentler globally.
