---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of fx, views and audio helper tests

Method as in mutation-probe-hud-status-guide-1216: one hand mutation per run (perl replace, reverted by `git checkout`), only the module's
test file run (core project). 38 mutations over hit-variety, sound-map, ability-smooth and pose-math. New cases are in hit-variety.test.ts,
ability-smooth.test.ts and pose-math.test.ts, each proved red with the mutation and green without.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| hit-variety | slope 0.0015, clamp 200, cycle `* 3`, offset 0.02, `amount \|\| 0`, n fallback | red x6 | |
| hit-variety | base rate 1.15 to 1.153 | green | base and slope pinned to 3 decimals |
| sound-map | winner `=== 0` to `<= 0`; swap duck; damage bus | red x3 | |
| ability-smooth | melee fade 60, min alpha 0.6, trail speed 6 and `>`, throwBlend `r <= 0` | red x5 | |
| ability-smooth | COLUMN_END_SCALE_Y 0.7 to 0.6 | green | scaleY is 0.7 at end of life |
| ability-smooth | SPIN_RAD_PER_MS | green | 1000 ms spins 12 rad |
| ability-smooth | SETTLE_SQUASH 0.1 to 0.2 | green | mid-settle sx and sy pinned |
| ability-smooth | PROCEDURAL_MELEE drops hoofCrash | green | set pinned |
| ability-smooth | pulseBump `age <= 0` to `< 0`, `>= PULSE_MS` to `>` | green x2 | none: equivalent (sin^2 is 0 at both ends) |
| pose-math | walkFrame `count <= 0`; TAG_IN_MIN_ALPHA; HEADINGS entry | red x3 | |
| pose-math | hurt strength 0.6 + 0.4 * power | green | hurt offset at power 0 and 1 |
| pose-math | hurt ramp `t * 8`; cast twist `3 * bell` | green x2 | rotation pinned at t 0.1 and mid cast |
| pose-math | POSE_MS victory 900; TELEPORT_PX; MOVE_OUT_TAU_MS | green x3 | constants pinned |
| pose-math | cast `t < 0.33` to `<=` | green | none: equivalent in practice (needs t exactly 0.33) |
| pose-math | `ageMs >= dur` to `>` | green | none: equivalent (every kind has zero effect at t = 1) |
