---
status: done
added: 2026-11-22
priority: medium
---

# Shift checks down from e2e to unit/dom/integration

Measurements (2026-11-22 full run): 118 e2e entries, 480 pass / 5 fail, 82 min on the PC. `hero-portrait-shot` is about 940 s of 4652 s serial (about 20%); also slow: super-band, ability-fx, hero-scale, responsive, stage-hazards, combo-anchor (6.6 min).

Ranked:
1. CORRECTED 2026-11-22 (builder check): all 12 `*-shot` specs are already P2 and tiers only decide whether a red blocks a push; nothing skips a spec in the full run, and the full run is the nightly run, so a retier saves nothing unless a less-frequent visual lane is added (medium WP: testIgnore/grep-invert in playwright.config.ts + test-tiers.ts + docs/TESTING.md). Only `fight-hud-shots` and `ability-icons-shot` have no expect(); the other ten assert. Better first lever: make `hero-portrait-shot` itself cheaper (about 940 s) or run the visual lane weekly. Not started.
2. S moves, each with a test that fails without the behaviour: playtest-replay and replay-input-display to core/dom; first-run-hint, a11y-features, help-controls text asserts to dom; hit-mark-element palette distinctness (pure); keyboard Enter/Escape/Space routing.
3. M moves: combo-anchor + callout-pop-lanes via one pure layout module; hero-scale, sprite-sheets; idle-aura and move-backward (state checks plus one loose pixel smoke per element); stage-hazards timing as a core Node test (no sim change); responsive, tester-mode.

Rules: keep every `@smoke` and at least one e2e per feature; delete or shrink an e2e only after the replacement is shown to fail when the behaviour breaks; src/core changes need an Opus plan; a new e2e spec needs a stated reason; shared files one agent at a time.

## Progress (idea-b108, 2026-11-28)

Done (S moves): playtest-replay and replay-input-display (pyramid-s2), first-run-hint, a11y-features and help-controls text asserts (pyramid-s1), hit-mark palette distinctness (the e2e pixel-colour comparison removed; palette and hue families are pinned by `src/game/fx/hit-mark.test.ts`, the e2e keeps the saturated-pixel smoke), keyboard Enter/Escape/Space routing (`src/ui/menu-keys.test.ts` gained Enter-left-native, Spacebar and Space-on-every-route cases; the keyboard e2e keeps one real Enter/Escape/Space smoke and drops the second Space-on-Back press; fixture `expects` floors lowered in `tests/repo/fixtures/e2e-raw-waits.json`).
Remaining: item 1 (cheaper hero-portrait-shot or a weekly visual lane) and all M moves (item 3).

## Slice 2 (test-pyramid-shift-e2e-down, 2026-11-28)

Moved: guide.spec count, heading, x1.25 and banned-word asserts to `src/ui/screens/guide.dom.test.ts` (e2e kept for the Help -> Guide -> Back navigation); menu-team-radio assertions (one radio named "2v2 tag team", no button with that name) to `src/ui/screens/arcade-versus-radio-name.dom.test.ts` (happy-dom needs an HTMLOptionElement.label shim). `menu-team-radio.spec.ts` is kept for now: deleting it also needs edits to tools/ci/e2e-durations.json, test-tiers.json and touched-specs.json (a tools/ci slice).
## Slice 3 (test-pyramid-shift-e2e-down, 2026-11-29)

Done: menu-team-radio.spec.ts and its tools/ci entries were already deleted on main by f9b2d2ef2 (delete-menu-team-radio-spec-and-tools-ci-entries); no reference remains. Confirmed the dom test guards the behaviour: mutating role='radio' to 'button' in src/ui/screens/arcade-versus.ts fails arcade-versus-radio-name.dom.test.ts (reverted).

