---
status: done
added: 2026-12-23
priority: high
size: M
sim: no
class: e2e-trim
---

# Move tester-mode, keyboard and responsive-wide e2e assertions to unit tests

Owner goal: full e2e at most 30 min (Testing Trophy: assertions move to unit tests, e2e keeps journeys and wiring). This WP only adds unit tests; a later builder deletes or shrinks the specs.

## Problem

tests/e2e/tester-mode.spec.ts (48 s), responsive-wide.spec.ts (55 s) and keyboard.spec.ts (37 s) hold many assertions that need no browser.

## Proposed fix

Point each assertion at an existing unit test or add one; no src change.

## Test

See the Outcome table.

## Outcome

New tests (each shown to fail with the pinned code broken, then restored by git checkout): src/core/tester/bench-swap-flow.test.ts (rest heal factor zeroed), src/core/agents/scripted-ai/idle-player-hurt.test.ts (ScriptedAI.observe returns no command), src/game/boot/viewport-wide-viewports.test.ts (MAX_RESOLUTION lowered), src/ui/screens/main-menu-focus.dom.test.ts (initial focus removed, outline narrowed), src/ui/screens/settings-save-applies-prefs.dom.test.ts (applyPrefsToDocument removed), plus one appended test in src/game/app/flow-results.dom.test.ts (throwaway wording changed). Follow-up filed: scripted-ai-melee-never-hurts-idle-player.

Verdict per TEST: tester-mode "Capture through normal progression" = keep: journey (chapter 1 to 2 over real battles, save and route wiring). tester-mode "the code, 3 heroes ..." = keep: one wiring journey (Konami to panel to garrison to arena with bench HUD), but every assertion below has a unit home. tester-mode "a tester win never reaches the real save ..." = keep: download and sessionStorage wiring; assertions have unit homes. tester-mode "pause dialog reaches tester options" = deletable (all assertions covered). responsive-wide both tests = keep: real CSS layout at real viewport sizes; the numeric rules are now unit-pinned. keyboard: "tab order", "five entries", "Enter/Escape/Space", "settings Space+Save", "Escape with slider" = deletable (or shrink to the smoke journey); "no keyboard trap" x routes and "Shift+Tab sticky bar" = keep: real focus traversal and layout; "menu to battle to pause" = keep: @smoke journey, assertions covered.

