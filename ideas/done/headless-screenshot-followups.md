---
status: done
added: 2026-11-28
sim: no | size: S
---

# Headless screenshot follow-ups: FIGHT/super, foe cue, floor contrast

Goal: close the gaps left by the headless screenshot checks in [qa-hit-feel-r34-r40](../in-progress/qa-hit-feel-r34-r40.md): real-time bursts (streak fan, hit-stop, camera shake, FIGHT banner and super cut-in) could not be captured because SwiftShader frames (about 500 ms) outlast them. The mirror-foe cue check (see [earth-mirror-foe-readability](../done/earth-mirror-foe-readability.md); a stronger-cue follow-up file is not on main yet) and the floor-contrast checks (Chaos halo dim on fire and earth floors, see [ability-telegraphs](ability-telegraphs.md)) need the same fixed-tick capture.

Work: a small capture helper that steps manually (`?manual=1`) and saves frames at fixed ticks for the FIGHT banner, a super cut-in, the foe cue on the earth mirror, and each floor's contrast against the weakest sprites; write a verdict per shot and file anything unreadable as new idea files.

Files: a spec or tool under `tests/e2e/` or `tools/` (new), no src change expected.

Acceptance: screenshots for each case on fire, water, air and earth floors exist in `.scratch/`, a verdict per shot is written into this file's Progress, e2e run via the router only (`e2e ran on:` line copied).

Progress: FIGHT banner verified readable headless on earth floor at ticks 80-100 (manual=1, seed=7). Remaining: super cut-in, mirror-foe cue, fire/water/air floor contrast, streak fan, hit-stop, camera shake.

Guard added 2026-11-28 (no browser): tests/repo/e2e-screenshot-paths.test.ts fails if an e2e spec writes a literal screenshot path outside `.scratch/` (the raw-waits ratchet in e2e-raw-waits.test.ts already covers waitForTimeout). The capture helper and verdicts above are still open; status stays idea.

Progress 2026-11-29: tests/e2e/headless-fixed-tick-shots.spec.ts (long gate, 8 tests) captures at fixed ticks (manual=1, seed=7) for lavax, curomo, echo, rokcore: ROUND 1 banner (tick 30), FIGHT! (tick 85), a super cut-in (15 ticks into the freeze) and the mirror foe (hero vs same hero). PNGs go to `.scratch/headless-shots/` (or $SHOT_DIR) and are attached to the report so PC-routed runs return them. e2e ran on: PC (job 20261129-073004-short-4bb065, short lane) -> exit 0, 8 passed.
Verdicts (viewed): banner-round and banner-fight on all four heroes: readable (cream text with dark outline/plate over the floor). super (air viewed; band name plus element subtitle): readable, name and element legible over the dimmed floor. mirror foe: earth rokcore pair viewed; the foe cue is a faint red halo, readable only because the sprite sits on a bright floor, weak (see mirror-foe-cue-faint-shot-evidence). No view code changed.
Open: floor contrast per element could not be judged, the arenaDemo floor is the same tilemap for every hero (the element floors come from the arcade stage pick, see floor-contrast-per-element-shots). Still open: streak fan, hit-stop, camera shake.

Progress 2026-11-29 (later): re-checked scope. FIGHT banner, super cut-in and mirror-foe cue are covered by headless-fixed-tick-shots.spec.ts (P2 in tools/ci/test-tiers.json), and per-element floor contrast by arcade-floor-contrast-shots.spec.ts (see done/floor-contrast-per-element-shots). No new helper needed. Still open (stays idea): streak fan, hit-stop, camera shake fixed-tick captures.

Progress 2026-11-29 (burst spec): tests/e2e/headless-fixed-tick-shots.spec.ts (moved from the deleted headless-hit-burst-shots.spec.ts; its light-hit case, 140 px gap too far, was dropped, not carried over) (long gate, P2, 2 tests: light and super hit, frames at ticks 0,1,2,4,8 after the landing tick plus a before frame, manual=1 seed 7) written for streak fan, hit-stop and camera shake. NOT YET VERIFIED, no screenshots viewed, no verdicts. Run 1: e2e ran on: Mac (fallback: PC down (timeout)) -> exit 1, both tests timed out in waitForArena (views never ready, tick 0). Run 2 (with the existing headless-fixed-tick-shots.spec.ts as control): e2e ran on: Mac (fallback: PC exit 95) -> exit 1, the existing 8 tests failed the same way, so the cause is the loaded Mac (load about 19) or main, not this spec. Rerun when the PC is up. Caveat to judge then: streak and shake run on wall-clock ms (260 ms / 55-300 ms) while a SwiftShader frame is about 500 ms, so a fixed-tick frame may still miss them; if so file a view-time hook idea.

Progress 2026-11-29 (burst verdicts): headless-fixed-tick-shots.spec.ts now 12 passed on the PC (e2e ran on: PC (job 20261129-173522-short-336e88, short lane) -> exit 0). Hooks already in the spec (ageFx, sweepDrawn, shaking probes) step view time per frame, so SwiftShader's slow frames do not miss the wall-clock effects; no new view-time-hook idea needed.
Verdicts (landing and aged frames viewed): streak fan: readable, 9 orange darts radiate from the impact over the red hit disc, and the aged frame shows them thinned and faded with the damage number (113) over it; counts asserted 9 -> fewer -> 0. Hit-stop: pass, the view reports frozen on landing and +2 ticks with the drawn body x unchanged, and it resumes within 50 steps. Camera shake: pass, nonzero scroll offset while shaking() is true and exactly 0 after; shake-on frame shows the framing nudged against the HUD-anchored layout, offset is subtle at 1280 wide, so the numeric probe is the proof. Nothing remains open.
