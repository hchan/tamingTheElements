---
status: done
added: 2026-11-16
sim: no
size: S
blocked-by: none
priority: medium
---

# Ability icons, effect sprites, weather and terrain art for the 12 roster24 heroes

Goal: new artwork for each roster24 hero: ability icons for the action bar, effect sprites (projectiles, hit marks, status), and any weather and terrain pieces their kits need. Decide GPU generation versus procedural Phaser particles per asset.

Why: roster24 art was scrapped and is being redone ([roster24-art-redo](../done/roster24-art-redo.md)); kits are not playable without icons and effects ([effect-sprite-style-pass](../done/effect-sprite-style-pass.md), [weather-particle-art](../done/weather-particle-art.md)).

- Size: L.
- Dependencies: final roster24 hero art; shares the asset manifest (one agent at a time).
- GPU-suitable: yes for painted icons and sprite sheets; procedural particles for simple effects need no GPU.
- Art gate: the art director approves the sheet, not the owner (owner, 2026-11-18; the coordinator is the art director since 2026-12-17). This replaces the 2026-11-16 "show a sheet first" note.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: no icon or effect-art commit on main since 2026-12-20; the idea has no Next/Remaining line. Still owner-gated art (show a sheet first), owned by the art session. Next slice: none for a builder.

## Still owed (2026-12-27)

One icon. The rest that a player sees is live: all 12 heroes are released, their 24 effect sprites are in `public/assets/img/fx/` and the manifest (`tests/repo/roster24-ability-art.test.ts`), and 23 of 24 action-bar icons are mapped in `src/game/hud/ability-icon-art.ts`. Nykra's Hoof Crash has no mapping, so the bar draws the small pale effect sprite. No separate weather or terrain art was made for these heroes, and it is not part of what is owed.

- Art: generate a water-themed Hoof Crash icon (512 or 1024 px source) through the art-director gate. The older `public/assets/img/hud/ability-icons/hoof_crash.png` is not loaded by the game and shows an orange paw print, so do not reuse it.
- Install with `tools/assets/icon-gen/install-ai-ability-icons.py` (add `hoof_crash` to `SLOTS`; its approval entry needs reviewer art-director and `beats_shipped` true). It writes `public/assets/img/hud/ability-icons-ai/hoof_crash.png` (128 px), `index.json` and `tools/assets/icon-gen/provenance/ai-approval.json`.
- Code: in `src/game/hud/ability-icon-art.ts` add `'hoof_crash'` to `AI_ICON_SLOTS` and `hoofCrash: 'hoof_crash'` to `BY_SPRITE`.
- Test: in `tests/repo/ability-icons-ai.test.ts` add `expect(aiIconKeyOfSprite('hoofCrash')).toBe('hud:ability:hoof_crash')` (fails today), then a real-game screenshot of Nykra's action bar.

## Progress 2026-12-28 (icon batch queued, not run)

Job `g-20261228225136-9fb6` (8 images at 1024: 4 text-to-image, seeds 126101-126104, and 4 ControlNet canny from a drawn hoof and splash, seeds 126201-126204, scale 0.55) is queued at place 6. It has not run: `gpu:status` says "gpu lane paused, no recorded reason" (0 running, GPU idle), so [gpu-lane-deploy-check-1227](../done/gpu-lane-deploy-check-1227.md) applies. Prompt: "one dark teal water horse hoof stamping down hard into water, tall crown splash of pale foam and spray", with the icon style and negatives of `tools/assets/hud-gen/cn-controls.py`. The control and queue script is in the builder worktree at `.scratch/hoof/make-queue.py`; move it into `tools/assets/icon-gen/` with the installed icon.

## Progress 2026-12-30 (re-queued, blocked until the stray-check fix is deployed)

The queue script is now `tools/assets/icon-gen/hoof-crash-queue.py` (same prompt, seeds and scale; the drawn control is new, the old scratch script is gone). Job `g-20261230104913-d554` started and aborted with `ABORT stray GPU processes: [] ['837 python3 tte-jobs/bin/ctl.py list --owner agent-a0c2eac976b047050-f12647b1']`. The false positive is fixed in the repo; after that fix merges, run `pnpm gpu:setup`, then check the job and resubmit if it has used up its retries. No images yet, no icon installed.

## Outcome

2026-12-30: the last owed icon is installed. Nykra's Hoof Crash wears `hud:ability:hoof_crash` (art-director approved, job `g-20261230104913-d554`, seed 126102, cropped to (64,48)-(944,928), source in `tools/assets/icon-gen/provenance/hoof-crash/`), pinned by `tests/repo/ability-icons-ai.test.ts` and checked on a real-game action-bar screenshot (PC). All 24 action-bar icons of the 12 heroes are mapped; no separate weather or terrain art was owed.
