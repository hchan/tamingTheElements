---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports across game and ui (pass 9)

Ninth pass. Scanned src/game and src/ui for exported names mentioned in no other file of src, tests, tools or e2e (234 candidates, skipping names taken by passes 7, 8 and tools). 15 lost the `export` keyword (every 15th from offset 4): MatchEndOutcome, QuickHandlers, VsMontageWireDeps, KeyboardAgentOptions, WeatherState, GemGraphicsLike, StreakLayer, AuraPoly, HitFxReading, PadRow, MusicOscillator, GLOW_ALPHA, CineCaption, KeyLike, AbilityLesson.
tools/gen had no candidates. typecheck, depcruise, eslint of the 15 files, sibling tests and tests/repo/no-orphan-game-modules pass.
