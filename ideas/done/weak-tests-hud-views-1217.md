---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests: hud and views

Pinned exact values (each run twice, stable) in:
- hud/swap-notice.test.ts (alpha 0.5, SWAP_BUSY_TICKS 3), tag-fx.test.ts (core 0.7), tag-out-fx.test.ts (dx 61.25, alpha 0.03), tag-view-draw.test.ts (3 dash lines)
- views/cc-pose.test.ts (stagger rot 6, rise mid rot 37.5), character-view.test.ts (washAlpha 0.38), pose-cc.test.ts (83), pose-depth-state.test.ts (z 0.2340716571), pose-ghosts.test.ts (angle 70), pose-layer-consts.test.ts ([140, 25, 1500, 16]), pose-layer-melee.test.ts (held 32)

Real reverted mutations killed each pin (tag-view-draw dash `[5,3]`->`[5,2]`, cc-pose REDUCED_TILT, rise smoothstep, CC_DOWNED_ROT/OY, KO_MS, HURRICANE_REPEAT_MS, FLASH_WASH_ALPHA, SWAP_BUSY_TICKS, flashPose core, tagOutPose slide, stepDepth dt). pose-depth-state: no check beyond one mutation. No mutation found for pose-layer-melee via poseHoldMs; killed via HURRICANE_REPEAT_MS.

Left as is:
- hud/status-labels.test.ts: label length > 0 over every StatusId (content varies with new statuses; no mutation, nothing pinned)
- hud/tag-fx.test.ts line 174: glintW > 0 swept over ticks (varies by tick)
- views/character-view.test.ts: MAP_SPRITES up/down frame counts (art batches change them)
- views/locomotion.test.ts: mean rot > 0 per gait style (varies per creature gait data; no mutation)
- views/pose-layer-consts.test.ts: now exact; hud/ and the other views files beyond the first 8 not scanned
