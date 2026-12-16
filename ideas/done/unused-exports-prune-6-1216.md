---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports across game and ui (pass 6)

Sixth pass. Rescanned src/game and src/ui (script kept at .scratch only): exported names with no mention outside their own file in src, tests, tools or e2e, and used in their own file.
Candidates before: 271; after: 246. Every 11th from offset 5 (25) lost the `export` keyword. typecheck, depcruise (0 violations), eslint of the 25 files, 22 sibling test files (219 tests) and tests/repo/no-orphan-game-modules (3 tests) pass.

| File | Symbol |
|---|---|
| src/game/app/daily-challenge.ts | DailyChallenge |
| src/game/app/mode-scaling.ts | ScalingKind |
| src/game/app/replay-ghost.ts | GhostSource |
| src/game/app/training-panel-view.ts | TrainingPanelHandle |
| src/game/audio/arcade-cues.ts | PlayCue |
| src/game/cine/types.ts | CineStep |
| src/game/fx/ability-motion-view.ts | MotionSmootherOpts |
| src/game/fx/clash-view.ts | ClashPrefs |
| src/game/fx/echo-afterimage.ts | EchoFighters |
| src/game/fx/glimmaw-fx.ts | LureFx |
| src/game/fx/hit-feel.ts | RecoilPose |
| src/game/fx/magma-vent-paint.ts | VENT_JOINTS |
| src/game/fx/stage-noise.ts | StageNoise |
| src/game/fx/super-fit.ts | FitSize |
| src/game/fx/terrain-view-frame.ts | LayerFrame |
| src/game/fx/wispera-storm-view.ts | StormPlan |
| src/game/hud/hud-bar-rects.ts | HudBarSide |
| src/game/net/linger.ts | Lingerable |
| src/game/platform/idle-look.ts | IdleSignature |
| src/game/platform/test-hook.ts | CinematicProbe |
| src/game/scenes/gpu-layer-probe.ts | GpuLayerProbe |
| src/game/views/locomotion.ts | BackGait |
| src/ui/screens/character-details.ts | CharacterDetailsDeps |
| src/ui/screens/roster-view.ts | RosterView |
| src/ui/screens/world-tour-map-model.ts | StepStatus |
