---
status: done
added: 2026-11-29
sim: no | size: S
---

# Headless fixed-tick shots: streak fan, hit-stop, camera shake

Goal: close the last open items of [headless-screenshot-followups](../brainstorm/headless-screenshot-followups.md): one test each in tests/e2e/headless-fixed-tick-shots.spec.ts for the streak fan, the hit-stop and the camera shake, driven by `__TTE__.arena` (step, place, setMeter, ageFx, shaking) with manual=1, seed 7. No src change.

Acceptance: the three tests pass via the e2e router (`e2e ran on:` line copied), screenshots in `.scratch/headless-shots/`, typecheck and eslint clean.

Result 2026-11-29: three tests added (streak fan landing and aged via ageFx, hit-stop landing and +2 ticks, camera shake with the `shaking()` probe state in the file name); 11 passed. e2e ran on: PC (job 20261129-133107-short-2f1b29, short lane) -> exit 0. Frames are attached to the report (hash-named under report/data); not viewed, so no readability verdicts. The hit-stop test only checks the sim holds and takes shots; the view-clock hold itself is not asserted.
