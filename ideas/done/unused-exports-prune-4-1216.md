---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports in audio, input, net, platform, assets and ui (pass 4)

Fourth pass of unused-exports-prune-1216, same scan as pass 3 widened to src/game/a11y, assets, audio, input, net, platform and src/ui (107 candidates before; 81 after). Every 4th candidate (26) lost
the `export` keyword (each used in its file). typecheck, eslint of the 26 changed files and 22 sibling test files pass. depcruise reports 3 game-layering errors from
src/game/input/input-ui-2-mutation-probes.test.ts (a file this pass does not touch; present on main). No guard test or baseline exists, so none was lowered.

| File | Symbol |
|---|---|
| src/game/assets/load-list.ts | LoadEntry |
| src/game/audio/arcade-audio.ts | SynthContext |
| src/game/audio/ash-maw-cue.ts | MawEvent |
| src/game/audio/hero-voice.ts | HeroCue |
| src/game/audio/sound-map.ts | SoundCue |
| src/game/audio/stage-music-score.ts | MusicVoice |
| src/game/input/keyboard-agent.ts | KeyEventSource |
| src/game/net/ws/lobby-private.ts | PrivateStep |
| src/game/net/ws/lobby-state.ts | LOBBY_JOIN_TIMEOUT_MS |
| src/game/platform/flags.ts | FlagEnv |
| src/game/platform/input/bindings.ts | BindResult |
| src/game/platform/input/keys-moved-note.ts | MOVED_ACTIONS |
| src/game/platform/storage/export-import.ts | ExportEnvelope |
| src/game/platform/storage/notices.ts | NoticeListener |
| src/game/platform/test-hook.ts | HookState |
| src/ui/router.ts | RouteName |
| src/ui/screens/arcade-versus.ts | PickViewOptions |
| src/ui/screens/character-details.ts | CharacterDetailsView |
| src/ui/screens/help-hero-moves.ts | HeroMoveLine |
| src/ui/screens/hero-panel.ts | HeroGridOptions |
| src/ui/screens/portal-fx.ts | FxContext |
| src/ui/screens/roster-view.ts | RosterOptions |
| src/ui/screens/showcase-data.ts | ShowcaseElement |
| src/ui/screens/tour-map.ts | MapPin |
| src/ui/screens/tour.ts | TourVictoryOptions |
| src/ui/screens/win-quotes-locale.ts | QuoteTable |
