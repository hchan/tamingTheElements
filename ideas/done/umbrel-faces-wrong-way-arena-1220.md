---
status: done
class: bug
added: 2026-12-20
priority: high
sim: no
---

# Umbrel is facing the wrong way (owner 2026-12-20, third report on this hero)

## Findings

- Verdict A (not B): a seeded Versus shot (`?hero=umbrel&foe=treenoc&manual=1&seed=7`, Umbrel placed at x=500, Treenoc at x=700, aim 0, nothing locked) drew Umbrel with flipX false, i.e. the painted sheet as is. No overlap or stun moment is involved, so `foe-facing.ts` is not the cause.
- Cause: the painted sheet's only head-like feature, the curled tendrils, sits on the left, so it reads as looking left; `NATIVE_FACING.umbrel` was `front` (never mirrored). The rig head bone is only 10 px from the feet, so the landmark test accepted `front`. `VICTORY_LOOKS_LEFT` already listed umbrel (the victory still reads left).
- The owner's report is the reference for how it reads (judgement call, flagged in the landmarks test).

## Fix

- `NATIVE_FACING.umbrel = 'west'` (arena, echo, ghosts, cut-in resolver all follow `looksWest`).
- Picker, HUD, tour and showcase art mirrored to match with `tools/assets/mirror-map-strips.ts umbrel umbrelLarge` (pixel flip only); `right-facing-masks.json` umbrel fingerprint mirrored and the `umbrelLarge` sha256 in `install-large-provenance.json` updated (reason: the shipped file is now the mirrored one).
- Left alone: `CUTIN_NATIVE_FACING.umbrel` (cut-in composite, own art), `VICTORY_LOOKS_LEFT`, sheet atlases.

## Outcome

- Failing-first test: `src/game/views/native-facing-umbrel.test.ts` (fails on old main: P1 Umbrel left of its foe was drawn unmirrored).
- Also updated: `src/game/assets/native-facing-landmarks.test.ts` (explicit exception), `src/game/assets/facing-resolver-all.test.ts`, `src/game/assets/native-facing.test.ts`, `tests/repo/strip-facing.test.ts` (fixture).
- Screenshots (worktree `.scratch/shots/`): `before-umbrel-vs-treenoc.png`, `after-umbrel-vs-treenoc.png`.
