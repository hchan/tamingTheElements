---
status: idea
added: 2026-11-28
sim: no | size: S
---

# Headless screenshot follow-ups: FIGHT/super, foe cue, floor contrast

Goal: close the gaps left by the headless screenshot checks in [qa-hit-feel-r34-r40](qa-hit-feel-r34-r40.md): real-time bursts (streak fan, hit-stop, camera shake, FIGHT banner and super cut-in) could not be captured because SwiftShader frames (about 500 ms) outlast them. The mirror-foe cue check (see [earth-mirror-foe-readability](../done/earth-mirror-foe-readability.md); a stronger-cue follow-up file is not on main yet) and the floor-contrast checks (Chaos halo dim on fire and earth floors, see [ability-telegraphs](ability-telegraphs.md)) need the same fixed-tick capture.

Work: a small capture helper that steps manually (`?manual=1`) and saves frames at fixed ticks for the FIGHT banner, a super cut-in, the foe cue on the earth mirror, and each floor's contrast against the weakest sprites; write a verdict per shot and file anything unreadable as new idea files.

Files: a spec or tool under `tests/e2e/` or `tools/` (new), no src change expected.

Acceptance: screenshots for each case on fire, water, air and earth floors exist in `.scratch/`, a verdict per shot is written into this file's Progress, e2e run via the router only (`e2e ran on:` line copied).

Progress: FIGHT banner verified readable headless on earth floor at ticks 80-100 (manual=1, seed=7). Remaining: super cut-in, mirror-foe cue, fire/water/air floor contrast, streak fan, hit-stop, camera shake.

Guard added 2026-11-28 (no browser): tests/repo/e2e-screenshot-paths.test.ts fails if an e2e spec writes a literal screenshot path outside `.scratch/` (the raw-waits ratchet in e2e-raw-waits.test.ts already covers waitForTimeout). The capture helper and verdicts above are still open; status stays idea.
