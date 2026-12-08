---
status: done
added: 2026-12-02
---
# Re-run e2e for rebased set C merges

## Problem
Six rebased branches merged to main with conflicts resolved in src/game (terrain-tiles.ts, hazard-view.ts, arcade-versus.ts, Hud.ts); only unit/dom checks ran. A PC e2e re-run is owed.

## Proposed fix
Run the e2e specs touching those files on the PC and fix any red minimally.

## Test
`pnpm e2e -- <specs>` on the PC; all green.

## Result (2026-12-02, PC short lane)
Specs (8): arcade-local, arcade-terrain, arcade-stage-floors, hazard-foe-overlap, stage-hazards, terrain-chips-water, hud-polish-r77, fight-hud-shots. 28 tests: 27 pass, 1 red.
e2e ran on: PC (queue job raw-20261202-150741-short-273689, short lane, sha 6562dc1 = main cc8f804 plus this idea file).
Red: terrain-chips-water.spec.ts:29 "water stage: chips are solid plates under the fighters" fails at line 51 ("park spots clear of every chip"), both attempts, twice (jobs raw-20261202-150741-short-273689 and raw-20261202-152252-short-b5271b). Same spec passed 2/2 on the PC at 45edcde2f (4 h earlier, job raw-20261202-152819-short-410436) and was flaky (failed attempt 1, passed retry) at 9ed3c76f7 (midpoint, job raw-20261202-153347-short-95e459). So a regression that crept in over the morning's merges, not a set C src/game conflict resolution (arena-probe-setters, test-hook split, terrain-tiles, hazard-view, arcade-versus, Hud diffs read clean). Not fixed here; follow-up idea terrain-chips-water-park-regression files the bisect.
