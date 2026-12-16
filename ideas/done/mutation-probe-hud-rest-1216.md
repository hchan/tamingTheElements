---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of the remaining hud helper tests

Method as in mutation-probe-hud-ui-1216: one hand mutation (perl replace, reverted by `git checkout`), only the module's test file run
(`vitest run --project core`). 38 mutations over 5 modules; tests extended beside each module. Every new case was proved red under its
mutation and green without it.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| cut-numbers | `bottom > band.top` to `>=`| red | |
| cut-numbers | CUT_NUMBER_ALPHA 0.12 to 0.2 | green | alpha pinned to 0.12 |
| combo-cut | origin term dropped; chip `y + h` to `y`; `top < band.bottom` to `<=` | red x3 | |
| combo-cut | `top + displayHeight` to `top` | green | box 150..250 hides, chip taller than the band hides |
| stun-line | `ticks > 0` to `>= 0`; `?? 0` to `?? 1`; drop `hasTag &&`; STUN prefix | red x4 | |
| meter-math | label bars===0; MAX test; label gap 3 to 2; flash `<` to `<=`; flash alpha; glow period; fillPercent max(v,0); floor | red x8 | |
| meter-math | segment `full` as `part >= BAR - 1` | green | one unit short of a bar is not full |
| meter-math | halo alpha 0.24 to 0.25 | green | breathe 1 gives 0.14, 0.24, 0.38 |
| meter-math | readyGlow `t < 0.5` to `<=` | green | none: equivalent (both give 1 at t = 0.5) |
| damage-number-math | numberLabel `> 0` to `>= 0`; comboAlpha 300; numberHeld `<=` | red x3 | |
| damage-number-math | comboScale `1 - t*t` to `1 - t` | green | mid-pop scale 1 + 0.3 * 0.75 |
| damage-number-math | clamp narrow-frame centre; action-bar floor 88; slide `>` to `>=`; `x < centre` to `<=` | green x4 | narrow frame, floor, slide edge, dead-centre cases |
| damage-number-math | clearOfPops tie direction | green | tie toward the centre from both sides |
| damage-number-math | numberAlpha `<=` to `<`; comboScale `pop >=` to `>` | green | none: equivalent (both give 1 at the edge) |
| damage-number-math | clearOfPops passes 3 to 1 | green | none: the final lift loop reaches the same spot; left unpinned |