Remaining (after Slice 3): versus-abilities (needs a roster-view dom test with real hero data), settings-sections, key-bindings-top (layout, stay e2e); item 1 and the M moves.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice: item 1 hero-portrait-shot cheaper (5c5309da5)
- Was open (closed 2026-12-20): the M moves only, i.e. combo-anchor plus callout-pop-lanes (touches src/game/fx/pop-lanes.ts); versus-abilities and settings-sections dom tests exist (src/ui/screens/arcade-versus-abilities.dom.test.ts, settings-sections.dom.test.ts).

## Progress (settings-sections slice, 2026-12-01)

Done: the e2e `settings-sections.spec.ts` was already cut to one layout smoke (page height, sticky Save/Back) with `section()` unit asserts in `settings-sections.dom.test.ts`; this slice added the missing rendered-screen test there (Audio/Controls/Display/Advanced headings, open state [true, true, true, false], `#unlockGarrison` inside Advanced). Shown red by renaming the Audio heading in `settings.ts`, then reverted. The spec file stays (deleting needs tools/ci tier edits). No expect count pinned in `e2e-raw-waits.json`.

## Slice 4 (text asserts to dom, 2026-12-01)

Done: first-run-hint, a11y-features and help-controls text asserts to dom. Most were already moved (see Progress above); this slice moved the last pure-DOM ones: Settings Reduce motion / High contrast checkbox defaults from the OS and "leaving the box as the OS default stores nothing" (new `src/ui/screens/settings-os-prefs.dom.test.ts`; the e2e `leaving the box...` test was removed), and Help "Back to top focuses the title" (`help.dom.test.ts`; the e2e keeps only the scrolled-into-view check). Each new test was shown red by breaking `help.ts` / `settings.ts` (3 failures), then reverted.
Kept in e2e on purpose: first-run-hint (all remaining specs need the real arena, layout boxes or computed CSS; the CSS floors are also pinned by `tests/repo/first-run-hint-css.test.ts`), a11y-features (real boot dataset, shake, rebinding through a battle, gamepad, announcements need the game loop), help-controls (layout and route navigation). The 3x2 chip e2e and the super-cut-in first-run e2e duplicate dom tests but deleting them needs tools/ci tier/duration edits (tools/ci slice).

## Slice 5 (e2e dupes, 2026-12-01)

Done (test-pyramid-e2e-dupes-1201): deleted four e2e duplicates (idle-aura flash budget, tester-mode never persisted, first-run-hint super cut-in, stage-hazards warning pulse), each covering unit/dom test shown red by a break-and-revert; floors lowered in `e2e-raw-waits.json`. No tools/ci edits were needed: nothing under tools/ names these tests (this also settles the super-cut-in note in slice 4).

## Slice 6a (a-m specs, 2026-12-01)

Done (pyramid-s6a): removed the e2e `Enter skips the cinematic` test (cinematic-keys.spec.ts keeps the Escape and auto-repeat test; `src/game/cinematics/keys.test.ts` pins Enter, NumpadEnter and other keys, shown red by dropping the Enter case from `keys.ts`) and the 800x450 variant of action-bar-groups.spec.ts (1280x720 kept; `src/game/hud/bar-groups.test.ts` pins the logical bounds and no-overlap at every size factor, shown red by disabling the row-wrap check in `bar-groups.ts`); both reverted. No tools/ci edits and no `e2e-raw-waits.json` floor change (expects counts unchanged in source). Left in e2e on purpose: element-marks, hud-labels-sf, display-size, audio-mute, a11y-focus, key-bindings-top (real game or layout needed).
## Slice 6b (pyramid-s6b, 2026-12-01, specs n-z)
Done: deleted `weather-d5-help.spec.ts` (Help Sky lesson text; now `help.dom.test.ts` renders the screen and checks the `.helpSteps` Sky item, red when the text said WEATHER badge) and `versus-panel-collapse.spec.ts` (hero panel hidden until a pick; covered by `arcade-versus-panel.dom.test.ts`, red when `roster-view.ts` stopped hiding the panel). Both reverted after the break. Removed their entries from `e2e-durations.json`, `test-tiers.json`, `touched-specs.json`, and the weather-d5-help record from `known-red.json`; neither spec was pinned in `e2e-raw-waits.json`. Kept: pause-menu (`@smoke`), round-end-panel and tag-busy-line (need the real arena).

