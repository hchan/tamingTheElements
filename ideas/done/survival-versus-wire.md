---
status: done
priority: medium
added: 2026-12-14
sim: no
size: S
blocked-by: daily-challenge-versus-wire, survival-best-streak-store, survival-round-step
---

# survival-versus-wire

Goal: Add a "Survival" button to the Versus pick screen through an optional `onSurvival` on `PickViewOptions`. It runs `survivalFoes` from a seed, and each round sets the enemy and `survivalAiLevel(round)`. A win starts the next round, a loss shows `survivalShareLine(wins)` and calls `recordSurvivalWins`. Health is not carried over: that needs `lifePm`, which is the sim idea survival-start-life. Remove the two now-stale `ALLOWED` entries.

Files: src/ui/screens/arcade-versus.ts, src/game/app/arcade-versus.ts, src/game/app/survival-versus.dom.test.ts (new), tests/repo/no-orphan-game-modules.test.ts

Test: survival-versus.dom.test.ts copies the `src/game/app/flow-results.dom.test.ts` rig (stubbed launch). The button starts round 1 against foe 1; a win `onEnd` starts round 2 with foe 2; a loss shows the share line and stores the best in a memory store; a normal Fight! start shows no Survival row.

Acceptance: Do not reuse the join-in `seed` meaning in `buildBattle` and never call `hooks.onHost`. The player-facing word is only "Survival". Run `pnpm e2e -- <versus spec>` through the router and quote the `e2e ran on:` line, plus a real-game screenshot of the share line.
