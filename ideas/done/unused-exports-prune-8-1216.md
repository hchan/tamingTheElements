---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune unused exports in src/ui (pass 8)

Eighth pass, src/ui only (pass 7 did src/game). Scan (script kept at .scratch only): exported names with no word mention outside their own file in src, tests, tools or e2e, and used in their own file. Candidates before: 30; after: 10. Two of every three (20) lost the `export` keyword. typecheck, depcruise (0), eslint of the touched files, the vitest suite (190 files) and the src/ui dom project pass.

| File | Symbol |
|---|---|
| src/ui/keyboard.ts | KeyLike, EscapeOwner |
| src/ui/screens/ability-lessons.ts | AbilityLesson |
| src/ui/screens/about.ts | AboutModel |
| src/ui/screens/assist-label.ts | ASSIST_VARIANT_NAMES |
| src/ui/screens/character-details.ts | AbilityView |
| src/ui/screens/guide-data.ts | StatusWordCard |
| src/ui/screens/help.ts | HelpLink |
| src/ui/screens/key-bindings.ts | KeyBinding |
| src/ui/screens/objectives.ts | ObjectivesView |
| src/ui/screens/portal-fx.ts | PortalFxOptions |
| src/ui/screens/results.ts | ResultsContext |
| src/ui/screens/settings-kit.ts | SettingsHarness |
| src/ui/screens/settings.ts | SettingsForm |
| src/ui/screens/tour-map.ts | PinState |
| src/ui/screens/tour.ts | TourAction, TourCardOptions, TourPickOptions |
| src/ui/screens/tutorial-overlay.ts | OverlayOptions |
| src/ui/screens/world-tour-map-model.ts | PathStep |
