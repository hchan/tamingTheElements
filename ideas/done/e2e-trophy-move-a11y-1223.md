---
status: done
priority: high
added: 2026-12-23
---

# Move a11y and a11y-features e2e assertions to unit tests

Progress: 2026-12-23 builder added 4 new test files and mapped every assertion (see Outcome); the e2e specs are left for the other builder to delete or shrink.

## Problem

tests/e2e/a11y-features.spec.ts (38 s, 10 tests) and tests/e2e/a11y.spec.ts (29 s, 5 tests) check settings effects, key rebinding wording, announcer text and document basics that are not journeys (Testing Trophy: e2e only for journeys and wiring).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change; no e2e file touched.

## Test

See the Outcome table.

## Outcome

New tests: src/game/fx/event-fx-shake-reduced.test.ts, src/ui/screens/settings-a11y-roundtrip.dom.test.ts, src/ui/screens/key-bindings-tag2.dom.test.ts, tests/repo/index-html-a11y.test.ts. Each was shown to fail with the pinned code broken (shakeFor given `false` instead of reduced; applyPrefsToDocument call removed; Tag 2 status wording changed; `lang="en"` removed from index.html) and the file restored from a saved copy.

Note: src/game/fx/ is a shared-file area; this WP only adds a new test file there, edits no existing file.

| spec:line | assertion | new home (test path:line) | notes |
| --- | --- | --- | --- |
| a11y-features:30 | reduce motion defaults on with OS reduce (dataset, checkbox checked) | settings-a11y-roundtrip.dom.test.ts:62; settings-os-prefs.dom.test.ts "both boxes start ticked" | |
| a11y-features:30 | untick, Save: dataset false, save has reduceMotion:false | settings-a11y-roundtrip.dom.test.ts:62 | |
| a11y-features:30 | reload keeps it, box unchecked | settings-a11y-roundtrip.dom.test.ts:62 (reload helper re-applies the stored save, remounts Settings) | real IndexedDB reload is not exercised; prefs.test.ts:52 pins the save fields survive migrate |
| a11y-features:52 | off by default without OS pref; check + Save stores true; reload gives true | settings-a11y-roundtrip.dom.test.ts:80 | |
| a11y-features:85 | a hit shakes the screen normally | event-fx-shake-reduced.test.ts:11, :31; motion.test.ts:25 | the sink.shake to camera call (phaser-fx-sink.ts:122) is one line, not unit tested |
| a11y-features:91 | no shake once Reduce motion is on | event-fx-shake-reduced.test.ts:11, :21 (KO shake), :31; motion.test.ts:25 | |
| a11y-features:105 | high contrast follows prefers-contrast, can be switched off, saved | settings-a11y-roundtrip.dom.test.ts:96; settings-os-prefs.dom.test.ts "switching High contrast off" | |
| a11y-features:117 | Tag 2 rebind: "Press a key...", "Tag 2 is now G", saved slot4 | key-bindings-tag2.dom.test.ts:31; key-bindings.dom.test.ts:70 | |
| a11y-features:117 | conflict: "W is already used by Move Up", save unchanged, "Move W to Tag 2", both saved | key-bindings-tag2.dom.test.ts:31; key-bindings.dom.test.ts:215 | |
| a11y-features:117 | reserved Tab refused/leaves capture, Escape cancels, Tag 1 default 9 | key-bindings-tag2.dom.test.ts:31; key-bindings.dom.test.ts:147,178 | |
| a11y-features:117 | the battle uses the saved bindings (`arena.boundCodes()`) | none: page-level wiring (save to battle) | keep this one step |
| a11y-features:117 | Reset removes the keyBindings field, default Tag 2 is 0 | key-bindings-tag2.dom.test.ts:31; key-bindings-save.test.ts:21; key-bindings.dom.test.ts:232 | |
| a11y-features:175 | gamepad Start opens, a second press closes the pause dialog | keyboard-agent.test.ts:116 (pauses once per press of Start); pause-dialog.dom.test.ts:51; gamepad.test.ts:67 | the real poll to dialog wiring in a live arena stays e2e |
| a11y-features:204 | match start, low health, win announced; region roles | live-region.dom.test.ts:31 (+ :23 roles); announcer-limits.test.ts:73 (fastAnnounce) | sim events to region in a real battle is the one wiring smoke to keep |
| a11y-features:204 | no page errors | page-level, no unit equivalent | |
| a11y-features:222 | capture announced with the result | live-region.dom.test.ts:43; a11y.test.ts:8 | |
| a11y-features:246 | defeat announced | live-region.dom.test.ts:31; announcer-core.test.ts:106 | |
| a11y:50 | html lang=en, non-empty title | tests/repo/index-html-a11y.test.ts:9,13 | |
| a11y:56 | axe over main menu, garrison, settings, objectives, wiki, key bindings, about, race, defeat, game master, character, garrison with selection | names/labels/roles: screens-a11y-names.dom.test.ts, per-screen *.dom.test.ts; real axe scan (computed contrast, rules) none | keep: one axe smoke for the menu group |
| a11y:83 | axe over empty-save main menu, garrison, objectives, unknown race/character | same as above | same screens as the menu group, drop |
| a11y:93 | axe on victory after a real win, and settings with high contrast on (dataset true) | dataset: settings-a11y-roundtrip.dom.test.ts:107; axe on victory and high-contrast contrast: none | keep: real contrast under high contrast |
| a11y:109 | axe on story mode and new game cinematics (canvas) | canvas labelling: canvas-label.dom.test.ts; real scan on the canvas page: none | keep: cinematic group smoke |

Verdict per test:

| spec:test | verdict |
| --- | --- |
| a11y-features: reduce motion follows the OS (on by default, off, persists) | deletable |
| a11y-features: reduce motion opt-in | deletable |
| a11y-features: a hit shakes the screen normally | deletable |
| a11y-features: a hit does not shake once Reduce motion is on | deletable |
| a11y-features: high contrast | deletable |
| a11y-features: key rebinding | keep: shrink to the one step "the battle uses the saved bindings" (boundCodes after a save), rest is unit-covered |
| a11y-features: gamepad Start opens and closes the pause dialog | keep: wiring, real gamepad poll to the pause dialog in a live battle (logic unit-covered); shrinkable to one assertion |
| a11y-features: match start, low health, capture and win announced | keep: one wiring smoke (real sim events reach the live regions); drop the extra low-health/kill steps if desired |
| a11y-features: a capture is announced together with the result | deletable |
| a11y-features: defeat is announced | deletable |
| a11y: document has a language and a title | deletable |
| a11y: menus with a chapter-3 save | keep: real axe scan of the rendered menu screens (could drop to the main menu, settings, garrison, game master) |
| a11y: empty save screens | deletable |
| a11y: results screen after a win and settings with high contrast | keep: axe on a screen reached by a real battle, real contrast under high contrast |
| a11y: story mode and new game cinematics | keep: axe with a live canvas |

Result: 9 of 15 tests deletable, 6 kept (one shrunk to a single step each for rebinding, gamepad, announcements); a11y.spec keeps 3 tests, one per screen group (menus, battle results, cinematics). Removing a11y empty-save audits changes the names listed in tests/e2e/fixtures/axe-moderate.json; the deleting builder updates it.