## Progress (hero-scale slice, 2026-12-01)

Done: the 18%-of-picture-height numeric floor (box x `arcadeHeroScale` x camera zoom / 720) moved to `src/game/views/hero-scale.test.ts` (uses `idealFraming` and `CAMERA_ZOOM_MIN`; also pins the scale constants). `hero-scale.spec.ts` keeps one 1280x720 real-game smoke (the 1920x1080 variant dropped) plus the two WALL-3a tests. Shown red by setting `ARCADE_HERO_SCALE` to 1.5 (4 tests fail), restored with `git checkout main -- src/game/views/hero-scale.ts`. `tools/ci/e2e-durations.json` still says 4 tests (a tools/ci slice).

## Progress (test-pyramid-help-firstrun-dom, 2026-12-01)

Done: dropped e2e duplicates from `first-run-hint.spec.ts` (super-cut drop, 1920 scale, 720 readable) and `help-controls.spec.ts` (3x2 chip grid, Ways to play -> Practice link); floors lowered in `e2e-raw-waits.json`. Dom replacements shown red by breaking source (super-cut listener in `first-run-hint.ts`: 3 failures; chip grid columns in `23-help-polish.css` and the `#tutorial` href in `help.ts`: 2 failures), all reverted. Kept in e2e: first-run show/dismiss/remembered smoke and the 720 slim-strip layout box; Help controls smoke, crest-orb ::before, page height, Back to top scroll (real layout). `e2e-durations.json` counts still stale (tools/ci slice).

## Progress (test-pyramid-shift-e2e-down-move-backward, 2026-12-09)

DONE slice: move-backward.spec.ts per-hero loop (pax, sindarosa, ishimi, wispera) cut to one pax smoke; the reduced-motion dummy test stays. Shown red by breaking `walkTimeBack` (forward order) and `walkTimeFor` (ignoring the gait reverse): 3 failures in `src/game/views/locomotion.test.ts`, then reverted (47 pass). The `expects` floor in `e2e-raw-waits.json` stays 11: the source still has 11 expect calls (the loop body was counted once).

## Progress (test-pyramid-shift-e2e-down-idle-aura, 2026-12-09)

DONE slice: idle-aura.spec.ts lost "reduced motion: the aura holds still" and "high contrast: few crisp parts per hero" (the reduced-motion and high-contrast SHOT_DIR screenshots go away with them; per-element state, pixel and front-layer tests stay). Shown red in `src/game/fx/idle-aura.test.ts` by making the reduced path depend on age (3 failures) and by dropping the `HIGH_CONTRAST_PARTS` cap (1 failure), both reverted. Lowered the `expects` floor 20 to 14 in `e2e-raw-waits.json` and `e2e-durations.json` tests 12 to 10, srcTests 5 to 3.

## Progress (test-pyramid-shift-e2e-down-combo-anchor, 2026-12-09)

DONE slice: combo-anchor.spec.ts case 7 (reduced motion settles with no pop) deleted. Shown red by dropping `|| i.reduced` from the `snap` in `placeCombo` (combo-anchor.test.ts "jumps when fresh and under reduced motion") and `reduced ||` in `comboScale` (damage-number-math.test.ts), both reverted. `expects` floor 25 to 22 in `e2e-raw-waits.json`. Owed (tools/ci slice, brief forbade the edit): `tools/ci/e2e-durations.json` combo-anchor.spec.ts srcTests 4 to 3 (tests 7 to 6 per the idle-aura precedent); `tests/repo/touched-specs.test.ts` is red on it until then. Remaining: callout-pop-lanes done earlier; the other M moves (sprite-sheets, responsive, tester-mode).

## Triage 2026-12-10 (ideas-triage-close-15)

