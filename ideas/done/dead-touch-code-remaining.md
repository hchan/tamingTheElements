---
status: done
added: 2026-11-20
sim: no (src/game, src/ui deletions) | size: medium | blocked-by: owner confirm touch UI goes entirely
---

# Touch/phone src code left after the phone e2e deletion (follow-up WP; verify each before removing)
Note: the Arcade touch buttons are also exercised by desktop e2e flows (arcade-charge/defence/trap/weather/tag "touch X button"); confirm with the owner whether touch UI goes entirely.

## TS
- src/game/boot/portrait-play.ts (portrait rotate hint / portrait play)
- src/game/app/touch-controls.ts (+ .test.ts, .dom.test.ts), touch-stick.ts (+ .test.ts), touch-strike.ts (+ .dom.test.ts)
- src/game/hud/touch-overlay.ts (+ .test.ts, .dom.test.ts)
- src/game/platform/a11y/touch-layout.ts (+ .dom.test.ts)
- Coarse/orientation branches: src/game/scenes/Hud.ts, src/game/app/main.ts, src/game/app/first-run-hint.ts (+ .dom.test.ts)

## CSS
- src/ui/styles/portrait-play.css, touch-strike-gutter.css
- src/ui/styles/main/12-phone-landscape.css, 13-touch-stick.css, 18-phone-targets.css, 20-picker-small-phone.css, 21-touch-strikes.css (tools/ci/split-main-css.ts references the main/ split)
- coarse/portrait/hover:none media branches in: picker-compact.css, guide.css, help.css, main/01-base, 02-menu-controls, 08-picker-dnd, 09-help-first-run, 19-tour-stage, 22-online-live; match-end.css

## Repo tests that pin the above
- tests/repo/portrait-play-css.test.ts, touch-css.test.ts, touch-strike-gutter-css.test.ts

Done so far: touch-stick and touch-strike removed (47d73bc1). Remaining items above still imported; rework viewport first.

Update 2026-11-20 (phone-removal WP): removed portrait-play.css (+ its test, import) and main/20-picker-small-phone.css. NOT removed, entangled:
- src/game/boot/portrait-play.ts is imported by 10 files (presentation, viewport, arena-pan, super-view, action-bar-view, round-view, tag-view, Hud, tall-fills, first-run-hint) and holds the tall-view layout maths (deckFor, isPortraitPlay); needs viewport rework first. Portrait mode still sets html[data-portrait-play] but now has no CSS.
- main/12-phone-landscape.css opens with a desktop 720p block (max-height 800px), so it is mixed; main/18-phone-targets.css has pointer:coarse rules that may serve the desktop touch-button overlay. Split by block before deleting; update tools/ci/split-main-css.ts, tests/repo/main-css-partials.test.ts (line 75 anchors on 18-phone-targets), the REPO-MAP partial count.

Update 2026-11-20 (phone-drop-2): the touch-button overlay was NOT removed. touchButtons/watchTouch/inVisualOrder/isMeleeRace (touch-controls.ts) are wired into arcade-versus, online-arena and tour; the overlay (touch-overlay.ts via action-bar-view) is the mouse/click path for Super/Weather/Trap/Charge/Tag/Run on desktop, and arcade, arcade-trap, arcade-weather, arcade-local e2e specs drive button.touchBtn. touch-layout.ts feeds Settings (button size/side). Removing it is a feature removal plus e2e rewrite (more than 15 files), so needs an owner call on whether mouse-clickable ability buttons go. Only the phone/portrait words in the tier title rule were dropped.

Update 2026-11-20 (phone-css): main/12-phone-landscape.css and 18-phone-targets.css are gone: kept blocks (720p menu, Help cards, pointer:coarse targets, 1v1 heroAdd) moved to 12-short-window-help.css and 18-touch-targets.css; all max-height:500px phone blocks deleted.

Update 2026-11-26 (phone-css-2): removed the remaining phone-only media blocks (coarse+landscape fullscreen toggle in 01-base, first-run landscape strip and portrait cards in 09, portrait Fight pin in 19, landscape Tour stage chip in 22). Still open: portrait-play.ts viewport rework (10 importers), touch-overlay/touch-controls (needs owner call), coarse JS branches (Hud, main, first-run-hint, pause-dialog), other coarse CSS (guide, help, 02, 08, 18).

Status: partly built: touch-stick/strike, portrait-play.css, phone CSS blocks removed; remains: src/game/boot/portrait-play.ts (imported by 10 files), touch-controls/touch-overlay (still wired to desktop flows), coarse-pointer branches.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Audit 2026-11-28 (wt-idea-b3, no removal made): every listed file that is still present has a live importer or a desktop e2e dependency, so no verifiably unused batch exists yet.
- Already gone (list is stale): src/game/boot/portrait-play.ts, touch-stick, touch-strike, touch-strike-gutter.css, portrait-play.css, main/12, 13, 20, 21 partials; no importers of portrait-play remain.
- Live: touch-controls.ts (arcade-versus, online-arena, tour); touch-overlay.ts (action-bar-view); touch-layout.ts (main.ts, settings.ts); settings-touch.ts (settings.ts); first-run-hint isTouchFirst (tour.ts, first-run-hint.ts); fx tier coarse flag; main/18-touch-targets.css (main.css); tests/repo/touch-css.test.ts pins the touch overlay CSS.
- Blocked on owner call: whether desktop click-to-use ability buttons (touchBtn) go. Removing them means rewriting the arcade-local and arcade-* e2e specs that drive button.touchBtn.
- Needs edits outside this idea: docs/REPO-MAP.md line 136 (settings-touch.ts entry) once settings-touch goes; tools/ci/split-main-css.ts entries for 18-touch-targets.css.
- Test-name drift only: first-run-hint-phone.dom.test.ts tests live settle/removal behaviour (not phone-only); rename, do not delete.

Shipped 2026-11-28 (dead-touch-code-remaining): removed the coarse-pointer touch-first copy: isTouchFirst, the touch branch of firstRunLines (signature now (b, snag, snagSlot, partner, names)), tourKeysTouch and their tests. Still open (owner call): touch-controls/touch-overlay desktop buttons, touch-layout/settings-touch any-pointer branches, 18-touch-targets.css, main.ts coarse listener.
