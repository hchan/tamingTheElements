---
status: done
priority: high
added: 2026-12-23
class: process
size: S
sim: no
---

# Move idle-aura, move-backward, hero-scale, pseudo3d-hero-effects, trap-art assertions to unit tests

## Problem

Testing Trophy slice for the 30 min e2e goal: five specs (idle-aura, move-backward, hero-scale, pseudo3d-hero-effects, trap-art) spend their time on assertions that are pure view-model or sim data. Earlier trim attempts (ideas/done/e2e-30min-trim-*) cut boots but kept every assertion; this audits each assertion against existing unit tests.

## Proposed fix

Two new unit tests close the only gaps found: `src/game/fx/idle-aura-visibility.test.ts` (pixel-visibility floor becomes a floor on part count, size x size x alpha area and line segments per element) and `src/core/sim/systems/arcade/trap-art-moth-timeline.test.ts` (Fiara with withSummons lays kind 5, arming then armed; flag off lays the Fire Bomb). A follow-up WP (owner of tests/e2e) deletes or trims the specs per the verdicts below.

## Test

Both new files fail when the pinned code is broken: `count()` in idle-aura-look.ts scaled by 0.3 fails all 4 visibility tests; the summons check in trap.ts made false fails the moth test.

## Outcome

| spec | assertion | pinned by | verdict |
|---|---|---|---|
| idle-aura | heroes carry the race element, parts > 0 and under cap, parts+segs > 0, not reduced, not high contrast | src/game/fx/idle-aura-view-heroes.test.ts:56 | deletable part |
| idle-aura | fire: hero not dimmed (dim 1), front layer > 0 | idle-aura-view-heroes.test.ts:81 (dim 0.4 with status :91) | deletable part |
| idle-aura | age grows after 20 ticks | idle-aura-view-heroes.test.ts:56 (age0 + 20) | deletable part |
| idle-aura | pixels: changed > 2500 px and mean change > 40 vs hidden | NEW src/game/fx/idle-aura-visibility.test.ts (parts, area, segs floors per element); hide toggle: idle-aura-view-state.test.ts:39 | pixel read is the only thing a browser adds: keep one fire journey test (sindarosa), drop the 3 other races and the rotation |
| idle-aura | no page errors | wiring | stays in the journey test |
| move-backward | walk order reversed while backing (pax) | src/game/views/pose-layer-sheets.test.ts:111 | deletable |
| move-backward | back blend > 0.9 and rotation < 0 | pose-layer-sheets.test.ts:147, :156 | deletable |
| move-backward | walking toward the foe is forward, back < 0.05 | pose-layer-sheets.test.ts:116 | deletable |
| move-backward | reduced motion: still reversed, rotation 0 | pose-layer-sheets.test.ts:128 | deletable |
| move-backward | backing rule agrees with sim | src/game/views/locomotion.test.ts:119 | deletable |
| move-backward | verdict | all five pinned | **deletable** (needs the removed-assertions registry edit by the e2e owner) |
| hero-scale | hero >= 18% of picture height at close framing | src/game/views/hero-scale.test.ts:105 (constants :112) | deletable part; the live camera reaching zoom > 0.9 is wiring |
| hero-scale | pinned at either wall: drawn box inside 0..1920, lean seen | hero-scale.test.ts:38-89 (boxSpanX, clampSpanX), :117 (wallSettleX) | deletable |
| hero-scale | verdict | | **deletable** (camera zoom wiring is also covered by the camera tests; spill clamp is pure math) |
| pseudo3d | super: no shade at rest, depth >= 0.9 and shade on, off again | src/game/views/pose-layer-shade-wiring.test.ts:15, :21 | deletable |
| pseudo3d | turn flip: shade on, flipX changes | pose-layer-shade-wiring.test.ts:49 | deletable |
| pseudo3d | freeze break: crack counted, frost shards | src/game/fx/cc-fx-parts.test.ts:264, src/game/fx/cc-view.paths.test.ts:99 | deletable |
| pseudo3d | lunge moves hero > 4 px, afterimages | src/core/data/abilities-c.test.ts:84 (Tusk Gore 180 px), src/game/views/pose-anim.test.ts:26, pose-layer-finish.test.ts:37 | deletable |
| pseudo3d | verdict | shots are SHOT_DIR only and assert nothing | **deletable** |
| trap-art | hero of each element lays kind 3/2/4, arming 14 ticks, armed 30 ticks on | src/core/sim/systems/arcade/trap-art-timeline.test.ts:44 | deletable |
| trap-art | wall traps at x 0 and 1864; decal, ring, label on screen | trap-art-timeline.test.ts:57, src/game/fx/trap-view.test.ts:70, trap-fx.test.ts:72, :104 | deletable |
| trap-art | label says "arming" then not | src/game/fx/trap-fx.test.ts:7 | deletable |
| trap-art | Ember Moth kind 5 arming then armed (summons) | NEW src/core/sim/systems/arcade/trap-art-moth-timeline.test.ts; painter trap-paint-moth.test.ts:103 | deletable |
| trap-art | World Tour lead hero traps appear as decals (traps().length > 0) | wiring (tour start, key, cast) | trim to one journey test: the World Tour decal test; delete the other 6 |

Verdict summary: move-backward, hero-scale and pseudo3d-hero-effects deletable; trap-art trim to the World Tour test; idle-aura trim to one fire (sindarosa) pixel-visibility journey test. Estimated serial time saved from the recorded durations: about 600 of 978 s (the recorded figures are stale; measured today: trap-art 56 s, pseudo3d 74 s, move-backward 17 s, hero-scale 88 s, idle-aura about 400 s).

Failing without the change: yes for both new files (see Test).
