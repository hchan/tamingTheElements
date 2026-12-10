---
status: done
added: 2026-12-08
sim: no
size: S
---

# arcade-versus: shorten arcadeVersusScreen

Behaviour-preserving cleanup of `src/game/app/arcade-versus.ts`: move the two-step dynamic import chain of `startBattle` into a top-level `loadBattleModules()`, and merge the two near-identical `mountJoinIn` calls (results and host) into one `joinIn` closure. Acceptance: `arcadeVersusScreen` at least 20 lines shorter, existing tests unchanged.
