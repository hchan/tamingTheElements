---
status: done
priority: high
added: 2026-12-23
---

# Move ghost-bar, cc-dr chip and display-1440p e2e assertions to unit tests

Progress: 2026-12-23 builder wrote 4 new unit test files and mapped every assertion (see Outcome); the e2e specs are left for the deletion builder.

## Problem

tests/e2e/ghost-bar-shot.spec.ts (62 s), cc-dr-chip-shot.spec.ts (64 s) and display-1440p.spec.ts (60 s) check logic that is not a journey (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Point each assertion at a unit test; no src change.

## Test

See the Outcome table.

## Outcome

New tests: src/game/hud/hud-bar-painter.trail.test.ts, src/game/hud/hud-portraits.trail.test.ts, src/game/hud/status-icons.dr-row.test.ts, src/game/hud/action-bar-layout-bounds.test.ts. Each was shown to fail with the pinned code broken (ghost drawn even with no loss, chip trail call removed, HALF/IMMUNE words swapped, slot pitch doubled) and restored.

| spec:line | assertion | new home | notes |
| --- | --- | --- | --- |
| ghost-bar-shot:79 | before the hit the life bar has no ghost pixels | hud-bar-painter.trail.test.ts "draws nothing before a hit" | pixel count becomes the drawTrail line list |
| ghost-bar-shot:85 | just after a hit the pale segment shows (1v1 and 2v2) | hud-bar-painter.trail.test.ts "after a hit it draws a ghost ..." and "a light chip still shows at least 3 px"; hold/drain maths: slim-hud.test.ts:80 | both bar directions (team 0 and 1) |
| ghost-bar-shot:88 | ghost drains to zero after the hold | hud-bar-painter.trail.test.ts "holds through the hold time, then drains ..."; slim-hud.test.ts:81 | same 120 frames as the e2e |
| ghost-bar-shot:42, 83, 89 | a hit lands, screenshot > 2 KB, no page errors | none | sim hit search and screenshot size: page-level smoke |
| ghost-bar-shot:110, 119 | bench chip has no ghost before, keeps it after a tag-out | hud-bar-painter.trail.test.ts "a hero tagged out right after a hit keeps its trail"; hud-portraits.trail.test.ts (drawChip feeds drawTrail with chipBar) | |
| ghost-bar-shot:121 | chip ghost settles to zero | hud-bar-painter.trail.test.ts (drain test, same painter) | |
| cc-dr-chip-shot:77 | first daze leaves DAZE HALF | status-icons.dr-row.test.ts "the first daze shows DAZE HALF ..."; cc-dr-tracker.test.ts:10; status-icons.test.ts:307; sim level: cc-daze.test.ts:71 | |
| cc-dr-chip-shot:90 | second daze gives DAZE IMMUNE | status-icons.dr-row.test.ts (same test) | |
| cc-dr-chip-shot:64-71, 78, 91 | chip text sits in a published chip rect inside 0..1280 | status-icons.dr-row.test.ts "the chip sits inside the 1280 px HUD ..."; text fit: status-icons.test.ts:322 (fitChipFont); rects published: hud-status-chips.test.ts:107 | measured Phaser text box vs rect (the 8 px stroke slack) is a font measure, covered by the fit test |
| cc-dr-chip-shot:82 | first daze wears off | cc-daze.test.ts (sim daze ticks) | the DR chip stays through the gap: dr-row test |
| cc-dr-chip-shot:95-96 | new round clears the chips | status-icons.dr-row.test.ts "a reset clears the chips"; arena-feeds.test.ts:259 (roundStarted resets the tracker) | |
| cc-dr-chip-shot:14, 99 | shot > 2 KB, no page errors | none | screenshot attachments and smoke |
| display-1440p:45 | backing store 2560x1440 and 1920x1080 | src/game/boot/viewport.test.ts:26 and :35-47 (pickResolution) | |
| display-1440p:55-56 | action bar slots inside 1280x720 | action-bar-layout-bounds.test.ts | logical px, so scale-independent |
| display-1440p:18, 46-51 | menu not wider than the window; canvas inside the window, 16:9, at most width x fraction | none | real CSS layout in a real viewport (calc with 100vw and --canvas-fraction, 01-base.css:141); only meaningful in a browser at that size |

Verdicts:
- ghost-bar-shot.spec.ts: deletable (every assertion has a home; the hit search and screenshot are smoke only).
- cc-dr-chip-shot.spec.ts: deletable (HALF/IMMUNE words, row placement and new-round clear are covered; the real-match Tornado cast is covered by sim tests).
- display-1440p.spec.ts: keep, page-level reason: canvas fit, aspect, fraction and menu overflow are CSS layout at a real 2560x1440 and 1920x1080 viewport, no unit test can do it. Its backing-store and action-bar assertions now have unit homes, so it could be trimmed to the layout checks.
