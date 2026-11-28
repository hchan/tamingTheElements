---
status: in-progress
triaged: real (large, sim-adjacent; QA checklist for a still-open parent idea, needs a new frame-strip tool)
added: 2026-11-18
---

# QA: ability smoothness and new hero abilities

How the coordinating session checks [smooth-abilities-and-new-hero-abilities](../brainstorm/smooth-abilities-and-new-hero-abilities.md) without the owner. Headless only; browser runs go to the 4060 PC through `pnpm e2e` (never a Mac browser).

## Smoothness (per ability in the first batch)

1. Sim timing: a unit test in `src/core` steps a fixed seed and asserts the tick of the cast, the first active tick, the hit and the end of recovery. A render-only change must leave these numbers and the goldens untouched (`pnpm test`, `pnpm test:legacy`).
2. Frame strip: in manual Versus (`?hero=<hero>&foe=<foe>&manual=1`) step the sim and save screenshots at ticks 0, 2, 4, 8, 12, 16, 24, 32 (the plain-hit capture idea in [qa-hit-feel-r34-r40](../brainstorm/qa-hit-feel-r34-r40.md) already wants this tool; build it once and reuse). Build a contact sheet per ability and look for jumps: a position or scale change larger than about a quarter of the sprite size between adjacent frames is a candidate (an estimate, to be tuned after the first sheets).
3. Reduced motion: confirm the eased motion is skipped, as in the other fx.
4. Score each ability pass or fail in a short table in this file; fails stay in brainstorm.

## New abilities

1. Per ability: add-ability skill checklist (data, sim, events, tests), plus a replay check that the new ability does not change existing goldens (only new fixtures are added).
2. `pnpm balance:compare` before and after; report the deltas; no baseline re-record without a stated reason.
3. A headless AI-vs-AI run (`pnpm sim:match`) with the new hero, to confirm the AI uses the ability and no stalemate appears.
4. A screenshot of the cast with placeholder art, to confirm the effect is visible at all.

## Hand-off

Art from the GPU session lands separately; re-run the frame strip after it merges.

## Triage plan (2026-11-21)

1. Wait for the parent idea (smooth-abilities-and-new-hero-abilities) to land abilities; this file is its acceptance checklist, not a standalone fix.
2. Build the frame-strip capture tool once (shared with qa-hit-feel-r34-r40; no such tool exists in tools/ or tests/ yet).
3. Per ability add the sim timing unit test (src/core, golden-neutral) and run the checklist above.

## Findings (2026-11-28, measurement pass, no src change)

- Parent idea is still open (`brainstorm/smooth-abilities-and-new-hero-abilities.md`), but its render-side half has landed: `src/game/fx/ability-smooth.ts` (pure easing: lunge, throw blend, column envelope, melee grow/fade, pulse, hurricane spin, settle) is wired into `event-fx.ts`, `pose-layer/-melee/-motion/-projectiles/-ghosts` and `arena-lazy-views.ts`, with unit tests (`ability-smooth.test.ts`, `ability-motion-view.test.ts`, reduced-motion fade constant `REDUCED_FADE_MS`). Checklist item 3 (reduced motion) is therefore covered at unit level for the smoothed kinds; not re-verified in a browser here.
- Frame-strip tool (step 2 of the triage plan): the "no such tool exists" note is out of date. `tests/e2e/hit-feel-capture.spec.ts` (QA r37, idea in done/) already places two fighters at melee range in manual Versus (`?manual=1&hero=&foe=`, `HERO`/`FOE`/`GAP`/`SHOT_DIR` env) and saves frames at ticks 0,1,2,4,8,16 after a plain hit. It covers plain hits only; it does not cast ability slots and does not use the ticks 0,2,4,8,12,16,24,32 of this checklist.
- Sim timing test (step 1): `src/core/sim/ability-probe.test.ts` proves every non-dummy hero's slot 0/1 fires and checks some effects, but asserts no cast tick, first active tick, hit tick or recovery end. No per-ability timing test exists (`abilities*.test.ts` in `src/core/data` and `sim/systems` check data and ordering, not a stepped timeline).
- New-abilities checklist: `.claude/skills/add-ability` exists; `pnpm balance:compare` and `pnpm sim:match` are the existing tools. Nothing was run; no new ability has landed since this file was written, so there are no before/after deltas to report.
- Score table (pass/fail per ability): not started, blocked on the two follow-ups below (no stepped timeline and no ability frames to judge).

Status: stays open (moved to in-progress), checklist partly satisfied by existing tools.

### Follow-ups (deduped, max 2)

1. Per-ability timing test: a golden-neutral unit test (test file only, in `src/core/sim`, extending `ability-probe`) that steps a fixed seed and records cast tick, first active tick, hit tick and recovery end per hero slot, pinned as a table. Test-only, but under `src/core`, so route through an Opus planner.
2. Ability frame strip: generalise `hit-feel-capture.spec.ts` (new env `SLOT=0|1`, ticks 0,2,4,8,12,16,24,32) and add a contact-sheet script under `tools/`, then score the first-batch abilities (Pax Ground Shock, Curomo Ice Shock, ...) in the table above.
