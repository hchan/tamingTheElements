---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports across game and ui (pass 5)

Fifth pass. Rescanned src/game and src/ui (script kept at .scratch only): exported names with no mention outside their own file in src, tests, tools or e2e, and used in their own file.
Candidates before: 299; after: 275. Every 12th (24) lost the `export` keyword. typecheck, depcruise (0 violations), eslint of the 24 files and 29 test files (incl. no-orphan-game-modules) pass.

| File | Symbol |
|---|---|
| src/game/app/flow-screens.ts | newGameScreen |
| src/game/app/online-quick-view.ts | QUICK_PANEL_ID |
| src/game/app/tour-title-card.ts | TourTitleCard |
| src/game/assets/load-list.ts | LoadKind |
| src/game/audio/rime-urchin-cue.ts | UrchinCue |
| src/game/cinematics/keys.ts | CinematicKeyAction |
| src/game/fx/ambient-weather-view.ts | AmbientViewState |
| src/game/fx/defence-draw.ts | Spot |
| src/game/fx/frost-view.ts | FrostLayer |
| src/game/fx/hero-grade.ts | PAINTED_HEROES |
| src/game/fx/hyalia-zephra-abyssor-fx.ts | PullFx |
| src/game/fx/own-element-view.ts | OwnElementProbe |
| src/game/fx/status-ring.ts | RingPalette |
| src/game/fx/terrain-props.ts | PropKind |
| src/game/fx/void-floor.ts | VoidBand |
| src/game/hud/assist-slot.ts | AssistSlotView |
| src/game/hud/stun-bar-geometry.ts | StunBarPattern |
| src/game/net/ws/online-client-parts.ts | Inbound |
| src/game/platform/splash-art.ts | BackdropNode |
| src/game/scenes/arena-input.ts | ArenaInputContext |
| src/game/views/character-view-parts.ts | glowTexture |
| src/game/views/pose-vfx-math.ts | GHOST_RISE_PX |
| src/ui/screens/help-moves.ts | HeroMoves |
| src/ui/screens/showcase-data.ts | ShowcasePick |
