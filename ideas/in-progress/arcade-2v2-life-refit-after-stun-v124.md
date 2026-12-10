---
status: in-progress
added: 2026-11-29
size: S
sim: yes
priority: medium
---
# Re-fit the Arcade 2v2 life table after the stun retune (SIM_VERSION 124)

After the stun caps (60/66) and the Snag refusal above 36 combo stun, `balance:compare` (8 seeds, noisy) puts the 2v2 spread at 37.0 to 64.9 %, outside the 42.4 to 58.4 target (morblass 37.0, glimmaw 64.9). Moves over 5 pp: abyssor +6.5, brazgor +5.4, ishimi -5.5, morblass -5.9, treenoc -6.5.

Do: re-fit `ARCADE_2V2_LIFE_PM` with more seeds (not 8), rerun `balance:compare`, record baselines with the reason "2v2 life re-fit after stun retune". Sim slot: one sim brief at a time.

Note (SIM_VERSION 127, arcade-retune-after-push-apart): the v126 push-apart left abyssor 2v2 at 65.2 % (band .35-.65, `it.fails` in tests/repo/balance-gate.test.ts). SIM 127 retuned 1v1 life only with exact 2v2 offsets, so 2v2 and 3v3 team life are bit-identical; start this refit from the v127 numbers and switch that `it.fails` back to `it`.