| spec:line | assertion | new home (test path:line) | notes |
| --- | --- | --- | --- |
| tester-mode:68-72 | no badge before the code; capture not granted in chapter 1 | badge.dom.test.ts:23; tester.test.ts:53 | journey kept |
| tester-mode:75-106 | XP, objectivesMet "Snag ability is unlocked", "Snag unlocked!"/"Press C", chapter 2 saved | objectives.dom.test.ts:99,246-259; flow-results.ts line has no unit pin for the chapter-1 objectivesMet note | keep: journey |
| tester-mode:108-125 | capture slot label C, disabled while healthy, usable at <=25% HP, garrison grows | tester.test.ts:62,72; flow-results.dom.test.ts:150 (Snagged) | keep: journey |
| tester-mode:134-138 | Konami code shows TESTER MODE badge | install.dom.test.ts:72; code.test.ts:6; badge.dom.test.ts:23 | deletable part |
| tester-mode:139-141 | Settings shows tester options menu | settings-tester.dom.test.ts | deletable part |
| tester-mode:144-150 | Add every race: status text, real save untouched | panel.dom.test.ts:232; tester.test.ts:188 | deletable part |
| tester-mode:153-163 | 12+ heroes, 3 chosen, Capture granted in chapter 1, two swap slots, bench rows | tester.test.ts:53,155; bench-panel.dom.test.ts:70 | arena slots: keep wiring |
| tester-mode:166-173 | capture at <=25% HP replaces the enemy | tester.test.ts:62,72 | deletable part |
| tester-mode:175-198 | swap away from wounded hero, benched hp rises monotonic to rest cap 60%, HUD row hp and "rest cap" | src/core/tester/bench-swap-flow.test.ts:27; bench-panel.dom.test.ts:70,93; tester-ui.test.ts:26 | deletable |
| tester-mode:200-209 | swap back with recovered hp, 5 s cooldown blocks next swap | bench-swap-flow.test.ts:27 (swap-back and cooldown); death-swap-rest.test.ts:84 | deletable |
| tester-mode:211-219 | Instant swap: two swaps on consecutive ticks | bench-swap-flow.test.ts:60; tester.test.ts:100; panel-options.dom.test.ts:177 | deletable |
| tester-mode:226-238 | cheat win ends the match; throwaway slot wording; xp 1 in the stored real save | tester.test.ts:72; flow-results.dom.test.ts:174 (new); panel.dom.test.ts:211 | route wiring: keep |
| tester-mode:239-247 | replay header cheats true and flags contain testerCapture | tester.test.ts:250,259; flags.test.ts:41 | deletable |
| tester-mode:249-259 | Keep cheat progress writes the real save, badge "keeping progress", Level to 5 status, xp 5 | panel.dom.test.ts:287; panel-options.dom.test.ts:102,199; badge.dom.test.ts:14; tester.test.ts:179 | deletable |
| tester-mode:262-270 | God mode holds hp, Enemy HP to 25% exact | tester.test.ts:93,62; cheats-audit-1218bm.test.ts:43 | deletable |
| tester-mode:272-278 | with God mode off the scripted opponent hurts an idle player in 3000 ticks | src/core/agents/scripted-ai/idle-player-hurt.test.ts:35 (Sindarosa, Curomo; Pax melee does not, see follow-up) | deletable |
| tester-mode:283-296 | pause dialog reaches tester options; Escape closes only the panel; pause stays | pause-dialog.dom.test.ts:85; panel.dom.test.ts:81 (Escape consumed, focus back to opener) | deletable |
| tester-mode:297-301 | Shift-Q wins in tester mode | key-map.test.ts:44; arena-input-effects.test.ts:94 (cheatQ to win); tester.test.ts:72 | deletable |
| responsive-wide: canvasFitsCase rect inside window, 16:9, centred, no scroll | real layout | none | keep: real CSS at real viewport |
| responsive-wide: backing store 1280*res x 720*res, ratio >= 0.5 | src/game/boot/viewport-wide-viewports.test.ts:27; viewport.test.ts:35 | deletable |
| responsive-wide: sim hash after 50 ticks equals HASH_AFTER_50 | no viewport input exists in src/core (DOM-free by depcruise); goldens pin the hash | deletable (hash is a golden concern) |
| responsive-wide: no page errors | page-level smoke | keep |
| responsive-wide: menu, settings, about scrollWidth <= innerWidth | real layout | keep |
| responsive-wide: help links count equals routes | help.dom.test.ts:82 | deletable part |
| responsive-wide: help links >= 44 px high and inside viewport | 44 px CSS is layout; position is real layout | keep |
| responsive-wide: battle action-bar clicks reach the arena through scaling; fullscreen toggle >= 44 px | real scaling and hit-testing | keep |
| responsive-wide: listeners() is 0 after leaving the battle | wiring | keep |
| keyboard:60-71 | tab order World Tour, Versus, Online, Settings, Help; first focus on the first entry | src/ui/screens/main-menu-focus.dom.test.ts:17; main-menu.dom.test.ts:28,68 | deletable |
| keyboard:71-73 | focus outline not none and >= 2 px | main-menu-focus.dom.test.ts:31 (the :focus-visible rule) | deletable |
| keyboard:76-84 | five entries enabled without a save | main-menu.test.ts:34; main-menu.dom.test.ts:28 | deletable |
| keyboard:87-106 | Enter opens screen, title "Wiki - Taming the Elements", H1 focused, Escape back, Space on a link | router.dom.test.ts:85,92,103; router-titles.test.ts:13; menu-keys.test.ts:128-157; keyboard-more.dom.test.ts:62,161 | one real Space kept as browser smoke |
| keyboard:108-122 | no keyboard trap: Tab reaches an exact Back and Enter leaves, per route | Tab wrap per screen router-tab.dom.test.ts:13, settings.dom.test.ts:24,29, help.dom.test.ts:82,110, about/wiki/race/garrison/objectives dom tests (Back link) | keep: real focus traversal across the page |
| keyboard:125-155 | Shift+Tab never leaves focus behind the sticky bar | real layout | keep |
| keyboard:157-168 | settings: Space toggles Reduce motion, Save persists, returns, data-reduce-motion true | src/ui/screens/settings-save-applies-prefs.dom.test.ts:12; settings.dom.test.ts:137; prefs.dom.test.ts:6; settings.dom.test.ts:29 (Save last) | deletable |
| keyboard:170-185 | Escape leaves Settings from a slider or checkbox | menu-keys.test.ts:96; keyboard-more.dom.test.ts:134 | deletable |
| keyboard:187-198 | garrison Space/Enter toggles aria-pressed, focus stays | garrison.dom.test.ts:99-118 | deletable part |
| keyboard:200-206 | "Match started" in the assertive live region | live-region.dom.test.ts:34 | deletable part |
| keyboard:208-218 | pause dialog focuses Resume, Tab trap wraps Resume and Quit to menu | pause-dialog.dom.test.ts:29,74 | deletable part |
| keyboard:220-228 | Escape resumes and the sim runs; pause again and leave via the link; no dialog left; listeners 0 | pause-dialog.dom.test.ts:51,108 | keep: @smoke journey, wiring |
| keyboard: no page errors | page-level smoke | keep |
