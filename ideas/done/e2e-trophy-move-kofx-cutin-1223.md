---
status: done
priority: high
added: 2026-12-23
---

# Move combo cut-in, KO fx, fx age, fx sprites and damage-number setting e2e checks to unit tests

## Progress

Unit and dom coverage added or mapped for all five specs; the specs themselves are NOT deleted or edited here (another builder owns the e2e removal lists).

## Problem

Five e2e specs (about 176 s) check logic that unit tests can pin: tests/e2e/combo-super-cutin.spec.ts, ko-fx-shot.spec.ts, manual-fx-age.spec.ts, fx-map-sprites.spec.ts, damage-numbers-setting.spec.ts.

## Proposed fix

Add four unit tests (no src change) and map the rest to existing tests (table in Outcome).

## Test

src/game/hud/hud-combo-cut.test.ts, src/game/fx/super-view-parts-cutband.test.ts, src/game/fx/shock-view-ko.test.ts, src/game/assets/fx-strip-load-list.test.ts.

## Outcome

Each new test was shown to fail with the pinned logic broken (alpha line in hud-combo.ts removed; setCutBand call removed; tornado manifest url pointed at img/map; shock-view pause check forced open; split start removed), then the source was restored.

| Spec assertion | Covered by |
| --- | --- |
| combo-super-cutin: counter overlaps band => alpha 0 (band and anchored modes) | src/game/hud/hud-combo-cut.test.ts:61 and :76 (new); pure overlap rule src/game/hud/combo-cut.test.ts:7-12 |
| combo-super-cutin: super cut-in publishes its band rows | src/game/fx/super-view-parts-cutband.test.ts:9 (new) |
| combo-super-cutin: combo reaches 3 hits, super cast, screenshot, no console errors | page-level smoke, no unit equivalent (combo counting: combo-anchor.spec.ts and the sim tests) |
| ko-fx-shot: wash age starts 0, split > 0.002 at 40 ms, wash > 0.3 at 200 ms, split 0 at 400 ms | src/game/fx/shock-view-ko.test.ts:40 (new); curves src/game/fx/hit-feel.test.ts:14-35, :94, hit-feel-audit-1218q.test.ts:8-16 |
| ko-fx-shot: KO punch-in zoom peak > 1.05 | src/game/fx/hit-feel.test.ts:24 (koPunchZoom at the peak); camera wiring event-fx-arcade.test.ts:37 |
| ko-fx-shot: reduced motion => no zoom, wash, split, ring | src/game/fx/event-fx-arcade.test.ts:37 and :47; hit-feel.test.ts:20,35 |
| ko-fx-shot: heavy hit throws a ring, none under reduced motion | src/game/fx/event-fx-arcade.test.ts:47 (ring weights); ring lifetime src/game/fx/shock-view-ko.test.ts:57 (new) |
| ko-fx-shot: screenshots byte length, no console errors | page-level smoke, no unit equivalent |
| manual-fx-age: pop held while paused, ages out after ageFx(true) | src/game/fx/shock-view-ko.test.ts:68 (new); the hold rule src/game/scenes/arena-logic.test.ts:161 (effectsHeld) |
| manual-fx-age: hook ageFx wiring, screenshot | page-level smoke, no unit equivalent |
| fx-map-sprites: tornado, dummyTarget, eternalVoid load once from img/fx, never img/map | src/game/assets/fx-strip-load-list.test.ts:10 (new); files and size tests/repo/assets-manifest.test.ts:29 |
| fx-map-sprites: the match draws those keys (ability and character sprite names) | src/game/assets/fx-strip-load-list.test.ts:19 (new); every character has a sheet tests/repo/assets-manifest.test.ts:38 |
| fx-map-sprites: nonblank screenshot, no page errors | page-level smoke, no unit equivalent |
| damage-numbers-setting: off => no number boxes, on => drawn | src/game/hud/hud-numbers.test.ts:49 |
| damage-numbers-setting: checkbox label, default, persists at once | src/ui/screens/settings-damage-numbers.dom.test.ts:17-30; storage src/game/platform/damage-numbers-setting.test.ts:18 |
| damage-numbers-setting: Hud reads the stored value on the next battle (Hud.refreshPrefs) | page-level smoke, no unit equivalent (one line: showNumbers = readDamageNumbers(...)) |
