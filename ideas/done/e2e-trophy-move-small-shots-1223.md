---
status: done
priority: high
added: 2026-12-23
---

# Move small shot e2e spec assertions to unit tests

## Problem

Nine shot specs (tag-dmg-number-shot 28 s, hit-feel-capture 27, foe-tray-shot 23, tutorial-hint-contrast-shot 23, fire-blast-fade-shot 22, cleanse-fx 22, bench-heal-pip-shot 20, fx-rake-colour 20, delayed-hyper-shot 20) check logic that is not a journey (Testing Trophy).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change. Deleting the specs is a later builder's job.

## Test

See the Outcome table.

## Outcome

New tests (each shown to fail with the pinned code broken, then restored): src/core/sim/systems/arcade/delayed-hyper-team-chain.test.ts (performSwap removed from chainSuper), src/core/sim/systems/arcade/hit-recoil-trace.test.ts (kbVx zeroed), src/game/fx/rake-colour.test.ts (RAKE_CORE_COLOR made cyan), src/game/hud/bench-heal-pip.test.ts (cooling branch removed), src/game/hud/foe-tray.colours.test.ts (FOE_OK_COLOR changed), src/ui/screens/tutorial-overlay.contrast.dom.test.ts (plate alpha .88 to .5).

Verdicts: tag-dmg-number-shot deletable; hit-feel-capture deletable; foe-tray-shot deletable; tutorial-hint-contrast-shot deletable (inline styles only, no stylesheet rule targets the card; a global CSS override would not be seen); fire-blast-fade-shot deletable (the floor-strip pixel read is replaced by the EDGE_EXTRA_H pin, a partial proxy); cleanse-fx deletable; bench-heal-pip-shot deletable; fx-rake-colour deletable (bright-pixel mean replaced by colour data and hit-mark colour); delayed-hyper-shot deletable.

| spec:line | assertion | new home | notes |
| --- | --- | --- | --- |
| tag-dmg-number-shot:33-34 | call shows and number 122 is held back during TAG! | src/game/hud/arcade-hud-numbers.test.ts:179 (hold until NUMBER_CALL_HOLD_MS, then full life) | existing |
| tag-dmg-number-shot:42 | no page errors | none | smoke |
| hit-feel-capture:52 | a hit lands | src/core/sim/systems/arcade/hit-recoil-trace.test.ts:25 | new |
| hit-feel-capture:78 | defender pushed >= 10 px over 16 ticks | hit-recoil-trace.test.ts:30 | new |
| hit-feel-capture:79-81 | defender never moves back toward attacker | hit-recoil-trace.test.ts:31 | new |
| hit-feel-capture:82 | attacker not dragged (<= 40 px) | hit-recoil-trace.test.ts:32 | new |
| hit-feel-capture:88-89 | attacker drawn lunge toward foe >= 4 px, never back past -1.5 px | src/game/fx/hit-feel.test.ts:182 (lunge steps toward foe, eases back, flips, off when reduced) | existing; drawn px with sprite offset is page-level |
| hit-feel-capture:90 | no page errors | none | smoke |
| foe-tray-shot:36 | tray pixels in the three tray colours under the foe meter | src/game/hud/foe-tray.colours.test.ts:10,14 plus foe-tray.test.ts:25 | new; pixel count itself is page-level |
| tutorial-hint-contrast-shot:46 | card visible | src/ui/screens/tutorial-overlay.dom.test.ts:13 | existing |
| tutorial-hint-contrast-shot:51 | plate alpha >= 0.8 | src/ui/screens/tutorial-overlay.contrast.dom.test.ts:15 | new |
| tutorial-hint-contrast-shot:52 | prompt contrast >= 4.5 over plate on white | tutorial-overlay.contrast.dom.test.ts:21 | new |
| fire-blast-fade-shot:29 | screenshot non-trivial | none | attachment |
| fire-blast-fade-shot:33 | camZoom < 1 for a far foe | src/game/fx/arena-camera.test.ts:25 (zooms out when separation exceeds the view) | existing |
| fire-blast-fade-shot:38 | floor continues below arena bottom | src/game/fx/terrain-floor-edge.test.ts:24 (EDGE_EXTRA_H 400, qa-r84) | existing, proxy |
| fire-blast-fade-shot (title) | trail and impact fade with falloff | src/game/fx/fire-blast-fade.test.ts:5-16 | existing |
| cleanse-fx:42 | cleanse sfx cue per element | src/game/scenes/arena-feeds.test.ts:176-180 | existing |
| cleanse-fx:44 | fx active for the casting element | src/game/fx/cleanse-view.test.ts:83 | existing |
| cleanse-fx:47 | parts drawn mid-scene | src/game/fx/cleanse-fx.test.ts:12 | existing |
| cleanse-fx:57 | fx finishes | src/game/fx/cleanse-view.test.ts:102 | existing |
| bench-heal-pip-shot:23 | partner on the bench | src/core/agents/scripted-ai/arcade-bench-heal.test.ts | existing, setup only |
| bench-heal-pip-shot:42 | ready and cooling render differently | src/game/hud/bench-heal-pip.test.ts:10,14 | new |
| fx-rake-colour:55-56 | rake bright pixels R >= B (not cyan) | src/game/fx/rake-colour.test.ts:12,19 | new |
| delayed-hyper-shot:48,58,67 | each link shows its own cut-in | delayed-hyper-team-chain.test.ts (distinct superId per link) | new |
| delayed-hyper-shot:55 | partner swapped in | delayed-hyper-team-chain.test.ts | new |
| delayed-hyper-shot:57 | at the caster spot | delayed-hyper-team-chain.test.ts | new |
| delayed-hyper-shot:59,68 | HYPER x2 and TEAM HYPER banners | src/game/fx/hyper-counter-view.test.ts:9,13 and hyper-banner-view.test.ts:42 | existing |
| delayed-hyper-shot:66 | three distinct heroes | delayed-hyper-team-chain.test.ts | new |
| delayed-hyper-shot:71 | under one bar left | delayed-hyper-team-chain.test.ts | new |
| all | screenshot attachments, no page errors | none | smoke |