Still open: M moves for responsive.spec.ts, sprite-sheets.spec.ts and tester-mode.spec.ts are not on main (all three specs still exist in tests/e2e). The owed combo-anchor `srcTests` 3 edit in tools/ci/e2e-durations.json is already done.

## Progress (test-pyramid-tester-mode-down, 2026-12-10)

Correction to the triage above: sprite-sheets already moved by [pyramid-stage-hazards-and-sprite-sheets-down](../done/pyramid-stage-hazards-and-sprite-sheets-down.md); only responsive remains. tester-mode: deleted the e2e `?cheats=1 enables it in test builds` (pinned by `src/game/app/main.dom.test.ts`, red when `if (flags.cheats) tester.enable()` is removed) and cut the Tester options menu / panel / `#testerOff` tail from the first test (pinned by `settings-tester.dom.test.ts` and `panel.dom.test.ts`, red when the Off handler's `session.disable()` and the cheatsButton `tester.enable()` are removed); badge-on and reload-off smoke kept. All breaks reverted. Floors lowered in `e2e-durations.json` and `e2e-raw-waits.json`.

## Slice 7 (test-pyramid-responsive-help-routes-down, 2026-12-10)

Done: responsive help-link route list moved to `help.dom.test.ts` (see [done twin](../done/test-pyramid-responsive-help-routes-down.md)). Still open: combo-anchor/callout-pop-lanes M moves, so the idea stays.

## Progress (test-pyramid-responsive-fullscreen-down, 2026-12-10)

Responsive fullscreen e2e deleted, pinned by `presentation.dom.test.ts` (see [done twin](../done/test-pyramid-responsive-fullscreen-down.md)). Idea stays open.

## Closeout (test-pyramid-closeout, 2026-12-10)

Every M move on the last "still open" list is done: callout-pop-lanes ([done twin](../done/test-pyramid-shift-e2e-down-callout-pop-lanes.md)), combo-anchor ([done twin](../done/test-pyramid-shift-e2e-down-combo-anchor.md)), sprite-sheets ([pyramid-stage-hazards-and-sprite-sheets-down](../done/pyramid-stage-hazards-and-sprite-sheets-down.md)), tester-mode ([test-pyramid-tester-mode-down](../done/test-pyramid-tester-mode-down.md)); the responsive help routes and fullscreen moved to dom tests. `tests/e2e/responsive.spec.ts` (243 lines) keeps three tests, re-read and each confirmed to need real layout or the real game:

- `canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash` (per viewport, `@smoke` at 800x600 and 1280x720): reads the canvas `getBoundingClientRect`, the Phaser scale fit, centring, scrollbars and the backing-store size against `devicePixelRatio`; none exist in jsdom. It also pins the arena sim hash in a real browser, which `docs/PARITY.md` U05 cites.
- `menu, help, garrison and battle fit the viewport`: needs real CSS layout (`scrollWidth` vs `innerWidth`, 44 px link boxes inside the viewport, the fullscreen button box) and real mouse clicks mapped through the Phaser scaling onto the action bar; ends with the zero-leaked-listeners check after a real battle.
- `a window resize mid-battle keeps the match state and leaks no listeners`: needs a real viewport resize driving the Phaser ScaleManager re-fit and re-centre while a real match runs (hash and tick unchanged).

Nothing else on the list is left, so the idea is closed.

Closed 2026-12-20: verified the four done records exist in `ideas/done/` (callout-pop-lanes, combo-anchor, idle-aura, move-backward, each `test-pyramid-shift-e2e-down-*`), plus the sprite-sheets and tester-mode twins and `tests/e2e/responsive.spec.ts`.

## Outcome

Shipped: the cheap-to-move checks now run as unit/dom tests; the e2e specs left need a real browser. Pinned by `src/game/fx/hit-mark.test.ts` and `src/ui/menu-keys.test.ts`; e2e kept in `tests/e2e/responsive.spec.ts`.
