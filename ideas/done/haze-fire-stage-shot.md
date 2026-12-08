---
status: done
added: 2026-11-30
---
# Look at the fire-stage heat-haze screenshot

Parent: [dynamic-weather-during-match](../brainstorm/dynamic-weather-during-match.md) (lists this open).

A previous builder's run of `tests/e2e/ambient-overlays-stages.spec.ts` got exit 94 (transient ssh failure) so nobody has seen the fire-stage haze shot. Run it with `SHOT_DIR=.scratch/haze`, check the fire-stage terrain check passes, and judge the PNG: grim, desaturated, textured, element-themed, not cartoony. Record the verdict below; no art or sim change.

## Verdict
Run 2026-11-30: `e2e ran on: PC (job 20261130-160020-short-32efe6, short lane) -> exit 0`; 4 passed, including "fire stage: every weather overlay draws" (the fire-stage terrain check). Shots: `.scratch/haze/ambient-stage-fire-heatHaze.png` (haze) and `.scratch/haze/ambient-stage-fire.png` (baseline), 28 ambient-stage-*.png in all.

Judgement: PASS, no fix needed. The haze is a warm, desaturated amber-brown veil with drifting grey-orange ember flecks over the cracked basalt. The lava cracks fade to faint seams, so the terrain reads as textured, scorched rock rather than glowing cartoon lava, and the fighters and trap markers stay readable. Element-themed (fire/ash), grim, not cartoony. Minor note only: the veil flattens the lava crack contrast a little; acceptable for a transient weather overlay.
