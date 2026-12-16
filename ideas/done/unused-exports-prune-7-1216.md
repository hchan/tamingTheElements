---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports across game and ui (pass 7)

Seventh pass. Rewrote the scan (.scratch only; the pass 6 script was gone): exported names in src/game and src/ui with no word mention outside their own file in src, tests, tools or e2e, and used in their own file. Candidates before: 164 (stricter scan than pass 6's count); after: 140. Every 7th from offset 3 (24) lost the `export` keyword. typecheck, depcruise, eslint of the 24 files (the 21 sibling test files, 278 tests, and tests/repo/no-orphan-game-modules, 3 tests) pass.

| File | Symbol |
|---|---|
| src/game/app/ai-concede.ts | ConcedeOptions |
| src/game/app/flow-screens.ts | battleScreen |
| src/game/app/online-chat-setting.ts | CHAT_MODE_HINTS |
| src/game/app/online-rematch.ts | RematchWireSocket |
| src/game/app/training-frame-data.ts | CastFrameData |
| src/game/app/tutorial-setup.ts | TutorialLaunchOptions |
| src/game/audio/arena-audio.ts | ArenaAudioDeps |
| src/game/audio/stage-music-player.ts | MusicGain |
| src/game/cinematics/keys.ts | CinematicKey |
| src/game/fx/ability-smooth.ts | LungeStretch |
| src/game/fx/brine-leech-paint.ts | LeechPose |
| src/game/fx/defence-fx.ts | DefenceOptions |
| src/game/fx/event-fx.ts | APOCALYPSE_SHAKE |
| src/game/fx/gem-view.ts | GemSpot |
| src/game/fx/hit-debris.ts | DebrisPiece |
| src/game/fx/hyalia-zephra-abyssor-fx.ts | BellFx |
| src/game/fx/motion.ts | MotionTween |
| src/game/fx/resonance-chime-paint.ts | ChimePose |
| src/game/fx/status-ring-view.ts | StatusRingProbe |
| src/game/fx/super-view.ts | SuperState |
| src/game/fx/terrain-view-frame.ts | BackdropDrawn |
| src/game/fx/weather-paint.ts | WeatherDrawn |
| src/game/hud/assist-indicator.ts | AssistState |
| src/game/hud/gem-taken-view.ts | GemTakenView |
