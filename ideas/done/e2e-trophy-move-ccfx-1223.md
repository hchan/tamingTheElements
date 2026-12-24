---
status: done
priority: high
added: 2026-12-23
---

# Move cc-fx, ability-fx, callout and cast-tint e2e checks to unit tests

Progress: 2026-12-23 builder wrote 4 new test files plus 2 appended blocks and mapped every assertion (see Outcome); e2e specs are left for the other builder to delete.

## Problem

tests/e2e/cc-fx.spec.ts (51 s), ability-fx.spec.ts (50 s), cc-fx-shot.spec.ts (25 s), callout-pop-lanes.spec.ts (20 s) and cast-tint.spec.ts (9 s) check logic that is not a journey (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change.

## Test

See the Outcome table.

## Outcome

New tests: src/game/fx/cc-view.paths.test.ts, src/game/fx/ability-aura-view.snag.test.ts, src/game/views/cc-pose.rise.test.ts, plus appended blocks in src/game/fx/super-burst.test.ts and src/game/fx/pop-lanes.test.ts. Each was shown to fail with the pinned logic broken (mireLeft read, lash push, rise easing, earth shape, ceiling floor, tornado gust, dazed bit, crack release) and restored.

| Spec assertion | Covered by |
| --- | --- |
| cc-fx: Puddle under foe gives the mired look with parts | src/game/fx/cc-view.paths.test.ts "a mired foe (Puddle)"; kind from mireLeft: cc-fx.test.ts:54; mired globs: cc-fx-parts.test.ts:137 |
| cc-fx: stun of 40+ ticks gives a look (Tornado gust bands) | cc-view.paths.test.ts "a stun of 40 or more ticks" and "a Tornado hit ... gust"; cc-fx.test.ts:117 |
| cc-fx: Tornado hit with cc flag gives dazed motes | cc-view.paths.test.ts "a dazed status"; cc-fx.test.ts:245 (6 dazed parts); sim: src/core/sim/systems/arcade/cc-daze.test.ts |
| cc-fx: Classic Tornado freeze cracks on release | cc-view.paths.test.ts "a freeze that lets go"; release beat cc-fx.test.ts:219-239 |
| cc-fx: reduced motion paints equal parts across two steps | cc-view.paths.test.ts "reduced motion paints the same parts"; cc-fx-parts.test.ts:97 |
| cc-fx: no page errors, settled | page-level smoke, no unit equivalent |
| cc-fx-shot: each hard CC draws its own kind, baseline none | cc-view.test.ts:84 (statuses 10-13 to kinds and releases); cc-fx.test.ts:222; status read cc-view-status.test.ts:7 |
| cc-fx-shot: downed rise tilt follows smoothstep at 25/50/75 % | src/game/views/cc-pose.rise.test.ts (hand-worked 67.2, 37.5, 16.2 deg); cc-pose.test.ts:191 |
| ability-fx: cast shots (rock pellet, branches, ishimi), no page errors | page-level smoke, no unit equivalent (cast fx tables: cast-fx-table.test.ts) |
| ability-fx: snag cast shows a lash and SNAG word before a hit, lash gone by 40 ticks | src/game/fx/ability-aura-view.snag.test.ts; lash shape ability-aura.snag-lash.test.ts |
| ability-fx: SNAG pop stays under the scrim (ceil >= 102) and clear of chips | pop-lanes.test.ts "SNAG pop ceiling" and popCeil tests :35-50; the view's clamp (ability-aura-view.ts:250-254) needs a projected camera, page-level |
| ability-fx: super burst shape per element and clears | super-burst.test.ts "shape per element"; view read-out super-burst-view.test.ts:60 |
| callout-pop-lanes S4: no white pop under reduced motion | event-fx.test.ts:23 |
| callout-pop-lanes S4: call-outs hold still under reduced motion | defence-view-callouts.test.ts:105 |
| callout-pop-lanes S4: grey numbers keep clear of call-outs | pop-lanes-callout.test.ts:39 (>= 7 px from the pop at every age); live number rects: shock-view.test.ts:54 |
| callout-pop-lanes: screenshot | page-level smoke, no unit equivalent |
| cast-tint: melee caster in cast recovery never ice-blue | views/character-view.test.ts:178 (frozen flag without Tornado status is untinted); pose-cc.test.ts:34 (iced only) |
