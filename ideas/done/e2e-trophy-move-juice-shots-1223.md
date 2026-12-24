---
status: done
priority: high
added: 2026-12-23
---

# Move juice and shot e2e assertions to unit tests

Progress: 2026-12-23 builder added 4 new test files plus 2 appended blocks and mapped every assertion (see Outcome); the e2e specs are left for the deletion builder.

## Problem

tests/e2e/trap-slime-shot.spec.ts (46 s), hero-facing-sweep.spec.ts (45 s), sf-juice-shot.spec.ts (45 s), tag-out-stinger-shot.spec.ts (40 s), super-impact-shot.spec.ts (29 s) and nykra-void-rim.spec.ts (30 s) check logic that is not a journey (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change.

## Test

See the Outcome table.

## Outcome

New tests: src/game/hud/round-view.cards.test.ts, src/game/views/floor-rim.nykra-void.test.ts, src/game/views/native-facing-foe-sides.test.ts, src/game/fx/super-hit-impact.test.ts, plus appended blocks in src/game/fx/shock-view.test.ts and src/game/hud/tag-view.test.ts. Each was shown to fail with the pinned logic broken (card names blanked, rim tint changed, super number size curve flattened, reduced-motion early return removed, entrance flash shortened, sheet draw flip table ignored) and restored.

Verdicts: trap-slime-shot deletable; hero-facing-sweep deletable; sf-juice-shot deletable; tag-out-stinger-shot deletable; super-impact-shot deletable; nykra-void-rim deletable. Screenshots (and the "no page errors" expects) have no unit home and need none; the page-level smoke of the arena booting is covered by the kept smoke specs.

| spec:line | assertion | new home | notes |
| --- | --- | --- | --- |
| trap-slime-shot:34 | arming trap label contains "arming" | src/game/fx/trap-fx.test.ts:8 (trapLabel "(arming)"); trap-view.test.ts:61 and :70 (marker label while arming) | slime rides the Puddle kind words |
| trap-slime-shot:41 | armed trap label has no "arming" | trap-view.test.ts:70-76 (`label.includes('arming')` false once armed) | slime pose cast to idle: bloat-slime-paint.test.ts:45 |
| trap-slime-shot:55 | no page errors | page-level smoke | no screenshot-only assertion left |
| hero-facing-sweep:44 | both characters found | harness setup, no behaviour | nothing to pin |
| hero-facing-sweep:65-66 | per hero and side the drawn sprite looks at its foe, none missing | src/game/views/native-facing-foe-sides.test.ts (5 sweep heroes, both sides, through CharacterView); all 24 heroes: src/game/assets/facing-resolver-all.test.ts:19-30 | umbrel: native-facing-umbrel.test.ts |
| hero-facing-sweep:67, :80 | no page errors; no hero wrong in the contact sheet | same as above | the sheet is a screenshot artefact |
| hero-facing-sweep:72 | the rotation picks at least one hero | test-only rotation logic | disappears with the spec |
| sf-juice-shot:20 | round 1 card showing | src/game/hud/round-announcer.test.ts:89 (ROUND 1 banner); round-view.test.ts:90 | |
| sf-juice-shot:32-33 | both name cards non-empty at tick 30 of the intro | src/game/hud/round-view.cards.test.ts (FIARA, PAX) | card timing: round-cards.test.ts:16 |
| sf-juice-shot:37 | FIGHT! shown with both cards cleared | round-view.cards.test.ts; FIGHT! banner: round-announcer.test.ts:89 | |
| sf-juice-shot:43 | K.O. banner visible with no cards | round-view.cards.test.ts; K.O. weight: round-cards.test.ts:44 | |
| sf-juice-shot:44, :55 | no page errors; reduced motion names show at once | round-view.cards.test.ts (reduced variant); round-cards.test.ts:38 | |
| tag-out-stinger-shot:29 | at ticks 10 and 12 after a tag: call TAG! with one flash | src/game/hud/tag-view.test.ts:198 (new, also the ghost mid-slide via tagOutPose); :164 for the entrance | ghost motion: tag-out-fx.test.ts:10 |
| tag-out-stinger-shot:33 | no page errors | page-level smoke | |
| super-impact-shot:36-37 | a super hit makes a gold number larger than 60 px | src/game/fx/shock-view.test.ts:66 (size and no ring); size curve: hit-feel-audit-1218q.test.ts:28; life share: event-fx.test.ts:211 | |
| super-impact-shot:41, :43 | the shots are over 2000 bytes | screenshot attachment, no assertion about behaviour | no home needed |
| super-impact-shot:51-52 | reduced motion: number stays, no rings | shock-view.test.ts:76 and src/game/fx/super-hit-impact.test.ts (no ring, no pulse flag under reduced; normal sends ring weight 3 and the pulse) | |
| nykra-void-rim:28 | Nykra vs the Void boss has floor element void | src/game/scenes/arena-logic.test.ts:230 (firstBackdropElement with a void foe) | |
| nykra-void-rim:29 | Nykra halo visible, tint 0xe6d2ff, alpha 0.6 | src/game/views/floor-rim.nykra-void.test.ts (view level); pure table: floor-rim.test.ts:24 | |
| nykra-void-rim:41-43 | Wispera on void keeps its glow halo, no rim tint | floor-rim.nykra-void.test.ts; table: floor-rim.test.ts:46 | |
| nykra-void-rim:48-50 | Nykra vs a non-void foe: no void floor, no halo | arena-logic.test.ts:231 (not void without a void foe); floor-rim.nykra-void.test.ts (fire floor draws no rim) | |
