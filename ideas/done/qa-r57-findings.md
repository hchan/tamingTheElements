---
status: done
triaged: c (small leftovers; phone and art items dropped or noted)
shipped: "Void tint and Kindrel spark on main (64a0cd82, merged 6eb64657); CC chips, overlay, tester panel and first-run card were already fixed. Open items split: qa-r57-pickup-label-size, qa-r57-tag-slot-stub, qa-r57-cc-body-cue, qa-r57-lava-void-floor-readability (all status idea).
added: 2026-11-15
shipped: CC chips, CC overlay and body cue, first-run card, tester panel (r57 fixes); open low items carried to new ideas or existing in-progress files (see triage 2026-11-27)
---

# QA r57 findings (HEAD fe84ba90)

Screenshots under `~/claudetmp/qa-r57/s/`.

## Fixed since r56

- CC chips: MIRED, STUN, DAZED chips now have an icon and a coloured border (`ov-mired-1.png`, `cc-daze-cyclonius-16-3.png`, `st-Water-super.png`) and stack with SAFE/SNAGGED in 2v2 (`team2-tag-b.png`). The dim DOWN chip from r56 did not reproduce (Pax's Special 2 is a self buff in this build, so no DOWN was seen; not retested with a real downing source).
- CC overlay exists: `ccFx()` probe reports a mired hero with 4 parts and 2 segs; the Classic Tornado crack fires (`ov-crack.png`); the 4 cc-fx e2e specs pass.
- Tester panel polish merged; the 5 tester-mode specs pass including "God mode checkbox is on screen with no scrolling".
- FIRST BLOOD card "not dismissing" was a harness artifact: the card mounts a few ticks after the arena is ready, so a click right after ARENA_READY finds nothing. Clicking after stepping dismisses it (`fb-after2.png`, 0 buttons left). The first-run-hint e2e passes 4 of 4. The card still covers the bottom of the arena until dismissed or timed out.

## Still open

- Phone portrait (390x844): top ~40 percent black, arena a ~100px strip with a tiny HUD and a large FIRST BLOOD card below (`pport-match.png`). Fill the space or scale the arena; this is the largest readability gap and persists since r55.
- CC body cue is faint: the mired ring is a thin circle at the feet and the stun/daze victim shows no pose or tint change (`ov-mired-1.png`, `cc-daze-cyclonius-16-3.png`). The chip sits at the top of the screen, far from the victim (about 200px right of the hero in the daze shot). Compare Street Fighter dizzy stars over the head; add a stronger on-body marker or a tint, or anchor the chip to the victim.
- Kindrel's basic hit shows no spark and the sprite blends into the lava floor (`r-kindrel-hit.png`); Nykra is slightly translucent but readable on lava (`r-nykra-hit.png`), still weak on the Void floor (not re-shot).

## New observations

- Hero picker at 667x375: only the top of the page shows (options plus two panels), with the hero grid behind the sticky bar (`ph-pick-a.png`); needs scrolling to pick, no cue except the bar overlay. At 1280x720 "More heroes below" works and the Air row is faded under the bar (`pick-1v1.png`).
- Menu is clean and shows the 5-entry list plus the build hash (`menu-desk.png`).
- Classic demo view (`?ff=arenaDemo`) shows debug-style HUD text ("HP 100% OK", "cap 100%", "rested") and a near-black stage; fine for a demo but not player-grade (`ov-demo-40.png`).
- QA harness only: the Tour stage 9 script crash (r56) was not re-run.

## Coverage

Menu at 1280x720, 667x375, 390x844; Versus picker (1v1) at 1280x720 and 667x375; 1v1 in Fire/Water/Earth/Air with hit and super; 2v2 tag swap; phone landscape fight with Pause and touch pads; phone portrait fight; roster24 heroes Kindrel, Nykra, Quarrak, Hyalia (intro, hit, ability, super); CC overlay mired, stun scan, Classic tornado crack; the CC chips for daze/down; E2E subset of 29 specs.

## Triage 2026-11-21 (code-checked)

Fixed since: CC chips and overlay, first-run card, tester panel, TESTER-MODE doc. Dropped: phone portrait (owner 2026-11-18), 667x375 hero picker, demo HUD debug text (`?ff=arenaDemo` is a dev demo only). Art-only, noted: Wispera halo, Nykra translucent on Void floor, Kindrel sprite blends into lava.

Open (c, all low, render-only): (1) Void has no element tint on the cast bar or chip (r52 #2); (2) Kindrel's basic hit shows no spark (r56/r57); (3) repeated WATER +HP pickup labels at the same size compete with fighters (r55); (4) the second TAG slot beside the bench portraits reads as an empty stub (r55). The CC chip sitting far from the victim (r57) is by design: the lane is under the life bars.

## Close-out 2026-11-27 (code-checked against main)

- Already fixed (kept as is): CC chips and overlay, first-run card (harness artifact), tester panel. Dropped per owner: phone portrait, 667x375 picker, demo HUD text.
- Still open, now filed: Void cast-bar and chip tint, `ideas/brainstorm/void-cast-bar-element-tint.md`; second TAG slot stub, `ideas/brainstorm/tag-second-slot-empty-stub.md`.
- Already tracked elsewhere, not refiled: Kindrel basic hit spark (`ideas/in-progress/fx-ingame-scale-tweaks.md`); CC body cue and daze pose (`ideas/in-progress/crowd-control-animations.md`, `sf-stun-dizzy-bar.md`); repeated WATER +HP pickup labels (`ideas/brainstorm/grim-hud-pass.md`); Nykra on Void floor and Wispera halo (`ideas/brainstorm/roster24-redo-candidates.md`).
