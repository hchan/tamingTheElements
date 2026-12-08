---
status: idea
added: 2026-11-29
size: S
sim: yes
priority: medium
---
# Re-fit the Arcade 2v2 life table after the stun retune (SIM_VERSION 124)

After the stun caps (60/66) and the Snag refusal above 36 combo stun, `balance:compare` (8 seeds, noisy) puts the 2v2 spread at 37.0 to 64.9 %, outside the 42.4 to 58.4 target (morblass 37.0, glimmaw 64.9). Moves over 5 pp: abyssor +6.5, brazgor +5.4, ishimi -5.5, morblass -5.9, treenoc -6.5.

Do: re-fit `ARCADE_2V2_LIFE_PM` with more seeds (not 8), rerun `balance:compare`, record baselines with the reason "2v2 life re-fit after stun retune". Sim slot: one sim brief at a time.
