---
status: done
priority: medium
added: 2026-12-14
sim: no
size: S
blocked-by: daily-challenge-pick, daily-result-row
---

# daily-challenge-versus-wire

Goal: Add a "Daily Challenge" button (`ARCADE_DAILY_ID`) to the Versus pick screen through a new optional `onDaily` field on `PickViewOptions`. On click, call `startBattle` with `dailyPick(todayUtc(deps.now()))` and the seed `seedForStage(dailyChallenge(date).seed, pick.stage)`, so the arena matches the picked stage.

Files: src/ui/screens/arcade-versus.ts (372 lines), src/game/app/arcade-versus.ts (425 lines), src/game/app/daily-versus.dom.test.ts (new)

Test: Follow the `flow-results.dom.test.ts` rig (stubbed launch, no Phaser). The button starts a match with the daily seed and pick; after a win `onEnd`, the best line is in a memory store and the row is shown; a normal Fight! start shows no row.

Acceptance: Risk: `buildBattle` treats a set `seed` as join-in ("`seed` is set only by join-in", line 340 of `src/game/app/arcade-versus.ts`). Daily must not call `hooks.onHost` or change join-in behaviour, so the builder adds a separate daily flag rather than reusing that meaning. Run `pnpm e2e -- <versus spec>` through the router and report the `e2e ran on:` line; take a real-game screenshot of the results row.
