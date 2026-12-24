---
status: done
priority: high
added: 2026-12-23
---

# Move arcade-local e2e assertions to unit tests

## Problem

tests/e2e/arcade-local.spec.ts (77 s recorded, six Playwright tests: the touch test runs at two sizes; also a known retry offender on nightly runs) checks picker state, key mapping, sim effects, tag read-outs and CSS values that are not a journey (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Pin each assertion with a unit or dom test; no src change. A later builder shrinks the spec.

## Test

See the Outcome table.

## Outcome

New tests: src/game/input/local-two-match.test.ts (two key sets drive one headless Arcade match), src/ui/screens/arcade-versus-local.dom.test.ts (local picker by team size), src/game/app/arcade-keys-hint-layout.dom.test.ts (hint words, 14 px floor, plate, band against bars and action bar), tests/repo/arcade-keys-hint-hidden-css.test.ts (hidden under 1100 px). Each was shown to fail with the pinned code broken (P2 up key, enemyPartner2 disabled rule, hint bottom 34%) and restored.

| spec:line | assertion | new home (test path:line) | notes |
| --- | --- | --- | --- |
| 16-17 | both Player hero 1 selects visible in local mode | src/ui/screens/arcade-versus-local.dom.test.ts:18 | existing form.dom.test.ts:117 also |
| 18 | AI level disabled in local | src/ui/screens/arcade-versus-form.dom.test.ts:117 (existing) | |
| 20-21 | key sheet is a collapsed details, no Online link | arcade-versus-form.dom.test.ts:50 (existing) | summary visibility is CSS only |
| 24 | Player 1 hero 2 disabled at 1v1 | arcade-versus-local.dom.test.ts:26 | |
| 45 | hint contains "Player 2: I J K L move" | src/game/app/arcade-keys-hint-layout.dom.test.ts:12 | |
| 54-57 | P1 D moves right only, P2 I moves up only | src/game/input/local-two-match.test.ts:33 | real key sets to Command to sim |
| 67-68, 75 | P1 Space hurts only P2's hero, P2 U hurts only P1's | local-two-match.test.ts:45 | |
| 76, 127, 156 | no page errors | page-level smoke, no unit equivalent | stays in the journey test |
| 88 | Player 2 hero 2 hidden in Computer mode | arcade-versus-form.dom.test.ts:117 (existing, display none) | |
| 90, 92 | Team is 3 in local, six selects enabled | arcade-versus-local.dom.test.ts:18 | |
| 95-96 | hero 3 disabled at 2v2 for both | arcade-versus-local.dom.test.ts:26 | |
| 107 | hint shows ". tag, , tag 2" | arcade-keys-hint-layout.dom.test.ts:12 | |
| 109-110 | IN / BENCH lines at start, 3v3 | src/game/hud/tag-view.test.ts:196 (existing) | |
| 119-120 | P1 Digit0 and P2 Period tag Curomo / Echo in | local-two-match.test.ts:62 (keys to swap bits, tagIn per team); sim: src/core/sim/systems/arcade/tag3.test.ts:49 | |
| 126 | P2 Comma tags the other bench hero after the cooldown | local-two-match.test.ts:62; tag3.test.ts:49 | |
| 135 | hint visible after the banner | src/game/app/arcade-keys-hint.dom.test.ts:20; arcade-versus-hint-mount.dom.test.ts:41 (existing) | |
| 143 | P1 action bar has slots | page-level (Phaser bar), no unit equivalent | folds into the journey test |
| 144 | P2 action bar has its own readout | page-level (Phaser bar), no unit equivalent | folds into the journey test |
| 149, 241 | hint clears P1 and P2 action slots | arcade-keys-hint-layout.dom.test.ts:24 (P1 bar: hint ends above BAR_Y) | P2 readout rects need Phaser: journey test |
| 153-154 | hint 14 px floor, dark plate | arcade-keys-hint-layout.dom.test.ts:18; arcade-versus-hint-mount.dom.test.ts:23 | |
| 182 | touch buttons exist | touch-controls.dom.test.ts:171 (existing) | |
| 185 | touch target >= 48 px | tests/repo/touch-css.test.ts:12 (existing stylesheet floor) | |
| 186 | touch button sits over a P1 box | src/game/hud/touch-overlay.dom.test.ts:32-42 (box origin, wide and tall view) | live P1 slot rects need Phaser |
| 189 | touch button covers no P2 slot | no unit equivalent (P2 slots are Phaser-only) | journey test, one size |
| 221, 226 | hint hidden under banner / under 1100 px | arcade-versus-hint-mount.dom.test.ts:41; tests/repo/arcade-keys-hint-hidden-css.test.ts:8 | |
| 229-241 | hint clears the action slots at 1280 | arcade-keys-hint-layout.dom.test.ts:24 | |
| 250-253 | hint clears the four top HUD bars | arcade-keys-hint-layout.dom.test.ts:24 (hudBarRects(true), four rects) | |

Verdict per test:

| spec test (line) | verdict |
| --- | --- |
| both players move with their own keys ... each hero hurts the other (42) | keep: the one journey (picker to local match to fighters moving on real keys, no page errors); trim the damage half, now in local-two-match.test.ts:45 |
| Two players is a 3v3 duel ... tag (84) | deletable: picker in arcade-versus-local.dom.test.ts, keys and tags in local-two-match.test.ts:62, read-outs in tag-view.test.ts:196 |
| local Versus HUD: hint clears both action bars (130) | deletable except the P2 readout check (143-149): move those two lines into the journey test after its fight starts |
| touch buttons at 1024x768 and 1280x720 (167, two tests) | keep one size, folded into the journey test: the P2-slot clearance (189) is Phaser-only; delete the second size (box scaling is unit-pinned at touch-overlay.dom.test.ts:32-42) |
| hint at 960x540 and 1280x720 (206) | deletable: arcade-keys-hint-layout.dom.test.ts:24 and tests/repo/arcade-keys-hint-hidden-css.test.ts:8, arcade-versus-hint-mount.dom.test.ts:41 |

Net: one journey test stays (the first, absorbing the P2 readout and one touch size). Nothing else touched outside the three new test files.
